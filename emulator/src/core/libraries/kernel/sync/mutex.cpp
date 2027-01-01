// SPDX-FileCopyrightText: Copyright 2024 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#include "mutex.h"

#include <cstdlib>

#include "common/assert.h"

#ifdef _WIN64
#include <immintrin.h>
#pragma comment(lib, "synchronization.lib")
#elif defined(__APPLE__)
#include <os/os_sync_wait_on_address.h>
#endif

namespace Libraries::Kernel {

#if defined(_WIN64) || defined(__APPLE__)
/// D1_FAST_LOCKS=1: guest mutexes are locked in user space (see mutex.h).
static bool FastLocks() {
    static const bool on = [] {
        const char* v = std::getenv("D1_FAST_LOCKS");
        return v && v[0] == '1';
    }();
    return on;
}
#endif

#ifdef __APPLE__
void TimedMutex::Wait(u64 timeout_ns) {
    // Returns at once if the word is no longer Contended. Whatever the reason it returns for, the
    // callers look at the word again.
    if (timeout_ns) {
        os_sync_wait_on_address_with_timeout(&state, Contended, sizeof(u32),
                                             OS_SYNC_WAIT_ON_ADDRESS_NONE,
                                             OS_CLOCK_MACH_ABSOLUTE_TIME, timeout_ns);
    } else {
        os_sync_wait_on_address(&state, Contended, sizeof(u32), OS_SYNC_WAIT_ON_ADDRESS_NONE);
    }
}

TimedMutex::TimedMutex() : fast{FastLocks()} {}
#endif

#ifdef _WIN64
void TimedMutex::Wait(u32 timeout_ms) {
    u32 contended = Contended;
    WaitOnAddress(&state, &contended, sizeof(contended), timeout_ms);
}
#endif

#ifndef __APPLE__
TimedMutex::TimedMutex() {
#ifdef _WIN64
    fast = FastLocks();
    if (!fast) {
        mtx = CreateMutex(nullptr, false, nullptr);
        ASSERT(mtx);
    }
#endif
}
#endif

TimedMutex::~TimedMutex() {
#ifdef _WIN64
    if (mtx) {
        CloseHandle(mtx);
    }
#endif
}

void TimedMutex::lock() {
#ifdef _WIN64
    if (fast) {
        if (try_lock()) {
            return;
        }
        // Holders are usually done within a few hundred cycles: spin briefly before sleeping.
        for (u32 spins = 0; spins < 128; ++spins) {
            _mm_pause();
            if (state.load(std::memory_order_relaxed) == Free && try_lock()) {
                return;
            }
        }
        while (state.exchange(Contended, std::memory_order_acquire) != Free) {
            Wait(INFINITE);
        }
        return;
    }
    for (;;) {
        u64 res = WaitForSingleObjectEx(mtx, INFINITE, true);
        if (res == WAIT_OBJECT_0) {
            return;
        }
    }
#else
#ifdef __APPLE__
    if (fast) {
        if (try_lock()) {
            return;
        }
        while (state.exchange(Contended, std::memory_order_acq_rel) != Free) {
            Wait(0);
        }
        return;
    }
#endif
    mtx.lock();
#endif
}

bool TimedMutex::try_lock() {
#ifdef _WIN64
    if (fast) {
        u32 expected = Free;
        return state.compare_exchange_strong(expected, Locked, std::memory_order_acquire,
                                             std::memory_order_relaxed);
    }
    return WaitForSingleObjectEx(mtx, 0, true) == WAIT_OBJECT_0;
#else
#ifdef __APPLE__
    if (fast) {
        u32 expected = Free;
        return state.compare_exchange_strong(expected, Locked, std::memory_order_acq_rel,
                                             std::memory_order_relaxed);
    }
#endif
    return mtx.try_lock();
#endif
}

void TimedMutex::unlock() {
#ifdef _WIN64
    if (fast) {
        if (state.exchange(Free, std::memory_order_release) == Contended) {
            WakeByAddressSingle(&state);
        }
        return;
    }
    ReleaseMutex(mtx);
#else
#ifdef __APPLE__
    if (fast) {
        if (state.exchange(Free, std::memory_order_acq_rel) == Contended) {
            os_sync_wake_by_address_any(&state, sizeof(u32), OS_SYNC_WAKE_BY_ADDRESS_NONE);
        }
        return;
    }
#endif
    mtx.unlock();
#endif
}

} // namespace Libraries::Kernel