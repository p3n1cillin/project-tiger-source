// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

// Runs SRT walkers without the guest code translator on ARM64.
//
// A walker is a short x86 function, kept as x86 so that the shader cache stays portable. Every
// draw calls one per stage, and entering and leaving translated code cost more than the walk.
// Nearly all of them only follow pointers and copy dwords at fixed offsets, so those are decoded
// once into a list of steps. A walker with anything else (offsets computed at run time) keeps
// running through the translator. D1_SRT_NATIVE=0 turns this off; D1_SRT_CHECK=N compares one walk
// in N with the translated walker and logs how many differ.

#include "common/arch.h"

#ifdef ARCH_ARM64

#include <atomic>
#include <cstdlib>
#include <cstring>
#include <mutex>
#include <sys/ucontext.h>
#include "common/logging/log.h"
#include "common/signal_context.h"
#include "core/signals.h"
#include "core/tls.h"
#include "shader_recompiler/ir/passes/srt.h"

extern "C" {
u64 d1_srt_load_ptr(const u8* src);
void d1_srt_copy(const u8* src, u32* dst, u64 count);
extern const u8 d1_srt_load_ptr_insn[];
extern const u8 d1_srt_copy_insn[];
}

// The only two instructions that read guest memory, at known addresses for the fault handler.
asm(R"(
.text
.p2align 4
.globl _d1_srt_load_ptr
.globl _d1_srt_load_ptr_insn
_d1_srt_load_ptr:
_d1_srt_load_ptr_insn:
    ldr x0, [x0]
    ret
.p2align 4
.globl _d1_srt_copy
.globl _d1_srt_copy_insn
_d1_srt_copy:
_d1_srt_copy_insn:
1:  ldr w3, [x0]
    add x0, x0, #4
    str w3, [x1], #4
    subs x2, x2, #1
    b.ne 1b
    ret
)");

namespace Shader {

namespace {

constexpr u64 PointerMask = 0xFFFFFFFFFFFFULL;
constexpr size_t MaxDepth = 16;

thread_local bool t_faulted = false;
thread_local bool t_patched_read = false;

/// Unreadable memory reads as zero, as the x86 walkers do once patched.
bool OnFault(void* context, void*) {
    const auto* pc = static_cast<const u8*>(Common::GetRip(context));
    auto& state = static_cast<ucontext_t*>(context)->uc_mcontext->__ss;
    if (pc == d1_srt_load_ptr_insn) {
        state.__x[0] = 0;
    } else if (pc == d1_srt_copy_insn) {
        state.__x[3] = 0;
    } else {
        return false;
    }
    state.__pc += 4;
    t_faulted = true;
    return true;
}

bool EnvIs(const char* name, char value) {
    const char* v = std::getenv(name);
    return v && v[0] == value;
}

/// Reads the displacement of a [reg + disp] operand; false for another addressing mode.
bool ReadDisp(const u8*& p, const u8* end, u8 modrm, u8 base, s32& disp) {
    if ((modrm & 7) != base) {
        return false;
    }
    switch (modrm >> 6) {
    case 0:
        disp = 0;
        return true;
    case 1:
        if (end - p < 1) {
            return false;
        }
        disp = static_cast<s8>(*p++);
        return true;
    case 2:
        if (end - p < 4) {
            return false;
        }
        std::memcpy(&disp, p, 4);
        p += 4;
        return true;
    default:
        return false;
    }
}

bool Decode(const u8* p, size_t size, std::vector<SrtNative::Step>& steps) {
    using Kind = SrtNative::Kind;
    constexpr u8 Rdi = 7;
    constexpr u8 Rsi = 6;
    const u8* const end = p + size;
    size_t depth = 0;
    bool mask_loaded = false;
    // A load into r10d waits here for the store that follows it.
    bool have_load = false;
    s32 load_disp = 0;
    const auto starts = [&](std::initializer_list<u8> bytes) {
        return size_t(end - p) >= bytes.size() && std::equal(bytes.begin(), bytes.end(), p);
    };
    while (p < end) {
        s32 disp{};
        if (starts({0x57})) { // push rdi
            p += 1;
            if (++depth > MaxDepth) {
                return false;
            }
            steps.push_back({Kind::Push});
        } else if (starts({0x5F})) { // pop rdi
            p += 1;
            if (depth-- == 0) {
                return false;
            }
            steps.push_back({Kind::Pop});
        } else if (starts({0x48, 0x8B}) && end - p > 2 && ((p[2] >> 3) & 7) == Rdi) {
            const u8 modrm = p[2]; // mov rdi, [rdi + disp]
            p += 3;
            if (!ReadDisp(p, end, modrm, Rdi, disp)) {
                return false;
            }
            steps.push_back({Kind::Follow, 0, 0, disp});
        } else if (starts({0x49, 0xBA})) { // mov r10, imm64
            u64 imm{};
            if (end - p < 10) {
                return false;
            }
            std::memcpy(&imm, p + 2, 8);
            p += 10;
            if (imm != PointerMask) {
                return false;
            }
            mask_loaded = true;
            have_load = false;
        } else if (starts({0x4C, 0x21, 0xD7})) { // and rdi, r10
            p += 3;
            if (!mask_loaded || steps.empty() || steps.back().kind != Kind::Follow) {
                return false; // Follow masks the pointer
            }
            steps.back().count = 1;
        } else if (starts({0x44, 0x8B}) && end - p > 2 && ((p[2] >> 3) & 7) == 2) {
            const u8 modrm = p[2]; // mov r10d, [rdi + disp]
            p += 3;
            if (!ReadDisp(p, end, modrm, Rdi, load_disp)) {
                return false;
            }
            have_load = true;
            mask_loaded = false;
        } else if (starts({0x44, 0x89}) && end - p > 2 && ((p[2] >> 3) & 7) == 2) {
            const u8 modrm = p[2]; // mov [rsi + disp], r10d
            p += 3;
            if (!have_load || !ReadDisp(p, end, modrm, Rsi, disp) || disp < 0 || disp % 4) {
                return false;
            }
            have_load = false;
            const u32 dst = u32(disp) / 4;
            if (!steps.empty() && steps.back().kind == Kind::Copy &&
                steps.back().dst + steps.back().count == dst &&
                steps.back().disp + s32(steps.back().count) * 4 == load_disp) {
                ++steps.back().count;
            } else {
                steps.push_back({Kind::Copy, dst, 1, load_disp});
            }
        } else if (starts({0xC3})) { // ret
            for (const auto& step : steps) {
                if (step.kind == Kind::Follow && step.count == 0) {
                    return false;
                }
            }
            return depth == 0;
        } else {
            return false;
        }
    }
    return false;
}

/// A pointer the game left empty: what is behind it reads as zero, without the cost of a fault.
bool IsNull(const u8* ptr) {
    return reinterpret_cast<uintptr_t>(ptr) < 0x1000;
}

void Walk(const std::vector<SrtNative::Step>& steps, const u32* user_data, u32* flat) {
    using Kind = SrtNative::Kind;
    const u8* stack[MaxDepth];
    size_t depth = 0;
    const u8* ptr = reinterpret_cast<const u8*>(user_data);
    for (const auto& step : steps) {
        switch (step.kind) {
        case Kind::Push:
            stack[depth++] = ptr;
            break;
        case Kind::Pop:
            ptr = stack[--depth];
            break;
        case Kind::Follow:
            ptr = IsNull(ptr)
                      ? nullptr
                      : reinterpret_cast<const u8*>(d1_srt_load_ptr(ptr + step.disp) & PointerMask);
            break;
        case Kind::Copy:
            if (IsNull(ptr)) {
                std::memset(flat + step.dst, 0, step.count * sizeof(u32));
            } else {
                d1_srt_copy(ptr + step.disp, flat + step.dst, step.count);
            }
            break;
        }
    }
}

} // namespace

bool SrtNative::ReadPatched(u64 address, u32* dst, u64 dwords, PFN_Patch patch, void* context) {
    if (address < 0x1000) {
        return false;
    }
    t_faulted = false;
    t_patched_read = true;
    d1_srt_copy(reinterpret_cast<const u8*>(address), dst, dwords);
    t_patched_read = false;
    return !t_faulted && patch(context, address, dst, dwords);
}

bool SrtNative::InPatchedRead() {
    return t_patched_read;
}

bool SrtNative::RunPatched(const u32* user_data, u32* flat, PFN_Patch patch, void* context) const {
    if (!native) {
        return false;
    }
    u64 stack[MaxDepth];
    size_t depth = 0;
    u64 ptr = reinterpret_cast<u64>(user_data);
    for (const auto& step : steps) {
        switch (step.kind) {
        case Kind::Push:
            stack[depth++] = ptr;
            break;
        case Kind::Pop:
            ptr = stack[--depth];
            break;
        case Kind::Follow: {
            u32 words[2];
            if (!ReadPatched(ptr + step.disp, words, 2, patch, context)) {
                return false;
            }
            ptr = (u64{words[1]} << 32 | words[0]) & PointerMask;
            break;
        }
        case Kind::Copy:
            if (!ReadPatched(ptr + step.disp, flat + step.dst, step.count, patch, context)) {
                return false;
            }
            break;
        }
    }
    return true;
}

void SrtNative::RegisterFaultHandler() {
    static std::once_flag once;
    std::call_once(once, [] {
        constexpr u32 priority = 1; // after the memory invalidation handler
        Core::Signals::Instance()->RegisterAccessViolationHandler(OnFault, priority);
    });
}

SrtNative::SrtNative(const u8* code, size_t size) {
    static const bool enabled = !EnvIs("D1_SRT_NATIVE", '0');
    native = enabled && Decode(code, size, steps);
    if (enabled && !native) {
        LOG_INFO(Lib_VideoOut, "D1 SRT walker of {} bytes stays translated", size);
    }
}

void SrtNative::Run(PFN_SrtWalker walker, const u32* user_data, u32* flat, size_t flat_size) {
    if (!native) {
        Core::CallGuest(walker, user_data, flat);
        return;
    }
    t_faulted = false;
    Walk(steps, user_data, flat);
    if (t_faulted) [[unlikely]] {
        // A fault costs far more than a call, and the translated walker patches its loads.
        LOG_WARNING(Lib_VideoOut, "D1 SRT walker met unreadable memory, stays translated");
        native = false;
        return;
    }
    static const u32 check_every = [] {
        const char* v = std::getenv("D1_SRT_CHECK");
        return v ? static_cast<u32>(std::atoi(v)) : 0u;
    }();
    static thread_local u32 since_check = 0;
    if (check_every && ++since_check >= check_every) [[unlikely]] {
        since_check = 0;
        std::vector<u32> expected(flat, flat + flat_size);
        Core::CallGuest(walker, user_data, expected.data());
        static std::atomic<u64> walks{0}, differ{0};
        if (std::memcmp(expected.data(), flat, flat_size * sizeof(u32)) != 0) {
            ++differ;
        }
        if (const u64 n = ++walks; n == 200 || n % 50000 == 0) {
            LOG_INFO(Lib_VideoOut, "D1 SRT check: {} walks compared, {} differ", n, differ.load());
        }
    }
}

} // namespace Shader

#endif
