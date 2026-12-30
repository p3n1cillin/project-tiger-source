// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

// D1: D1_FRAME_TRACE=1 records a frame timeline: every 10 s, one second of timestamped events
// (guest GPU submits and flips, the guest's waits on GPU events, semaphores and sleeps, the GPU
// command decoder's waits and drains, the execution thread's draws) from every thread, written
// to d1_frame_trace_N.json (N = 0-5) in the working directory in Chrome's trace event format
// (Perfetto / chrome://tracing open it). Off, each event site costs one relaxed atomic load.

#include <atomic>
#include <cstddef>
#include <cstdint>
#include <cstdlib>

namespace D1Trace {

namespace detail {
inline std::atomic<bool> g_active{false};
inline std::atomic<bool> g_sums{false}; ///< D1_LATE_FRAMES
void Record(const char* name, std::uint64_t arg, char phase);
std::uint64_t SteadyNs();
/// Read tens of thousands of times a frame while a trace is kept: the steady clock takes 27 ns on
/// an M5, 15% of the busiest thread, and the CPU's own counter, which it is made from, under 1 ns.
inline std::uint64_t NowNs() {
#if defined(__APPLE__) && defined(__aarch64__)
    static const std::uint64_t hz = [] {
        std::uint64_t v;
        asm volatile("mrs %0, cntfrq_el0" : "=r"(v));
        return v;
    }();
    if (hz == 1'000'000'000) { // (24 MHz before the M3)
        std::uint64_t v;
        asm volatile("mrs %0, cntvct_el0" : "=r"(v));
        return v;
    }
#endif
    return SteadyNs();
}
std::uint64_t ThreadCpuNs(); ///< 0 where it is not known

/// D1_LATE_FRAMES: what a thread spent in each scope since it began. Only that thread writes its
/// own (plain loads and stores, no lock); the thread that shows the frames reads the differences.
struct Sum {
    std::atomic<const char*> name{nullptr};
    std::atomic<std::uint64_t> ns{0};
    std::atomic<std::uint64_t> count{0};
    std::atomic<std::uint64_t> arg{0};
};
constexpr std::size_t NumSums = 64;
Sum* NewSums(); ///< this thread's, kept for the process's life
inline thread_local Sum* t_sums = nullptr;

inline void Add(const char* name, std::uint64_t ns, std::uint64_t arg) {
    if (!t_sums) {
        t_sums = NewSums();
    }
    std::size_t i = (reinterpret_cast<std::uintptr_t>(name) >> 2) % NumSums;
    for (std::size_t tries = 0; tries < NumSums; ++tries, i = (i + 1) % NumSums) {
        Sum& s = t_sums[i];
        const char* have = s.name.load(std::memory_order_relaxed);
        if (have == nullptr) {
            s.name.store(name, std::memory_order_release);
            have = name;
        }
        if (have == name) {
            constexpr auto relaxed = std::memory_order_relaxed;
            s.ns.store(s.ns.load(relaxed) + ns, relaxed);
            s.count.store(s.count.load(relaxed) + 1, relaxed);
            s.arg.store(s.arg.load(relaxed) + arg, relaxed);
            return;
        }
    }
}
} // namespace detail

/// Starts the recorder thread when D1_FRAME_TRACE=1 or D1_HITCH_TRACE is set (once).
void Start();

/// D1_HITCH_TRACE=/some/directory: always records, and writes the last second or two there
/// (d1_hitch_N.json, 40 at most, five seconds apart or more) whenever a frame comes later than
/// D1_HITCH_TRACE_MS (45) after the one before. Called once per frame shown.
///
/// D1_LATE_FRAMES=22: one log line for each frame shown more than that many ms after the one
/// before (four a second at most): what each thread spent in each scope, in ms, as usual / the
/// frame before / this one. Nothing is recorded or written meanwhile, so it can stay on.
void NoteFrame();

inline bool Active() {
    return detail::g_active.load(std::memory_order_relaxed);
}

inline bool Summing() {
    return detail::g_sums.load(std::memory_order_relaxed);
}

/// An instant event.
inline void Mark(const char* name, std::uint64_t arg = 0) {
    if (Active()) {
        detail::Record(name, arg, 'i');
    }
    if (Summing()) {
        detail::Add(name, 0, arg);
    }
}

/// A begin/end pair around a scope (`name` must be a string literal).
class Scope {
public:
    explicit Scope(const char* name_, std::uint64_t arg_ = 0) : name{name_}, arg{arg_} {
        if (Active()) {
            on = true;
            detail::Record(name, arg, 'B');
        }
        if (Summing()) {
            start = detail::NowNs();
        }
    }
    ~Scope() {
        if (on) {
            detail::Record(name, 0, 'E');
        }
        if (start != 0) {
            detail::Add(name, detail::NowNs() - start, arg);
        }
    }
    Scope(const Scope&) = delete;
    Scope& operator=(const Scope&) = delete;

private:
    const char* name;
    std::uint64_t arg;
    std::uint64_t start = 0;
    bool on = false;
};

/// D1_LATE_DRAWS=1 (with D1_LATE_FRAMES): also sums the scopes that run at every draw (SlowScope
/// without `cpu`).
inline bool SummingFine() {
    static const bool fine = [] {
        const char* v = std::getenv("D1_LATE_DRAWS");
        return v && v[0] == '1';
    }();
    return fine && Summing();
}

/// For what runs thousands of times a frame: nothing unless it took half a millisecond, then one
/// instant event at its end, whose argument is the time it took and, with `cpu`, how much of that
/// the thread was really running (the rest is waiting: memory being paged in, a lock, the GPU).
/// Both in microseconds: time * 1000000 + running time (999999: not measured).
class SlowScope {
public:
    explicit SlowScope(const char* name_, bool cpu_ = false) : name{name_}, cpu{cpu_} {
        if (Active() || (cpu ? Summing() : SummingFine())) {
            start = detail::NowNs();
            cpu_start = cpu && Active() ? detail::ThreadCpuNs() : 0;
        }
    }
    ~SlowScope() {
        if (start == 0) {
            return;
        }
        const std::uint64_t took = detail::NowNs() - start;
        if (Summing()) {
            detail::Add(name, took, 0);
        }
        if (Active() && took >= 500'000) {
            const std::uint64_t ran = cpu ? (detail::ThreadCpuNs() - cpu_start) / 1000 : 999'999;
            detail::Record(name, took / 1000 * 1'000'000 + (ran < 999'999 ? ran : 999'999), 'i');
        }
    }
    SlowScope(const SlowScope&) = delete;
    SlowScope& operator=(const SlowScope&) = delete;

private:
    const char* name;
    bool cpu;
    std::uint64_t start = 0;
    std::uint64_t cpu_start = 0;
};

} // namespace D1Trace
