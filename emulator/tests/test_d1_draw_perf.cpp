// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

// Checks the D1 draw-path filters and stats (src/video_core/renderer_vulkan/d1_draw_perf.h), and
// with --bench times them against the work they replace. Builds alone, like the other test_d1_*:
//   clang-cl /std:c++latest /O2 /EHsc /I src /I externals/xxhash /I externals/robin-map/include
//            tests/test_d1_draw_perf.cpp && test_d1_draw_perf --bench
// The filters and stats summary are header-only; MaybeLog and Stats() live in the emulator.

#include <cassert>
#include <chrono>
#include <cstdio>
#include <cstring>
#include <deque>
#include <string_view>
#include <vector>
#include "video_core/amdgpu/d1_pending_writes.h"
#include "video_core/renderer_vulkan/d1_draw_perf.h"
#include "video_core/renderer_vulkan/d1_recorder.h"

#define XXH_INLINE_ALL
#include <tsl/robin_map.h>
#include <xxhash.h>

// The recorder's trace points; d1_trace.cpp needs the rest of the emulator.
void D1Trace::detail::Record(const char*, std::uint64_t, char) {}
D1Trace::detail::Sum* D1Trace::detail::NewSums() {
    return new Sum[NumSums];
}
std::uint64_t D1Trace::detail::SteadyNs() {
    return 0;
}

using namespace Vulkan::D1DrawPerf;

static void TestLastValue() {
    LastValue<std::uint64_t> pipeline;
    assert(pipeline.Changed(7));  // first bind on a command buffer is recorded
    assert(!pipeline.Changed(7)); // the same pipeline again is not
    assert(pipeline.Changed(8));
    assert(pipeline.Changed(7));
    pipeline.Invalidate(); // a new command buffer, or a foreign pipeline bind
    assert(pipeline.Changed(7));
    assert(!pipeline.Changed(7));

    LastValue<IndexBufferBind> index;
    assert(index.Changed({1, 0, 0}));
    assert(!index.Changed({1, 0, 0}));
    assert(index.Changed({1, 64, 0})); // offset
    assert(index.Changed({1, 64, 1})); // type
    assert(index.Changed({2, 64, 1})); // buffer
}

static void TestLastList() {
    LastList<VertexBufferBind, 4> vb;
    const std::vector<VertexBufferBind> a = {{1, 0, 64, 16}, {2, 32, 64, 8}};
    const std::vector<VertexBufferBind> b = {{1, 0, 64, 16}, {2, 32, 64, 12}};
    const std::vector<VertexBufferBind> shorter = {{1, 0, 64, 16}};
    assert(vb.Changed(a));
    assert(!vb.Changed(a));
    assert(vb.Changed(b)); // stride of the second binding
    assert(vb.Changed(shorter));
    assert(!vb.Changed(shorter));
    assert(vb.Changed(std::span<const VertexBufferBind>{}));
    assert(!vb.Changed(std::span<const VertexBufferBind>{})); // no bindings twice
    vb.Invalidate();
    assert(vb.Changed(std::span<const VertexBufferBind>{}));

    // Longer than remembered: always recorded, and the next list is recorded too.
    const std::vector<VertexBufferBind> five(5, VertexBufferBind{3, 0, 4, 4});
    assert(vb.Changed(five));
    assert(vb.Changed(five));
    assert(vb.Changed(a));
    assert(!vb.Changed(a));
}

static void TestSummary() {
    Window w;
    w.AddCall(Kind::Draw, {1000, 2000, 1000}, 4000);
    w.AddCall(Kind::Draw, {1000, 2000, 1000}, 4000);
    w.AddCall(Kind::DrawIndirect, {0, 0, 0}, 1000);
    w.AddCall(Kind::Dispatch, {500, 500, 0}, 3000);
    w.Add(Counter::PipelineBinds, 1);
    w.Add(Counter::PipelineBindsSkipped, 3);
    w.Add(Counter::VertexInputs, 2);
    w.Add(Counter::VertexInputsSkipped, 2);
    w.Add(Counter::PipelineLookups, 4);
    w.Add(Counter::PipelineMemoHits, 1);
    const Summary s = Summarize(w, 0.5);
    assert(s.draws == 3 && s.indirect == 1 && s.dispatches == 1);
    assert(s.us_per_call == 12.0 / 4);
    assert(s.us_phase[0] == 2.5 / 4 && s.us_phase[1] == 4.5 / 4 && s.us_phase[2] == 2.0 / 4);
    assert(s.us_max == 4.0);
    assert(s.busy == 12000.0 / 0.5e9);
    assert(s.skipped_pipeline == 0.75);
    assert(s.skipped_vertex_input == 0.5);
    assert(s.skipped_vertex_buffers == 0.0); // nothing bound: no share, not a division by zero
    assert(s.memo_hits == 0.25);
    assert(Summarize(Window{}, 0.0).busy == 0.0);
}

static void TestWaitSpin() {
    WaitSpin spin;
    for (std::uint32_t i = 0; i < WaitSpin::YieldAfter; ++i) {
        assert(!spin.Spin(true)); // short waits keep spinning
    }
    assert(spin.Spin(true));   // then yield on each further spin
    assert(!spin.Spin(false)); // never with the knob off
    assert(spin.Spins() == WaitSpin::YieldAfter + 2);
}

// The draw path's own work, for scale: what a filter costs per draw against what it saves (a
// command the driver no longer records), and the one-entry pipeline memo against a 384-byte key
// hash. Numbers are this machine's; the native test measures the real thing (D1_DRAW_STATS).
template <typename F>
static double NsPerCall(F&& f, int n) {
    const auto t0 = std::chrono::steady_clock::now();
    for (int i = 0; i < n; ++i) {
        f(i);
    }
    const auto t1 = std::chrono::steady_clock::now();
    return std::chrono::duration<double, std::nano>(t1 - t0).count() / n;
}

static void Bench() {
    constexpr int N = 10'000'000;
    volatile std::uint64_t sink = 0;

    LastValue<std::uint64_t> pipeline;
    const double pipe_ns = NsPerCall(
        [&](int i) { sink = sink + pipeline.Changed(static_cast<std::uint64_t>(i >> 3)); }, N);

    LastList<VertexBufferBind, 32> vb;
    std::vector<VertexBufferBind> binds = {{1, 0, 4096, 16}, {2, 0, 4096, 8}, {3, 0, 4096, 4}};
    const double vb_ns = NsPerCall(
        [&](int i) {
            binds[0].offset = static_cast<std::uint64_t>(i >> 2);
            sink = sink + vb.Changed(binds);
        },
        N);

    // A graphics pipeline key's size. The upstream lookup hashes it whole with XXH3 and probes a
    // robin map; the memo compares it with the last key first. Draws come in runs of eight with
    // the same pipeline here; D1_DRAW_STATS reports the game's real hit rate.
    struct Key {
        unsigned char bytes[384];
        bool operator==(const Key& o) const {
            return std::memcmp(bytes, o.bytes, sizeof(bytes)) == 0;
        }
    };
    struct KeyHash {
        std::size_t operator()(const Key& k) const {
            return XXH3_64bits(&k, sizeof(k));
        }
    };
    std::vector<Key> keys(64);
    tsl::robin_map<Key, int, KeyHash> map;
    for (std::size_t k = 0; k < keys.size(); ++k) {
        std::memset(keys[k].bytes, 0, sizeof(Key));
        std::memcpy(keys[k].bytes, &k, sizeof(k));
        map[keys[k]] = static_cast<int>(k);
    }
    const double map_ns =
        NsPerCall([&](int i) { sink = sink + map.find(keys[(i >> 3) & 63])->second; }, N);
    const Key* last = nullptr;
    int last_value = 0;
    const double memo_ns = NsPerCall(
        [&](int i) {
            const Key& key = keys[(i >> 3) & 63];
            if (!last || !(key == *last)) {
                last_value = map.find(key)->second;
                last = &key;
            }
            sink = sink + last_value;
        },
        N);

    Window w;
    const double count_ns = NsPerCall([&](int) { w.Add(Counter::PipelineBindsSkipped); }, N);
    std::printf("LastValue<pipeline>::Changed  %6.2f ns\n", pipe_ns);
    std::printf("LastList<3 vertex buffers>    %6.2f ns\n", vb_ns);
    std::printf("pipeline lookup, XXH3 + map   %6.2f ns\n", map_ns);
    std::printf("same, behind the memo         %6.2f ns\n", memo_ns);
    std::printf("stats counter                 %6.2f ns\n", count_ns);
}

static void TestGenerationMemo() {
    struct Desc {
        std::uint32_t a;
        std::uint32_t b; // no padding: the key copies every byte
    };
    const Desc d1{1, 2};
    const auto k1 = MakeKey<4>(7, d1);
    assert(k1 == MakeKey<4>(7, d1));
    assert(!(k1 == MakeKey<4>(8, d1)));         // the extra bits are part of the key
    assert(!(k1 == MakeKey<4>(7, Desc{1, 3}))); // and every byte of the values

    GenerationMemo<MemoKey<4>, int, 8> memo;
    assert(!memo.Find(k1, 1));
    memo.Store(k1, 1, 42);
    assert(memo.Find(k1, 1) && *memo.Find(k1, 1) == 42);
    assert(!memo.Find(k1, 2)); // a new texture cache generation forgets everything
    assert(!memo.Find(MakeKey<4>(9, d1), 1));
    memo.Store(k1, 2, 43);
    assert(*memo.Find(k1, 2) == 43);
    assert(!memo.Find(k1, 1));
    // the caller's own rule: it sees the value and the generation it was stored in
    assert(*memo.FindIf(k1, [](int v, std::uint64_t gen) { return v == 43 && gen == 2; }) == 43);
    assert(!memo.FindIf(k1, [](int, std::uint64_t) { return false; }));
    assert(!memo.FindIf(MakeKey<4>(9, d1), [](int, std::uint64_t) { return true; }));
}

// D1_GPU_THREADS: commands of varying sizes run once each, in order, across many wraps of a
// small ring, on a real consumer thread; Sync returns only when all have run.
// Draws held back (D1_DRAW_HOLD) reach the second ring as soon as the first one is empty, and a
// ring whose thread sleeps can be stopped.
static void TestHeldDraws() {
    using Vulkan::D1Rec::Recorder;
    static std::atomic<int> ran{0};
    struct Count {
        void operator()() {
            ++ran;
        }
    };
    struct Draw {
        Recorder* to;
        void operator()() {
            const Recorder::Batch batch{to, true};
            to->Emit<Count>();
            to->Publish();
        }
    };
    Recorder second{4096};
    second.Start([] {});
    Recorder first{4096};
    first.OnDrained([&] { second.PublishHeld(); });
    first.Start([] {});
    for (int i = 1; i <= 100; ++i) {
        first.Emit<Draw>(&second);
        first.Publish();
        while (ran != i) {
            std::this_thread::yield();
        }
    }
    std::this_thread::sleep_for(std::chrono::milliseconds(20)); // both asleep now
}

static void TestRecorder() {
    using Vulkan::D1Rec::Recorder;
    struct Log {
        std::vector<std::uint32_t> seen;
        std::uint64_t sum = 0;
    };
    for (const bool threaded : {false, true}) {
        Recorder rec{4096};
        Log log;
        if (threaded) {
            rec.Start([] {});
        } else {
            rec.StartInline();
        }
        std::uint32_t next = 0;
        for (std::uint32_t round = 0; round < 2000; ++round) {
            const std::size_t extra = (round * 37) % 200; // payloads of 0..199 extra bytes
            struct Cmd {
                Log* log;
                std::uint32_t id;
                std::uint32_t extra;
                void operator()() {
                    log->seen.push_back(id);
                }
            };
            void* p = rec.Alloc(sizeof(Cmd) + extra, [](void* raw) {
                auto* c = static_cast<Cmd*>(raw);
                const auto* bytes = static_cast<const std::uint8_t*>(raw) + sizeof(Cmd);
                for (std::uint32_t i = 0; i < c->extra; ++i) {
                    assert(bytes[i] == static_cast<std::uint8_t>(c->id + i));
                }
                (*c)();
            });
            new (p) Cmd{&log, next, static_cast<std::uint32_t>(extra)};
            auto* bytes = static_cast<std::uint8_t*>(p) + sizeof(Cmd);
            for (std::uint32_t i = 0; i < extra; ++i) {
                bytes[i] = static_cast<std::uint8_t>(next + i);
            }
            ++next;
            rec.Publish();
            if (round % 97 == 0) {
                rec.Sync();
                assert(log.seen.size() == next); // everything queued so far has run
            }
        }
        rec.Sync();
        assert(rec.Idle());
        assert(log.seen.size() == next);
        for (std::uint32_t i = 0; i < next; ++i) {
            assert(log.seen[i] == i);
        }
        rec.Stop();
    }
}

// D1_SYNC_SLEEP: a producer that waits for slow commands sleeps, and is always woken: the commands
// take from nothing to well past the spin, so that Sync() starts to sleep at every point of a run.
static void TestSyncSleep() {
    using Vulkan::D1Rec::Recorder;
    Recorder rec{4096};
    rec.Start([] {});
    std::atomic<std::uint32_t> ran{0};
    struct Cmd {
        std::atomic<std::uint32_t>* ran;
        std::uint32_t pauses;
        void operator()() {
            for (std::uint32_t i = 0; i < pauses; ++i) {
                Vulkan::D1Rec::CpuRelax();
            }
            ran->fetch_add(1, std::memory_order_relaxed);
        }
    };
    std::uint32_t sent = 0;
    for (std::uint32_t round = 0; round < 20000; ++round) {
        for (std::uint32_t i = 0; i < 1 + round % 3; ++i) {
            rec.Emit<Cmd>(&ran, (round * 131) % 9000);
            rec.Publish();
            ++sent;
        }
        rec.Sync();
        assert(ran.load(std::memory_order_relaxed) == sent);
    }
    rec.Stop();
}

// D1_SHADOW_AHEAD: what the decoder reads (memory as it is, with the writes under way laid over it)
// is what memory holds once every write sent so far has run, wherever the other thread has got to.
static void TestPendingWrites() {
    constexpr std::uint32_t Words = 1 << 20;
    constexpr std::uint64_t Base = 0x700000000;
    struct Write {
        std::uint64_t word;
        std::vector<std::uint32_t> data;
        std::uint64_t end;
    };
    std::vector<std::uint32_t> now(Words), later(Words);
    std::deque<Write> queue;
    AmdGpu::D1PendingWrites writes;
    std::uint64_t head = 0, consumed = 0, state = 1, next = 0, told = 0, unsure = 0;
    const auto random = [&](std::uint64_t n) {
        state = state * 6364136223846793005u + 1442695040888963407u;
        return (state >> 33) % n;
    };
    const auto run = [&](std::uint64_t n) {
        for (; n != 0 && !queue.empty(); --n) {
            const Write& w = queue.front();
            std::copy(w.data.begin(), w.data.end(), now.begin() + w.word);
            consumed = w.end;
            queue.pop_front();
        }
    };
    for (std::uint32_t round = 0; round < 300000; ++round) {
        // tables written one after another, as the constant engine does, and some anywhere
        const std::uint64_t count = 1 + random(40);
        const bool far = random(8) == 0;
        const std::uint64_t at = far ? random(Words - 64) : next;
        next = far ? next : (next + count) % (Words - 64);
        Write w{at, std::vector<std::uint32_t>(count), head += 16 * (1 + random(9))};
        for (auto& v : w.data) {
            v = static_cast<std::uint32_t>(random(1u << 30));
        }
        std::copy(w.data.begin(), w.data.end(), later.begin() + at);
        if (random(5000) != 0) {
            writes.Write(Base + at * 4, w.data.data(), count * 4, w.end, consumed);
        } else {
            writes.WriteUnknown(Base + at * 4, count * 4, w.end, consumed);
        }
        queue.push_back(std::move(w));
        run(queue.size() > 1000 ? 200 : random(3));
        std::uint32_t got[48];
        const std::uint64_t n = 1 + random(48);
        const std::uint64_t from =
            random(2) ? at - std::min<std::uint64_t>(at, random(20)) : random(Words - 64);
        const std::uint64_t seen = consumed; // then the other thread goes on, then the read
        run(random(4));
        std::copy_n(now.begin() + from, n, got);
        if (writes.Patch(Base + from * 4, got, n, seen)) {
            ++told;
            assert(std::equal(got, got + n, later.begin() + from));
        } else {
            ++unsure;
        }
    }
    std::printf("pending writes: %llu reads right, %llu left to the other thread\n",
                static_cast<unsigned long long>(told), static_cast<unsigned long long>(unsure));
    assert(told > unsure);
}

int main(int argc, char** argv) {
    TestPendingWrites();
    TestRecorder();
    TestHeldDraws();
    TestSyncSleep();
    TestGenerationMemo();
    TestLastValue();
    TestLastList();
    TestSummary();
    TestWaitSpin();
    if (argc > 1 && std::string_view{argv[1]} == "--bench") {
        Bench();
    }
    std::puts("test_d1_draw_perf: ok");
    return 0;
}
