// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

// Runs the guest's x86-64 code on ARM64 hosts: guest state, calls in both directions.

#include <cstring>
#include <span>
#include <tuple>
#include <type_traits>

#include "common/types.h"

namespace Core::Arm64 {

struct Cpu {
    u64 gpr[16];    // 0, in x86 order: rax rcx rdx rbx rsp rbp rsi rdi r8..r15
    u8 xmm[16][16]; // 128
    u8 ymmh[16][16];
    u64 rip;     // 640
    u64 pf;      // 648
    u64 fs;      // 656
    u64 host[2]; // 664
    u32 mxcsr;   // 680
    u32 nzcv;    // 684
    u64 tsc_int; // 688
    u64 tsc_frac;
    // x87, kept in double precision: only the C library's number formatting and the bots' aim use it.
    double st[8]{};
    u32 st_top = 0;
    u16 fcw = 0x37F;
    u16 fsw = 0; // 696
};

// Guest code lives in one window. Its dispatch table (8 bytes per guest byte) and the translated
// code follow, so everything is within reach of a PC-relative address.
constexpr u64 WindowBase = 0x400000000ULL;
constexpr u64 WindowSize = 0x10000000ULL;
constexpr u64 HostX86Base = WindowBase + 0xC000000ULL; // x86 code made by the emulator itself
constexpr u64 BridgeBase = WindowBase + 0xF000000ULL;  // "addresses" of host functions
constexpr u64 TableBase = WindowBase + WindowSize;
constexpr u64 CodeBase = TableBase + WindowSize * 8;
constexpr u64 CodeSize = 0x20000000ULL;
constexpr u64 HeapBase = CodeBase + CodeSize + 0x10000000ULL;

/// State of the calling thread.
Cpu& Current();

/// Gives a host function an address the guest can call.
using Bridge = void (*)(Cpu&, u64 arg);
u64 RegisterBridge(Bridge fn, u64 arg = 0, const char* name = nullptr);

inline bool IsGuestCode(u64 addr) {
    return addr - WindowBase < WindowSize;
}

/// Runs guest code at `entry` until it returns. Arguments must already be in the state.
void Run(Cpu& cpu, u64 entry);

/// Starts a guest thread function on the given stack.
void* RunThread(void* arg, void* func, void* stack);
[[noreturn]] void RunMain(u64 entry, u64 params, u64 exit_func);

/// Hooks used by the D1 detours; must be added before the guest runs the site.
/// `null_guard`: the hook only runs when this register is null (tested by the translated code).
using Hook = bool (*)(Cpu&, u64 data); // true: rip was changed, continue there
void AddHook(u64 addr, Hook fn, u64 data, int null_guard = -1);

/// Writes `n` bytes over the guest's code at `addr` while it may be running, and has it run from then on. Null when done, else why
/// nothing was changed. Code of ours goes to the pages from HostX86Base on: only there and where this wrote are the flags kept
/// for code that is jumped to, called or returned to.
const char* PatchCode(u64 addr, const void* bytes, size_t n);

/// Translates now, on the calling thread, what earlier runs needed (listed in the file at `path`), and adds to that
/// file what this run needs besides. After every AddHook and patch of the guest's code. Returns how many regions.
/// `ahead` false: only keeps the list.
size_t TranslateAhead(const char* path, bool ahead);
/// Writes out what the list still holds in memory.
void SaveTranslated();
/// Regions the guest had to wait for so far, and the time that took.
void TranslationCounts(u64& needed, u64& ns);

/// Length of the guest instruction at `addr`.
u32 InstructionLength(u64 addr);

/// Handles a fault raised by translated code. Returns true when it may resume.
bool HandleFault(int sig, void* ucontext);
/// Logs the guest state of a fault that will not be handled.
void LogFault(void* ucontext);
/// Turns the translated load at `host_pc` into a zero.
void ZeroLoad(u64 host_pc);
/// Guest address of a host program counter, or 0.
u64 GuestAddress(u64 host_pc);

template <class T>
constexpr bool IsVec = std::is_same_v<std::remove_cv_t<T>, __int128>;

struct ArgReader {
    Cpu& cpu;
    int gp = 0, fp = 0;
    u64 stack;

    explicit ArgReader(Cpu& c) : cpu{c}, stack{c.gpr[4] + 8} {}

    u64 Int() {
        static constexpr int Order[6] = {7, 6, 2, 1, 8, 9};
        return gp < 6 ? cpu.gpr[Order[gp++]] : Stack();
    }
    u64 Stack() {
        const u64 v = *reinterpret_cast<u64*>(stack);
        stack += 8;
        return v;
    }
    template <class T>
    T Get() {
        if constexpr (std::is_reference_v<T>) {
            return reinterpret_cast<T>(*reinterpret_cast<std::remove_reference_t<T>*>(Int()));
        } else if constexpr (std::is_floating_point_v<T>) {
            T v;
            if (fp < 8) {
                std::memcpy(&v, cpu.xmm[fp++], sizeof(T));
            } else {
                const u64 s = Stack();
                std::memcpy(&v, &s, sizeof(T));
            }
            return v;
        } else if constexpr (IsVec<T>) {
            std::remove_cv_t<T> v{};
            if (fp < 8) {
                std::memcpy(&v, cpu.xmm[fp++], 16);
            }
            return v;
        } else if constexpr (sizeof(T) <= 8) {
            const u64 v = Int();
            std::remove_cv_t<T> r;
            std::memcpy(&r, &v, sizeof(T));
            return r;
        } else {
            std::remove_cv_t<T> r;
            if constexpr (sizeof(T) <= 16) {
                if (gp <= 4) {
                    const u64 v[2] = {Int(), Int()};
                    std::memcpy(&r, v, sizeof(T));
                    return r;
                }
            }
            std::memcpy(&r, reinterpret_cast<void*>(stack), sizeof(T));
            stack += (sizeof(T) + 7) & ~7ULL;
            return r;
        }
    }
};

template <class R>
void SetResult(Cpu& cpu, const R& r) {
    if constexpr (std::is_floating_point_v<R> || IsVec<R>) {
        std::memset(cpu.xmm[0], 0, 16);
        std::memcpy(cpu.xmm[0], &r, sizeof(R));
    } else {
        static_assert(sizeof(R) <= 16, "struct returned through a hidden pointer");
        u64 v[2]{};
        if constexpr (std::is_integral_v<R> && std::is_signed_v<R>) {
            v[0] = static_cast<u64>(static_cast<s64>(r));
        } else {
            std::memcpy(v, &r, sizeof(R));
        }
        cpu.gpr[0] = v[0];
        if constexpr (sizeof(R) > 8) {
            cpu.gpr[2] = v[1];
        }
    }
}

/// Saves the state around a nested call from the host into the guest.
u64 CallWithArgs(u64 func, std::span<const u64> ints, std::span<const double> floats,
                 double* float_result);

/// Calls a function pointer that came from the guest.
template <class R, class... Params, class... Args>
R CallGuest(R (*func)(Params...), Args&&... args) {
    const u64 addr = reinterpret_cast<u64>(func);
    if (!IsGuestCode(addr)) {
        return func(static_cast<Params>(args)...);
    }
    u64 ints[sizeof...(Params) + 1]{};
    double floats[sizeof...(Params) + 1]{};
    size_t ni = 0, nf = 0;
    const auto add = [&]<class T>(T v) {
        static_assert(sizeof(T) <= 8);
        if constexpr (std::is_floating_point_v<T>) {
            std::memcpy(&floats[nf++], &v, sizeof(T));
        } else if constexpr (std::is_integral_v<T> && std::is_signed_v<T>) {
            ints[ni++] = static_cast<u64>(static_cast<s64>(v));
        } else {
            std::memcpy(&ints[ni++], &v, sizeof(T));
        }
    };
    (add(static_cast<Params>(args)), ...);
    double fr{};
    const u64 r = CallWithArgs(addr, {ints, ni}, {floats, nf}, &fr);
    if constexpr (std::is_floating_point_v<R>) {
        R out;
        std::memcpy(&out, &fr, sizeof(R));
        return out;
    } else if constexpr (!std::is_void_v<R>) {
        static_assert(sizeof(R) <= 8);
        R out;
        std::memcpy(&out, &r, sizeof(R));
        return out;
    }
}

} // namespace Core::Arm64
