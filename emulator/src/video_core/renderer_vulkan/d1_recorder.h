// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

// D1_GPU_THREADS=2: a second thread records the draw path's Vulkan commands.
//
// The GPU command processor thread decodes PM4, resolves pipelines, buffers and textures, and
// records each draw's Vulkan commands. In Destiny's heavy scenes it is busy ~90% of the time and
// sets the frame rate; ~0.85 us of a ~4.2 us draw is the driver recording commands (push
// descriptors, binds, dynamic state, the draw). With this on, the draw path writes those commands
// into a single-producer single-consumer ring instead, as self-contained copies, and this thread
// replays them into the same command buffer in the same order. Anything that records directly
// (copies, uploads, clears, submits) first waits until the ring is empty (Sync), so the command
// buffer only ever has one writer and the command order is unchanged.
//
// The ring knows nothing about Vulkan: a command is a function pointer and a payload. This header
// has no emulator dependencies, so tests/test_d1_draw_perf.cpp builds it alone.

#pragma once

#include "common/d1_switch.h"
#include "common/d1_trace.h"

#include <algorithm>
#include <atomic>
#include <chrono>
#include <condition_variable>
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <deque>
#include <functional>
#include <memory>
#include <mutex>
#include <new>
#include <thread>
#include <type_traits>
#include <utility>
#include <vector>
#if defined(_MSC_VER)
#include <intrin.h>
#elif defined(__x86_64__)
#include <immintrin.h>
#endif

namespace Vulkan::D1Rec {

/// D1_GPU_THREADS=N (N >= 2) turns the recording thread on; unset or 1 keeps one thread.
inline int GpuThreads() {
    static const int n = [] {
        const char* v = std::getenv("D1_GPU_THREADS");
        return (v && v[0] >= '0' && v[0] <= '9') ? std::atoi(v) : 1;
    }();
    return n;
}

inline bool Enabled() {
    return GpuThreads() >= 2;
}

/// D1_RECORD_COPIES=1 (with D1_GPU_THREADS=2): the recording thread also makes the per-draw copies
/// of read-only guest data (constants, geometry that changes) into the stream buffer. The command
/// processor waits for it before every packet that lets the game see GPU progress or writes guest
/// memory, so the game cannot reuse that memory before it is copied.
inline bool DeferCopies() {
    static const bool on = [] {
        const char* v = std::getenv("D1_RECORD_COPIES");
        return Enabled() && v && v[0] == '1';
    }();
    return on;
}

/// D1_REC_SPIN=N: how many pauses an idle consumer thread spins before it sleeps (default 8192,
/// ~100 us). Spinning keeps it ready for the next command; on a CPU the game also needs, fewer
/// leaves those cycles to the game's threads.
inline std::uint32_t SpinLimit() {
    static const std::uint32_t n = [] {
        const char* v = std::getenv("D1_REC_SPIN");
        return (v && v[0] >= '0' && v[0] <= '9') ? static_cast<std::uint32_t>(std::atoi(v)) : 8192u;
    }();
    return n;
}

/// D1_ASYNC_UPLOAD=1 (with D1_RECORD_COPIES): large texture uploads copy guest memory into their
/// staging buffers on worker threads (UploadPool), waited for before each submit and wherever the
/// recording thread's queued copies are (before the game can see GPU progress).
inline bool AsyncUpload();

/// D1_RING_BATCH=1: a draw's commands for the recording thread are published together when the
/// draw is complete (or every 16 KiB), not one by one. Each publish is a locked store on a cache
/// line the consumer polls, ~10 a draw and ~500,000 a second in the Tower, and the recording
/// thread woke for each command.
inline bool RingBatch() {
    static const bool on = [] {
        const char* v = std::getenv("D1_RING_BATCH");
        return v && v[0] == '1';
    }();
    return on;
}

/// D1_SYNC_SLEEP (default on for Apple Silicon): a producer that waits for the consumer sleeps
/// after a short spin. It used to call yield() in a loop: with no other thread ready that returns
/// at once, and the waiting thread kept a whole core, ~80% of the command processor's time in heavy
/// scenes.
inline bool SyncSleep() {
    static const bool on = Common::D1Switch("D1_SYNC_SLEEP");
    return on;
}

inline void CpuRelax() {
#if defined(_MSC_VER) || defined(__x86_64__)
    _mm_pause();
#elif defined(__aarch64__)
    asm volatile("isb"); // a short pause; yield() is a system call here
#else
    std::this_thread::yield();
#endif
}

/// D1_DRAW_HOLD=N (KiB, default 32 on Apple Silicon, 0 = off elsewhere): how much of the draws'
/// commands waits before the recording thread is given it (Recorder::Batch).
inline std::uint64_t HoldBytes() {
    static const std::uint64_t n = [] {
        const char* v = std::getenv("D1_DRAW_HOLD");
        return (v && v[0] >= '0' && v[0] <= '9' ? std::strtoull(v, nullptr, 10)
                : Common::D1AppleSilicon        ? 32
                                                : 0)
               << 10;
    }();
    return n;
}

/// A single-producer single-consumer ring of commands with a consumer thread.
class Recorder {
public:
    using Fn = void (*)(void* payload);
    static constexpr std::size_t Align = 16;

    explicit Recorder(std::size_t capacity = std::size_t{16} << 20)
        : cap{capacity},
          ring{static_cast<std::byte*>(::operator new[](capacity, std::align_val_t{Align}))} {
        static_assert(sizeof(Header) == Align);
    }

    ~Recorder() {
        Stop();
        ::operator delete[](ring, std::align_val_t{Align});
    }

    Recorder(const Recorder&) = delete;
    Recorder& operator=(const Recorder&) = delete;

    /// Starts the consumer thread. `on_start` runs on it first (naming, priority).
    template <typename OnStart>
    void Start(OnStart&& on_start) {
        worker = std::thread([this, on_start = std::forward<OnStart>(on_start)]() mutable {
            on_start();
            Run();
        });
    }

    /// Starts nothing: the producer drains the ring itself in Sync (tests).
    void StartInline() {
        inline_mode = true;
    }

    void Stop() {
        if (!worker.joinable()) {
            return;
        }
        Sync();
        stop.store(true, std::memory_order_seq_cst);
        // A command that does nothing: a sleeping consumer only wakes when `published` changes.
        Alloc(0, [](void*) {});
        PublishNow();
        WakeWorker(true);
        worker.join();
    }

    /// Producer: reserves `bytes` of payload for a command run by `fn`, published by Publish().
    void* Alloc(std::size_t bytes, Fn fn) {
        const std::size_t size = AlignUp(sizeof(Header) + bytes);
        if (size > cap / 4) {
            std::abort(); // a command never comes near this; the ring would deadlock
        }
        std::uint64_t at = head;
        const std::size_t offset = static_cast<std::size_t>(at % cap);
        if (offset + size > cap) {
            // Not enough room before the end: a wrap marker sends the consumer to the start.
            WaitForSpace(at + (cap - offset) + size);
            new (ring + offset) Header{nullptr, static_cast<std::uint32_t>(cap - offset), 0};
            at += cap - offset;
        } else {
            WaitForSpace(at + size);
        }
        std::byte* block = ring + static_cast<std::size_t>(at % cap);
        new (block) Header{fn, static_cast<std::uint32_t>(size), 0};
        head = at + size;
        ++commands;
        return block + sizeof(Header);
    }

    /// Producer: makes every command allocated so far visible to the consumer (inside a Batch:
    /// once enough of them wait).
    void Publish() {
        if (batch_depth != 0 && head - last_published < batch_limit) {
            return;
        }
        PublishNow();
    }

    /// Producer: D1_RING_BATCH: while one lives, Publish() holds commands back until 16 KiB wait;
    /// the last one's end publishes them. Sync() and a full ring publish at once as before.
    /// With `hold` (D1_DRAW_HOLD) the end publishes nothing before HoldBytes() wait: the consumer
    /// kept up with every single draw, then spun until the next, thousands of times a frame. The
    /// producer must call PublishHeld() when it has nothing left to add.
    class Batch {
    public:
        explicit Batch(Recorder* rec_, bool hold_ = false)
            : rec{RingBatch() ? rec_ : nullptr}, hold{hold_ && HoldBytes() != 0} {
            if (rec) {
                ++rec->batch_depth;
                rec->batch_limit = hold ? HoldBytes() : BatchBytes;
            }
        }
        ~Batch() {
            if (rec && --rec->batch_depth == 0 && rec->head != rec->last_published &&
                (!hold || rec->head - rec->last_published >= HoldBytes())) {
                rec->PublishNow();
            }
        }
        Batch(const Batch&) = delete;
        Batch& operator=(const Batch&) = delete;

    private:
        Recorder* rec;
        bool hold;
    };

    /// Producer: publishes what a Batch held back.
    void PublishHeld() {
        if (head != last_published) {
            PublishNow();
        }
    }

    /// Before Start(): `fn` runs whenever every published command has run, on the thread that ran
    /// the last one and before another thread may run any.
    void OnDrained(std::function<void()> fn) {
        on_drained = std::move(fn);
    }

    /// Producer: returns once the consumer has run every command allocated so far. Returns
    /// whether it had to wait.
    bool Sync() {
        if (consumed.load(std::memory_order_acquire) == head) {
            return false;
        }
        // When the consumer is idle (between draws, or asleep), run the rest here rather than
        // wait for it to wake: the busy flag lets one thread at a time run commands. It is not
        // woken either: it would only spin until this is done. (If it runs commands now, it sees
        // these before it sleeps.)
        if (SyncSleep()) {
            last_published = head;
            published.store(head, std::memory_order_seq_cst);
        } else {
            PublishNow();
        }
        std::uint32_t spins = 0;
        while (consumed.load(std::memory_order_acquire) < head) {
            if (TryDrain(head)) {
                break;
            }
            if (++spins < 4096) {
                CpuRelax();
            } else if (SyncSleep()) {
                SleepUntilDrained();
            } else {
                std::this_thread::yield();
            }
        }
        return true;
    }

    /// Producer: the ring position after the last command allocated so far.
    std::uint64_t Head() const {
        return head;
    }

    /// The ring position up to which the consumer has run the commands.
    std::uint64_t Consumed() const {
        return consumed.load(std::memory_order_acquire);
    }

    bool Idle() const {
        return consumed.load(std::memory_order_acquire) == head;
    }

    std::uint64_t Commands() const {
        return commands;
    }

    /// Typed helper: runs `fn(payload)` on the consumer with a T built here from `args`, then
    /// destroys it.
    template <typename T, typename... Args>
    T* Emit(Args&&... args) {
        static_assert(alignof(T) <= Align);
        void* p = Alloc(sizeof(T), [](void* raw) {
            T* t = static_cast<T*>(raw);
            (*t)();
            t->~T();
        });
        return new (p) T{std::forward<Args>(args)...};
    }

private:
    struct alignas(Align) Header {
        Fn fn;              ///< null: wrap to the start of the ring
        std::uint32_t size; ///< the whole block, header included
        std::uint32_t pad;
    };

    static std::size_t AlignUp(std::size_t n) {
        return (n + Align - 1) & ~(Align - 1);
    }

    void PublishNow() {
        last_published = head;
        published.store(head, std::memory_order_seq_cst);
        WakeWorker(false);
    }

    void WaitForSpace(std::uint64_t end) {
        // D1: the consumer's position is read again only when the ring looks full from the last
        // reading: the consumer writes that cache line after every command.
        if (end - consumed_seen <= cap) {
            return;
        }
        while (end - (consumed_seen = consumed.load(std::memory_order_acquire)) > cap) {
            PublishNow();
            if (!TryDrain(head)) {
                CpuRelax();
            }
        }
    }

    void WakeWorker(bool force) {
        if (force || sleeping.load(std::memory_order_seq_cst)) {
            published.notify_one();
        }
    }

    /// Runs the commands up to `until` (a published head) if no other thread is running any.
    bool TryDrain(std::uint64_t until) {
        if (busy.exchange(true, std::memory_order_acquire)) {
            return false;
        }
        Drain(until);
        if (on_drained && published.load(std::memory_order_acquire) <= until) {
            on_drained();
        }
        busy.store(false, std::memory_order_seq_cst);
        if (producer_waits.load(std::memory_order_seq_cst)) {
            wakes.fetch_add(1, std::memory_order_seq_cst);
            wakes.notify_one();
        }
        return true;
    }

    /// Producer: D1_SYNC_SLEEP: sleeps until the thread now running commands stops. Nothing is
    /// published meanwhile (this is the only producer), so that is when they have all run, or
    /// when the rest can be run here.
    void SleepUntilDrained() {
        const std::uint32_t seen = wakes.load(std::memory_order_seq_cst);
        producer_waits.store(true, std::memory_order_seq_cst);
        if (busy.load(std::memory_order_seq_cst) &&
            consumed.load(std::memory_order_seq_cst) < head) {
            wakes.wait(seen, std::memory_order_seq_cst);
        }
        producer_waits.store(false, std::memory_order_seq_cst);
    }

    /// Runs commands up to `until`; the caller holds `busy`. Another thread may already have run
    /// past `until`.
    void Drain(std::uint64_t until) {
        std::uint64_t tail = consumed.load(std::memory_order_relaxed);
        while (tail < until) {
            const std::size_t offset = static_cast<std::size_t>(tail % cap);
            auto* header = reinterpret_cast<Header*>(ring + offset);
            if (header->fn) {
                header->fn(ring + offset + sizeof(Header));
            }
            tail += header->size;
            consumed.store(tail, std::memory_order_release);
        }
    }

    void Run() {
        std::uint32_t refused = 0;
        while (true) {
            std::uint64_t until = published.load(std::memory_order_acquire);
            if (until <= consumed.load(std::memory_order_acquire)) {
                if (stop.load(std::memory_order_acquire)) {
                    return;
                }
                // Spin a while (the next draw's commands are usually a few us away), then sleep.
                D1Trace::Scope d1_trace{"ring_idle"}; // D1_FRAME_TRACE
                bool got = false;
                for (std::uint32_t i = 0; i < SpinLimit(); ++i) {
                    CpuRelax();
                    if (published.load(std::memory_order_acquire) != until) {
                        got = true;
                        break;
                    }
                }
                if (!got) {
                    sleeping.store(true, std::memory_order_seq_cst);
                    if (published.load(std::memory_order_seq_cst) == until &&
                        !stop.load(std::memory_order_seq_cst)) {
                        published.wait(until, std::memory_order_seq_cst);
                    }
                    sleeping.store(false, std::memory_order_seq_cst);
                }
                continue;
            }
            if (TryDrain(until)) {
                refused = 0;
            } else if (!SyncSleep() || ++refused < 256) {
                CpuRelax();
            } else {
                // The producer runs them itself (Sync): no use watching it from a second core.
                std::this_thread::sleep_for(std::chrono::microseconds{20});
            }
        }
    }

    const std::size_t cap;
    std::byte* const ring;
    static constexpr std::uint64_t BatchBytes = 16 << 10;
    std::function<void()> on_drained;
    // producer only, on a cache line of their own (the consumer reads cap and ring per command)
    alignas(64) std::uint64_t head = 0; ///< end of the last allocated command
    std::uint64_t commands = 0;
    std::uint64_t consumed_seen = 0;  ///< `consumed` when the producer last had to read it
    std::uint64_t last_published = 0; ///< `head` at the last publish
    std::uint32_t batch_depth = 0;    ///< live Batch objects
    std::uint64_t batch_limit = BatchBytes;
    alignas(64) std::atomic<std::uint64_t> published{0};
    alignas(64) std::atomic<std::uint64_t> consumed{0};
    alignas(64) std::atomic<bool> sleeping{false};
    alignas(64) std::atomic<bool> busy{false};           ///< a thread is running commands
    alignas(64) std::atomic<bool> producer_waits{false}; ///< D1_SYNC_SLEEP
    std::atomic<std::uint32_t> wakes{0};
    std::atomic<bool> stop{false};
    bool inline_mode = false;
    std::thread worker;
};

/// A few worker threads for large memory copies. Wait() returns once every submitted job ran.
class UploadPool {
public:
    static UploadPool& Instance() {
        static UploadPool pool;
        return pool;
    }

    /// The job reads guest memory in [addr, addr + size).
    void Submit(std::uint64_t addr, std::uint64_t size, std::function<void()> job) {
        pending.fetch_add(1, std::memory_order_acq_rel);
        {
            std::scoped_lock lock{mutex};
            jobs.push_back({std::move(job), {addr, addr + size}});
            reads.push_back({addr, addr + size});
        }
        cv.notify_one();
    }

    /// Returns whether it had to wait.
    bool Wait() {
        if (pending.load(std::memory_order_acquire) == 0) {
            return false;
        }
        SpinWhile([this] { return pending.load(std::memory_order_acquire) != 0; });
        return true;
    }

    /// Before guest memory in [addr, addr + size) is written: waits only for the jobs reading it.
    /// Destiny writes a few bytes between draws while textures load, and each write waited for
    /// every texture.
    void WaitFor(std::uint64_t addr, std::uint64_t size) {
        if constexpr (!Common::D1AppleSilicon) {
            Wait();
            return;
        }
        if (pending.load(std::memory_order_acquire) == 0) {
            return;
        }
        SpinWhile([&] {
            std::scoped_lock lock{mutex};
            return std::ranges::any_of(reads, [&](const Range& read) {
                return read.begin < addr + size && addr < read.end;
            });
        });
    }

private:
    struct Range {
        std::uint64_t begin;
        std::uint64_t end;
        bool operator==(const Range&) const = default;
    };
    struct Job {
        std::function<void()> run;
        Range read;
    };

    template <typename F>
    static void SpinWhile(F&& busy) {
        std::uint32_t spins = 0;
        while (busy()) {
            if (++spins < 256) {
                CpuRelax();
            } else {
                std::this_thread::yield();
            }
        }
    }

    UploadPool() {
        // (D1_UPLOAD_THREADS=N: four copy twice as much at once as the two there were)
        const char* v = std::getenv("D1_UPLOAD_THREADS");
        const int count = v ? std::clamp(std::atoi(v), 1, 8) : Common::D1AppleSilicon ? 4 : 2;
        for (int i = 0; i < count; ++i) {
            workers.emplace_back([this] { Run(); });
        }
    }

    ~UploadPool() {
        {
            std::scoped_lock lock{mutex};
            stopping = true;
        }
        cv.notify_all();
        for (auto& w : workers) {
            w.join();
        }
    }

    void Run() {
        while (true) {
            Job job;
            {
                std::unique_lock lock{mutex};
                cv.wait(lock, [this] { return stopping || !jobs.empty(); });
                if (jobs.empty()) {
                    return;
                }
                job = std::move(jobs.front());
                jobs.pop_front();
            }
            job.run();
            {
                std::scoped_lock lock{mutex};
                // (equal ones are alike; ranges::find does not compile here with MSVC's library)
                const auto same = [&](const Range& read) { return read == job.read; };
                reads.erase(std::ranges::find_if(reads, same));
            }
            pending.fetch_sub(1, std::memory_order_acq_rel);
        }
    }

    std::mutex mutex;
    std::condition_variable cv;
    std::deque<Job> jobs;
    std::vector<Range> reads; ///< of the jobs not finished
    std::atomic<std::uint32_t> pending{0};
    bool stopping = false;
    std::vector<std::thread> workers;
};

inline bool AsyncUpload() {
    static const bool on = [] {
        const char* v = std::getenv("D1_ASYNC_UPLOAD");
        return DeferCopies() && v && v[0] == '1';
    }();
    return on;
}

} // namespace Vulkan::D1Rec
