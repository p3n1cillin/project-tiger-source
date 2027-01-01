// SPDX-FileCopyrightText: Copyright 2025 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#include <cstring>
#include "common/arch.h"
#include "common/scope_exit.h"
#include "common/types.h"
#ifdef ARCH_ARM64
#include "core/arm64/guest_cpu.h"
#endif
#ifdef _WIN32
#include <malloc.h>
#endif

namespace Xbyak {
class CodeGenerator;
}

namespace Libraries::Fiber {
struct OrbisFiberContext;
}

namespace Core {

union DtvEntry {
    std::size_t counter;
    u8* pointer;
};

struct Tcb {
    Tcb* tcb_self;
    DtvEntry* tcb_dtv;
    void* tcb_thread;
    void* tcb_spare[2];
    u64 tcb_canary;
    ::Libraries::Fiber::OrbisFiberContext* tcb_fiber;
};

#ifdef _WIN32
/// Gets the thread local storage key for the TCB block.
u32 GetTcbKey();
#endif

/// Sets the data pointer to the TCB block.
void SetTcbBase(void* image_address);

/// Retrieves Tcb structure for the calling thread.
Tcb* GetTcbBase();

/// Makes sure TLS is initialized for the thread before entering guest.
void InitializeTLS();

/// Return address of the most recent guest call into an HLE function on this thread.
inline thread_local VAddr g_guest_caller_address{};

template <auto f>
struct HostCallWrapperImpl;

#ifdef ARCH_ARM64

// The guest cannot jump into ARM64 code: it gets an address that stands for the function, and the
// wrapper moves the arguments from the guest's registers.
template <class ReturnType, class... Args, PS4_SYSV_ABI ReturnType (*func)(Args...)>
struct HostCallWrapperImpl<func> {
    static void Bridge(Arm64::Cpu& cpu, u64) {
        [[maybe_unused]] Arm64::ArgReader reader{cpu};
        std::tuple<Args...> args{reader.template Get<Args>()...};
        if constexpr (std::is_void_v<ReturnType>) {
            std::apply(func, args);
        } else {
            Arm64::SetResult<std::decay_t<ReturnType>>(cpu, std::apply(func, args));
        }
    }
    static auto Address() {
        static const u64 address = Arm64::RegisterBridge(&Bridge);
        return reinterpret_cast<ReturnType (*)(Args...)>(address);
    }
};

#define HOST_CALL(func) (Core::HostCallWrapperImpl<func>::Address())

#else

template <class ReturnType, class... Args, PS4_SYSV_ABI ReturnType (*func)(Args...)>
struct HostCallWrapperImpl<func> {
    static ReturnType PS4_SYSV_ABI wrap(Args... args) {
        const VAddr previous_caller = g_guest_caller_address;
        g_guest_caller_address = reinterpret_cast<VAddr>(__builtin_return_address(0));
        SCOPE_EXIT {
            g_guest_caller_address = previous_caller;
        };
        return func(args...);
    }
};

#define HOST_CALL(func) (Core::HostCallWrapperImpl<func>::wrap)

#endif

/// Calls a function pointer received from the guest.
template <class Func, class... Args>
decltype(auto) CallGuest(Func func, Args&&... args) {
#ifdef ARCH_ARM64
    return Arm64::CallGuest(func, std::forward<Args>(args)...);
#else
    return func(std::forward<Args>(args)...);
#endif
}

} // namespace Core
