// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#include "common/d1_trace.h"
#include "common/logging/log.h"

#include <algorithm>
#include <array>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <ctime>
#include <functional>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>
#include <fmt/format.h>

#ifdef _WIN32
#include <windows.h>
#else
#include <pthread.h>
#endif

namespace D1Trace {
namespace detail {
std::uint64_t SteadyNs() {
    return static_cast<std::uint64_t>(std::chrono::duration_cast<std::chrono::nanoseconds>(
                                          std::chrono::steady_clock::now().time_since_epoch())
                                          .count());
}

std::uint64_t ThreadCpuNs() {
#ifdef __APPLE__
    return clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID);
#else
    return 0;
#endif
}
} // namespace detail

namespace {
using detail::NowNs;

struct Event {
    std::uint64_t ns;
    const char* name;
    std::uint64_t arg;
    char phase;
};

struct Buffer {
    std::uint32_t tid{};
    std::string name; ///< not Windows: read when the thread records its first event
    std::atomic_flag lock = ATOMIC_FLAG_INIT;
    std::vector<Event> events;
    std::vector<Event> older; ///< D1_HITCH_TRACE: the second before
};

std::mutex g_buffers_mutex;
std::vector<Buffer*> g_buffers;

Buffer* ThisThread() {
    thread_local Buffer* buf = [] {
        auto* b = new Buffer{}; // kept for the process's life (threads come and go)
#ifdef _WIN32
        b->tid = GetCurrentThreadId();
#else
        static std::atomic<std::uint32_t> next_tid{1};
        b->tid = next_tid++;
        char name[64]{};
        pthread_getname_np(pthread_self(), name, sizeof(name));
        for (char& c : name) {
            if (c == '"' || c == '\\') {
                c = '?';
            }
        }
        b->name = name;
#endif
        b->events.reserve(1 << 16);
        std::scoped_lock lock{g_buffers_mutex};
        g_buffers.push_back(b);
        return b;
    }();
    return buf;
}

std::string ThreadName(std::uint32_t tid) {
    std::string name;
#ifdef _WIN32
    if (HANDLE h = OpenThread(THREAD_QUERY_LIMITED_INFORMATION, FALSE, tid)) {
        PWSTR desc = nullptr;
        if (SUCCEEDED(GetThreadDescription(h, &desc)) && desc) {
            for (const wchar_t* p = desc; *p; ++p) {
                const wchar_t c = *p;
                name.push_back(c < 128 && c != '"' && c != '\\' ? static_cast<char>(c) : '?');
            }
            LocalFree(desc);
        }
        CloseHandle(h);
    }
#endif
    if (name.empty()) {
        name = "tid " + std::to_string(tid);
    }
    return name;
}

void Write(const std::string& path) {
    FILE* out = std::fopen(path.c_str(), "w");
    std::scoped_lock lock{g_buffers_mutex};
    if (out) {
        std::fputs("{\"traceEvents\":[\n", out);
    }
    bool first = true;
    for (Buffer* b : g_buffers) {
        // Taken out first: writing them can last a second, and the thread would wait on the lock.
        std::vector<Event> older, events;
        while (b->lock.test_and_set(std::memory_order_acquire)) {
        }
        older.swap(b->older);
        events.swap(b->events);
        b->lock.clear(std::memory_order_release);
        // (what D1_HITCH_TRACE kept from the second before goes first)
        older.insert(older.end(), events.begin(), events.end());
        if (out && !older.empty()) {
            std::fprintf(out,
                         "%s{\"name\":\"thread_name\",\"ph\":\"M\",\"pid\":1,\"tid\":%u,"
                         "\"args\":{\"name\":\"%s\"}}",
                         first ? "" : ",\n", b->tid,
                         b->name.empty() ? ThreadName(b->tid).c_str() : b->name.c_str());
            first = false;
            for (const Event& e : older) {
                std::fprintf(
                    out, ",\n{\"name\":\"%s\",\"ph\":\"%c\",\"ts\":%.3f,\"pid\":1,\"tid\":%u%s",
                    e.name, e.phase, e.ns / 1000.0, b->tid, e.phase == 'i' ? ",\"s\":\"t\"" : "");
                if (e.arg) {
                    std::fprintf(out, ",\"args\":{\"a\":%llu}",
                                 static_cast<unsigned long long>(e.arg));
                }
                std::fputc('}', out);
            }
        }
    }
    if (out) {
        std::fputs("\n]}\n", out);
        std::fclose(out);
    }
}

void Dump(int index) {
    // D1_FRAME_TRACE=/some/directory writes there, and keeps more of them.
    const char* v = std::getenv("D1_FRAME_TRACE");
    const bool to_directory = v && v[0] == '/';
    Write((to_directory ? std::string{v} + "/" : std::string{}) + "d1_frame_trace_" +
          std::to_string(index % (to_directory ? 60 : 6)) + ".json");
}

std::atomic<bool> g_hitch{false};

void RunHitches(const std::string& directory) {
    detail::g_active.store(true, std::memory_order_relaxed);
    int index = 0;
    while (index < 40) {
        for (int i = 0; i < 20 && !g_hitch.load(std::memory_order_relaxed); ++i) {
            std::this_thread::sleep_for(std::chrono::milliseconds(50));
        }
        if (g_hitch.load(std::memory_order_relaxed)) {
            std::this_thread::sleep_for(std::chrono::milliseconds(100)); // what comes after it
            Write(directory + "/d1_hitch_" + std::to_string(index++) + ".json");
            // Writing it may well make the next frames late.
            std::this_thread::sleep_for(std::chrono::seconds(5));
            g_hitch.store(false, std::memory_order_relaxed);
        }
        std::scoped_lock lock{g_buffers_mutex};
        for (Buffer* b : g_buffers) {
            while (b->lock.test_and_set(std::memory_order_acquire)) {
            }
            b->older.swap(b->events);
            b->events.clear();
            b->lock.clear(std::memory_order_release);
        }
    }
    detail::g_active.store(false, std::memory_order_relaxed);
}

/// D1_LATE_FRAMES: one thread's sums, and what the thread that shows the frames knows of them.
struct ThreadSums {
    struct Seen {
        std::uint64_t ns, count, arg;
    };
    std::string thread;
    std::array<detail::Sum, detail::NumSums> sums;
    std::array<Seen, detail::NumSums> total{};  ///< at the last frame
    std::array<Seen, detail::NumSums> before{}; ///< the last frame's
    std::array<Seen, detail::NumSums> usual{};  ///< of the frames on time since the last line
};

std::mutex g_sums_mutex;
std::vector<std::unique_ptr<ThreadSums>> g_thread_sums;
std::uint64_t g_late_ns = 0;

/// The game's own threads sleep and wait all the time: that says nothing.
bool Uninteresting(const char* name) {
    return std::strcmp(name, "sleep") == 0 || std::strcmp(name, "sema_wait") == 0 ||
           std::strcmp(name, "wait_equeue") == 0;
}

void SumFrame(std::uint64_t took) { // (one thread shows the frames)
    static std::uint64_t on_time = 0, skipped = 0, since_line = 0;
    const bool late = took > g_late_ns && took < 2'000'000'000;
    since_line += took;
    const bool log = late && on_time != 0 && since_line >= 250'000'000;
    skipped += late && !log;
    struct Line {
        std::uint64_t most;
        std::string text;
    };
    std::vector<Line> lines;
    std::scoped_lock lock{g_sums_mutex};
    for (auto& t : g_thread_sums) {
        for (std::size_t i = 0; i < detail::NumSums; ++i) {
            const char* name = t->sums[i].name.load(std::memory_order_acquire);
            if (!name) {
                continue;
            }
            const ThreadSums::Seen now{t->sums[i].ns.load(std::memory_order_relaxed),
                                       t->sums[i].count.load(std::memory_order_relaxed),
                                       t->sums[i].arg.load(std::memory_order_relaxed)};
            auto& total = t->total[i];
            const ThreadSums::Seen d{now.ns - total.ns, now.count - total.count,
                                     now.arg - total.arg};
            total = now;
            auto& before = t->before[i];
            auto& usual = t->usual[i];
            if (log && !Uninteresting(name)) {
                const double n = static_cast<double>(on_time);
                const bool is_event = now.ns == 0;
                const std::uint64_t most = std::max(d.ns, before.ns);
                if (most >= 500'000 || (is_event && std::strcmp(name, "pass_end") == 0)) {
                    std::string text =
                        is_event ? fmt::format(" {}/{}", t->thread, name)
                                 : fmt::format(" {}/{} {:.1f}/{:.1f}/{:.1f} ms", t->thread, name,
                                               usual.ns / n / 1e6, before.ns / 1e6, d.ns / 1e6);
                    text += fmt::format(" x{:.0f}/{}/{}", usual.count / n, before.count, d.count);
                    // Draws, or bytes; for the others the argument is not an amount.
                    if (std::strcmp(name, "pass_end") == 0 ||
                        std::strcmp(name, "image_upload") == 0 ||
                        std::strcmp(name, "file_read") == 0) {
                        text += fmt::format(" of {:.0f}/{}/{}", usual.arg / n, before.arg, d.arg);
                    }
                    lines.push_back({most, std::move(text)});
                }
            }
            before = d;
            if (log) {
                usual = {};
            } else if (!late) {
                usual.ns += d.ns;
                usual.count += d.count;
                usual.arg += d.arg;
            }
        }
    }
    if (!log) {
        on_time += !late;
        return;
    }
    std::ranges::sort(lines, std::greater{}, &Line::most);
    std::string all;
    for (std::size_t i = 0; i < std::min<std::size_t>(lines.size(), 24); ++i) {
        all += lines[i].text + ";";
    }
    LOG_INFO(Lib_VideoOut,
             "D1 late frame: {:.1f} ms after {} on time ({} more not shown); usual/before/this:{}",
             took / 1e6, on_time, skipped, all);
    on_time = skipped = since_line = 0;
}

void Run() {
    int index = 0;
    while (true) {
        std::this_thread::sleep_for(std::chrono::seconds(9));
        detail::g_active.store(true, std::memory_order_relaxed);
        std::this_thread::sleep_for(std::chrono::seconds(1));
        detail::g_active.store(false, std::memory_order_relaxed);
        std::this_thread::sleep_for(std::chrono::milliseconds(50));
        Dump(index++);
    }
}

} // namespace

namespace detail {
void Record(const char* name, std::uint64_t arg, char phase) {
    Buffer* b = ThisThread();
    while (b->lock.test_and_set(std::memory_order_acquire)) {
    }
    b->events.push_back({NowNs(), name, arg, phase});
    b->lock.clear(std::memory_order_release);
}

Sum* NewSums() {
    auto sums = std::make_unique<ThreadSums>();
#ifndef _WIN32
    char name[64]{};
    pthread_getname_np(pthread_self(), name, sizeof(name));
    sums->thread = name;
#endif
    if (sums->thread.empty()) {
        sums->thread = "thread";
    }
    std::scoped_lock lock{g_sums_mutex};
    return g_thread_sums.emplace_back(std::move(sums))->sums.data();
}
} // namespace detail

void Start() {
    static const bool started = [] {
        if (const char* ms = std::getenv("D1_LATE_FRAMES"); ms && std::atof(ms) > 0) {
            g_late_ns = static_cast<std::uint64_t>(std::atof(ms) * 1e6);
            detail::g_sums.store(true, std::memory_order_release);
        }
        if (const char* dir = std::getenv("D1_HITCH_TRACE"); dir && dir[0] != '\0') {
            std::thread(RunHitches, std::string{dir}).detach();
            return true;
        }
        const char* v = std::getenv("D1_FRAME_TRACE");
        if (!v || (v[0] != '1' && v[0] != '/')) {
            return false;
        }
        std::thread(Run).detach();
        return true;
    }();
    (void)started;
}

void NoteFrame() {
    if (detail::g_sums.load(std::memory_order_acquire)) {
        static std::uint64_t shown = 0;
        const std::uint64_t t = NowNs();
        if (shown != 0) {
            SumFrame(t - shown);
        }
        shown = t;
    }
    if (!Active()) {
        return;
    }
    static const std::uint64_t limit = [] {
        const char* v = std::getenv("D1_HITCH_TRACE_MS");
        return static_cast<std::uint64_t>(v ? std::atof(v) * 1e6 : 45e6);
    }();
    static std::uint64_t last = 0; // (one thread shows the frames)
    const std::uint64_t now = NowNs();
    if (last != 0 && now - last > limit && now - last < 2'000'000'000) {
        Mark("late_frame", (now - last) / 1000);
        g_hitch.store(true, std::memory_order_relaxed);
    }
    last = now;
}

} // namespace D1Trace
