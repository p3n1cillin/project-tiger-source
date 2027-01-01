// SPDX-FileCopyrightText: Copyright 2024-2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

// ARM64 hosts cannot run guest code directly, so there is nothing to patch in place: the guest code
// translator calls the detours.

#include <algorithm>
#include <atomic>
#include <cstring>
#include <mutex>

#include "common/logging/log.h"
#include "common/native_clock.h"
#include "common/rdtsc.h"
#include "common/uint128.h"
#include "core/arm64/guest_cpu.h"
#include "core/cpu_patches.h"
#include "core/libraries/kernel/time.h"

namespace Core {

namespace WindowsGuestRedZoneProtection {

static std::atomic<WindowsGuestRedZoneProtectionMode> active_mode{
    WindowsGuestRedZoneProtectionMode::Disabled};

void SetActiveMode(WindowsGuestRedZoneProtectionMode mode) noexcept {
    active_mode.store(mode, std::memory_order_release);
}

WindowsGuestRedZoneProtectionMode GetActiveMode() noexcept {
    return active_mode.load(std::memory_order_acquire);
}

bool IsStaticPatchingEnabled() noexcept {
    return false;
}

} // namespace WindowsGuestRedZoneProtection

/// Read at every clock read, so without a lock. Replaced ones are not freed: it changes twice at
/// most (first use, switch to Neo mode).
static std::atomic<const GuestTscScale*> s_scale{};
static std::once_flag s_scale_once;

void UpdateGuestTscMultiplier() {
    const u64 guest_freq = Libraries::Kernel::sceKernelGetTscFrequency();
    const auto* kernel_clock = Libraries::Kernel::Dev::GetClock();
    const u64 host_freq = kernel_clock != nullptr ? kernel_clock->GetTscFrequency()
                                                  : Common::EstimateRDTSCFrequency();
    GuestTscScale next{.frac_multiplier = 0, .integer_part = 1};
    if (host_freq != 0 && guest_freq != 0) {
        next.integer_part = guest_freq / host_freq;
        next.frac_multiplier = Common::GetFixedPoint64Factor(guest_freq % host_freq, host_freq);
    }
    s_scale.store(new GuestTscScale(next), std::memory_order_release);
}

GuestTscScale GetGuestTscScale() {
    std::call_once(s_scale_once, UpdateGuestTscMultiplier);
    return *s_scale.load(std::memory_order_acquire);
}

u64 ScaleHostTsc(u64 host_tsc) {
    const auto scale = GetGuestTscScale();
    return host_tsc * scale.integer_part + Common::MultiplyHigh(host_tsc, scale.frac_multiplier);
}

void RegisterPatchModule(void*, u64, void*, u64) {}

void PrePatchInstructions(u64, u64) {}

void PatchGuestRdtsc(u64, u64, std::span<const uintptr_t>) {}

struct Detour {
    D1DetourCallback callback;
    u64 site;
    u64 skip_to;
    int guard;                     // register tested for null, -1 for a plain detour
    D1SkipCallback skip = nullptr; // decides instead of a register
};

/// CF, ZF, SF and OF from the state's NZCV, whose C is the inverse of CF (see jit.h), and back.
static u64 GuestFlags(u32 nzcv) {
    return 0x202 | (nzcv >> 29 & 1 ? 0 : 0x1) | (nzcv >> 30 & 1 ? 0x40 : 0) |
           (nzcv >> 31 & 1 ? 0x80 : 0) | (nzcv >> 28 & 1 ? 0x800 : 0);
}

static u32 HostFlags(u64 rflags) {
    return (rflags & 0x1 ? 0 : 1u << 29) | (rflags & 0x40 ? 1u << 30 : 0) |
           (rflags & 0x80 ? 1u << 31 : 0) | (rflags & 0x800 ? 1u << 28 : 0);
}

static bool RunDetour(Arm64::Cpu& cpu, u64 data) {
    const auto& d = *reinterpret_cast<const Detour*>(data);
    if (d.guard >= 0 && cpu.gpr[d.guard] != 0) {
        return false;
    }
    bool skip = d.guard >= 0;
    if (d.callback || d.skip) {
        // The callbacks find ymm0-15 right below the general registers, as the x86 trampoline
        // leaves them. Some change the flags for the conditional jump that follows.
        struct alignas(32) Frame {
            u8 ymm[16][32];
            D1DetourRegisters regs;
        } f;
        for (int i = 0; i < 16; i++) {
            std::memcpy(f.ymm[i], cpu.xmm[i], 16);
            std::memcpy(f.ymm[i] + 16, cpu.ymmh[i], 16);
        }
        const u64 flags = GuestFlags(cpu.nzcv);
        f.regs = {.rflags = flags};
        u64* r = &f.regs.r15;
        static constexpr int Order[15] = {15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 3, 2, 1, 0};
        for (int i = 0; i < 15; i++) {
            r[i] = cpu.gpr[Order[i]];
        }
        if (d.skip) {
            skip = d.skip(&f.regs);
        } else {
            d.callback(&f.regs, d.site);
        }
        for (int i = 0; i < 16; i++) {
            std::memcpy(cpu.xmm[i], f.ymm[i], 16);
            std::memcpy(cpu.ymmh[i], f.ymm[i] + 16, 16);
        }
        for (int i = 0; i < 15; i++) {
            cpu.gpr[Order[i]] = r[i];
        }
        if (f.regs.rflags != flags) {
            cpu.nzcv = HostFlags(f.regs.rflags);
        }
    }
    if (!skip) {
        return false;
    }
    cpu.rip = d.skip_to;
    return true;
}

static bool Install(u64 site, std::span<const u8> span, const Detour& detour, bool after) {
    const u64 start = Arm64::WindowBase + site;
    if (std::memcmp(reinterpret_cast<const void*>(start), span.data(), span.size()) != 0) {
        LOG_ERROR(Core, "D1 detour at {:#x} not installed: other bytes there", site);
        return false;
    }
    // On x86 the whole instructions under the span and a near jump are the displaced ones.
    u64 at = start;
    while (after && at < start + std::max<size_t>(5, span.size())) {
        at += Arm64::InstructionLength(at);
    }
    Arm64::AddHook(at, RunDetour, reinterpret_cast<u64>(new Detour(detour)), detour.guard);
    LOG_INFO(Core, "D1 detour installed at {:#x}", site);
    return true;
}

bool InstallD1Detour(u64 site, std::span<const u8> span, D1DetourCallback callback,
                     bool callback_after) {
    return Install(site, span, {callback, site, 0, -1}, callback_after);
}

bool InstallD1NullRegSkip(u64 site, std::span<const u8> span, u64 skip_to, D1NullGuardReg reg,
                          D1DetourCallback on_null) {
    const int guard = reg == D1NullGuardReg::Rdi ? 7 : reg == D1NullGuardReg::Rcx ? 1 : 6;
    return Install(site, span, {on_null, site, Arm64::WindowBase + skip_to, guard}, false);
}

bool InstallD1Skip(u64 site, std::span<const u8> span, u64 skip_to, D1SkipCallback skip) {
    return Install(site, span, {nullptr, site, Arm64::WindowBase + skip_to, -1, skip}, false);
}

bool InstallD1NullRdiSkip(u64 site, std::span<const u8> span, u64 skip_to,
                          D1DetourCallback on_null) {
    return InstallD1NullRegSkip(site, span, skip_to, D1NullGuardReg::Rdi, on_null);
}

RedZonePatchResult PatchRedZoneMemoryInstructions(u64, u64, std::span<const uintptr_t>) {
    return {};
}

RedZonePatchResult PatchCpuInstructionsStatically(u64, u64, std::span<const uintptr_t>) {
    return {};
}

} // namespace Core
