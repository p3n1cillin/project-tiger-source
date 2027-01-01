// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once

#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <mutex>
#include <string>
#include <string_view>
#include <unordered_map>
#include <utility>
#include <vector>
#include <fmt/format.h>
#include "common/d1_trace.h"
#include "common/logging/log.h"
#include "common/types.h"

/// D1_LOT3_STATS=1: counters only, one log line per question every 5 s. Who wakes the async_job
/// threads and for what; what the cleaning of the images costs in uploads; why some images are
/// uploaded many times a frame; which registers keep a draw from repeating the one before.
namespace Common::D1Lot3 {

inline const bool g_enabled = [] {
    const char* v = std::getenv("D1_LOT3_STATS");
    return v && v[0] == '1';
}();

constexpr u64 PeriodNs = 5'000'000'000;

inline u64 Now() {
    return D1Trace::detail::NowNs();
}

inline u64 Mix(u64 v) {
    v = (v ^ (v >> 30)) * 0xbf58476d1ce4e5b9ULL;
    v = (v ^ (v >> 27)) * 0x94d049bb133111ebULL;
    return v ^ (v >> 31);
}

/// The `n` largest of `items` by `count(item)`, largest first; those with none are left out.
template <typename T, typename Count>
std::vector<T> Top(std::vector<T> items, size_t n, Count&& count) {
    std::erase_if(items, [&](const T& item) { return count(item) == 0; });
    n = std::min(n, items.size());
    std::partial_sort(items.begin(), items.begin() + n, items.end(),
                      [&](const T& a, const T& b) { return count(a) > count(b); });
    items.resize(n);
    return items;
}

/// A table of at most N entries that never allocates again: a full set of 8 drops its oldest.
template <typename V, size_t N>
class BoundedMap {
    static constexpr size_t Ways = 8;
    static_assert(N % Ways == 0);
    struct Slot {
        u64 key{};
        u64 stamp{};
        V value{};
    };

public:
    /// The entry of `key`, made if need be (`second`: it was there already).
    std::pair<V*, bool> Get(u64 key, u64 now) {
        key = key ? key : 1; // (0: a free slot)
        Slot* set = &slots[Mix(key) % (N / Ways) * Ways];
        Slot* use = set;
        for (size_t i = 0; i < Ways; ++i) {
            if (set[i].key == key) {
                set[i].stamp = now;
                return {&set[i].value, true};
            }
            if (use->key != 0 && (set[i].key == 0 || set[i].stamp < use->stamp)) {
                use = &set[i];
            }
        }
        forgotten += use->key != 0;
        *use = {key, now, V{}};
        return {&use->value, false};
    }

    u64 forgotten = 0;

private:
    std::vector<Slot> slots = std::vector<Slot>(N);
};

// ---- A. Semaphores ----

/// Counters of one thread: it adds, the thread that logs takes them away.
struct SemaThread {
    using Counter = std::atomic<u64>;
    struct Caller {
        std::atomic<u64> site{0}, outer{0};
        Counter calls{0}, woke{0};
    };

    std::string name; ///< written under SemaStats::mutex
    std::atomic<bool> watched{false};
    Counter waits{0}, taken{0}, sleeps{0}, wakes{0}, awake_ns{0}, again{0}, again_idle{0};
    Counter polls{0}, poll_misses{0};
    Counter signals{0}, signal_sum{0}, others{0}, callers_lost{0};
    std::array<Counter, 3> by_count{}; ///< signals of 1, 2-4, more
    std::array<Counter, 3> by_woken{}; ///< signals that woke 0, 1, more
    std::array<Caller, 32> callers{};
    // this thread's only
    u64 woke_at = 0;
    bool signalled = false;
    u32 uses = 0;

    static void Add(Counter& c, u64 n = 1) {
        c.fetch_add(n, std::memory_order_relaxed);
    }

    /// About to sleep, in a wait that began at `entered`.
    void NoteSleep(u64 entered) {
        Add(sleeps);
        if (woke_at != 0 && entered >= woke_at) {
            const u64 awake = entered - woke_at;
            Add(awake_ns, awake);
            if (awake < 2000) {
                Add(again);
                Add(again_idle, !signalled);
            }
        }
        woke_at = 0;
    }

    void NoteWake(u64 now) {
        Add(wakes);
        woke_at = now;
        signalled = false;
    }

    /// `to_watched`: the semaphore is one the watched threads wait on.
    void NoteSignal(bool to_watched, u64 count, u32 woken, u64 site, u64 outer) {
        signalled = true;
        if (!to_watched) {
            Add(others);
            return;
        }
        site = site ? site : 1; // (0: a free place)
        Add(signals);
        Add(signal_sum, count);
        Add(by_count[count <= 1 ? 0 : count <= 4 ? 1 : 2]);
        Add(by_woken[std::min(woken, 2u)]);
        for (auto& c : callers) {
            if (c.site.load(std::memory_order_relaxed) == 0) {
                c.outer.store(outer, std::memory_order_relaxed);
                c.site.store(site, std::memory_order_release);
            } else if (c.site.load(std::memory_order_relaxed) != site ||
                       c.outer.load(std::memory_order_relaxed) != outer) {
                continue;
            }
            Add(c.calls);
            Add(c.woke, woken);
            return;
        }
        Add(callers_lost);
    }
};

struct SemaStats {
    std::mutex mutex; ///< the list and the names; not taken per wait or signal
    std::vector<std::unique_ptr<SemaThread>> threads;
    std::atomic<u64> last{Now()};

    /// The calling thread's counters. Its name is looked at again now and then (it may change).
    SemaThread& Self(std::string_view name) {
        static thread_local SemaThread* self = nullptr;
        if (self && ++self->uses % 1024 != 0) {
            return *self;
        }
        std::scoped_lock lk{mutex};
        if (!self) {
            self = threads.emplace_back(std::make_unique<SemaThread>()).get();
        }
        self->name = name;
        self->watched = name.starts_with("async_job");
        return *self;
    }

    void LogIfDue(u64 now) {
        u64 since = last.load(std::memory_order_relaxed);
        if (now < since + PeriodNs || !last.compare_exchange_strong(since, now)) {
            return;
        }
        LOG_INFO(Lib_VideoOut, "{}", Take((now - since) / 1e9));
    }

    std::string Take(double seconds) {
        struct Site {
            u64 site, outer, calls, woke;
            std::string name;
        };
        std::vector<Site> sites;
        const auto take = [](SemaThread::Counter& c) {
            return c.exchange(0, std::memory_order_relaxed);
        };
        u64 waits = 0, taken = 0, sleeps = 0, wakes = 0, awake = 0, again = 0, idle = 0, polls = 0,
            misses = 0, signals = 0, sum = 0, others = 0, lost = 0;
        std::array<u64, 3> by_count{}, by_woken{};
        std::scoped_lock lk{mutex};
        for (auto& t : threads) {
            waits += take(t->waits);
            taken += take(t->taken);
            sleeps += take(t->sleeps);
            wakes += take(t->wakes);
            awake += take(t->awake_ns);
            again += take(t->again);
            idle += take(t->again_idle);
            polls += take(t->polls);
            misses += take(t->poll_misses);
            signals += take(t->signals);
            sum += take(t->signal_sum);
            others += take(t->others);
            lost += take(t->callers_lost);
            for (size_t i = 0; i < 3; ++i) {
                by_count[i] += take(t->by_count[i]);
                by_woken[i] += take(t->by_woken[i]);
            }
            for (auto& c : t->callers) {
                const u64 site = c.site.load(std::memory_order_acquire);
                if (site == 0) {
                    break;
                }
                sites.push_back({site, c.outer.load(std::memory_order_relaxed), take(c.calls),
                                 take(c.woke), t->name});
            }
        }
        std::string line = fmt::format(
            "D1 lot3 sema {:.1f} s: async_job waits {} (no sleep {}), sleeps {}, wakes {}, awake "
            "{:.2f} us each, asleep again < 2 us {} (signalled nothing {}), polls {} (empty {}); "
            "signals to them {} (count 1: {}, 2-4: {}, more: {}, sum {}), woke 0: {}, 1: {}, "
            "more: {}; signals elsewhere {}; callers not kept {}; from",
            seconds, waits, taken, sleeps, wakes, sleeps ? awake / 1e3 / sleeps : 0.0, again, idle,
            polls, misses, signals, by_count[0], by_count[1], by_count[2], sum, by_woken[0],
            by_woken[1], by_woken[2], others, lost);
        for (const auto& s : Top(std::move(sites), 8, [](const Site& s) { return s.calls; })) {
            line += fmt::format(" | {} {:#x}<{:#x} [{}] woke {}", s.calls, s.site, s.outer, s.name,
                                s.woke);
        }
        return line;
    }
};

inline SemaStats& Sema() {
    static auto* stats = new SemaStats; // (never destroyed: threads may outlive main)
    return *stats;
}

// ---- B and C. Images ----

struct ImageKey {
    u64 address{};
    u32 width{}, height{}, depth{}, layers{}, levels{}, format{}, bytes{};
    bool operator==(const ImageKey&) const = default;

    u64 Hash() const {
        u64 h = Mix(address);
        for (const u32 v : {width, height, depth, layers, levels, format, bytes}) {
            h = Mix(h + v + 0x9e3779b97f4a7c15ULL);
        }
        return h;
    }
};

/// Where an image that had to be made came from.
enum class Origin : u8 {
    None,
    New,       ///< its address, size and format were never seen
    Other,     ///< seen, and freed by something else than the cleaning
    Cleaned1,  ///< freed by the cleaning less than 1 s ago
    Cleaned5,  ///< 5 s
    Cleaned30, ///< 30 s
    Cleaned120,
    CleanedLong,
    Count,
};

inline Origin CleanedOrigin(u64 age_ns) {
    constexpr u64 Second = 1'000'000'000;
    return age_ns < Second         ? Origin::Cleaned1
           : age_ns < 5 * Second   ? Origin::Cleaned5
           : age_ns < 30 * Second  ? Origin::Cleaned30
           : age_ns < 120 * Second ? Origin::Cleaned120
                                   : Origin::CleanedLong;
}

/// What an image is first used for after an upload.
enum class Use : u8 {
    Sampled,
    Storage,
    Target,
    TargetCovered, ///< the draw seems to write every pixel, without blending
    TargetClear,   ///< its fast clear is pending
    Depth,
    DepthClear,
    Count,
};

struct ImageStats {
    struct Seen {
        u64 cleaned_at{};
        u64 content{}; ///< a sample of its guest memory; 0: not known
        u32 freed_line{};
    };
    struct AtAddress {
        ImageKey last{}, previous{};
    };
    struct Sum {
        u64 count, bytes, same, same_bytes, unknown;
    };
    /// One image's uploads in this period.
    struct Repeated {
        ImageKey key{}, previous{};
        u64 count{};
        u32 freed_line{};
        std::array<u64, 6> why{}; ///< never seen, cleaned, dropped, CPU wrote, maybe CPU, GPU wrote
        std::array<u64, size_t(Use::Count)> uses{};
    };
    static constexpr u64 Often = 50;

    std::mutex mutex; ///< (a few thousand calls a second; guest threads free images too)
    BoundedMap<Seen, 65536> seen;
    BoundedMap<AtAddress, 16384> addresses;
    std::unordered_map<u64, Repeated> repeated;
    std::array<u64, size_t(Origin::Count)> made{};
    std::array<Sum, size_t(Origin::Count)> first{}; ///< first uploads, by origin
    Sum changed_cpu{}, changed_gpu{};               ///< later ones
    u64 cleaned = 0, cleaned_bytes = 0;
    u64 last = Now();

    Origin NoteMade(const ImageKey& key, u64 now) {
        std::scoped_lock lk{mutex};
        const auto [entry, found] = seen.Get(key.Hash(), now);
        const Origin origin = !found                   ? Origin::New
                              : entry->cleaned_at == 0 ? Origin::Other
                                                       : CleanedOrigin(now - entry->cleaned_at);
        entry->cleaned_at = 0;
        ++made[size_t(origin)];
        AtAddress& at = *addresses.Get(key.address, now).first;
        if (at.last != key) {
            at.previous = std::exchange(at.last, key);
        }
        return origin;
    }

    /// Before NoteFreed. `content` 0: as at its last upload, as far as is known.
    void NoteCleaned(const ImageKey& key, u64 content, u64 bytes, u64 now) {
        std::scoped_lock lk{mutex};
        Seen& entry = *seen.Get(key.Hash(), now).first;
        entry.cleaned_at = now;
        entry.content = content ? content : entry.content;
        ++cleaned;
        cleaned_bytes += bytes;
    }

    void NoteFreed(const ImageKey& key, u32 line, u64 now) {
        std::scoped_lock lk{mutex};
        seen.Get(key.Hash(), now).first->freed_line = line;
    }

    /// `origin`: None if this image was uploaded before. `dirty`: 1 maybe CPU, 2 CPU, 4 GPU.
    void NoteUpload(const ImageKey& key, Origin origin, u32 dirty, u64 content, u64 now) {
        std::scoped_lock lk{mutex};
        const u64 hash = key.Hash();
        Seen& entry = *seen.Get(hash, now).first;
        Sum& sum = origin != Origin::None ? first[size_t(origin)]
                   : (dirty & 4) != 0     ? changed_gpu
                                          : changed_cpu;
        const bool unknown = content == 0 || entry.content == 0;
        const bool same = !unknown && content == entry.content;
        ++sum.count;
        sum.bytes += key.bytes;
        sum.same += same;
        sum.same_bytes += same ? key.bytes : 0;
        sum.unknown += unknown;
        entry.content = content;

        Repeated& r = repeated[hash];
        r.key = key;
        const AtAddress& at = *addresses.Get(key.address, now).first;
        r.previous = at.last == key ? at.previous : at.last;
        r.freed_line = entry.freed_line;
        ++r.count;
        ++r.why[origin == Origin::New     ? 0
                : origin == Origin::Other ? 2
                : origin != Origin::None  ? 1
                : (dirty & 2) != 0        ? 3
                : (dirty & 4) != 0        ? 5
                                          : 4];
    }

    void NoteUse(const ImageKey& key, Use use) {
        std::scoped_lock lk{mutex};
        if (const auto it = repeated.find(key.Hash()); it != repeated.end()) {
            ++it->second.uses[size_t(use)];
        }
    }

    using FormatName = std::string (*)(u32);

    /// Once a frame.
    void LogIfDue(u64 now, u64 used, u64 critical, FormatName format_name) {
        std::string images, again;
        {
            std::scoped_lock lk{mutex};
            if (now < last + PeriodNs) {
                return;
            }
            const double seconds = (now - last) / 1e9;
            images = TakeImages(seconds, used, critical);
            again = TakeRepeated(seconds, format_name);
            last = now;
        }
        LOG_INFO(Lib_VideoOut, "{}", images);
        LOG_INFO(Lib_VideoOut, "{}", again);
    }

    std::string TakeImages(double seconds, u64 used, u64 critical) {
        const auto mb = [](u64 bytes) { return bytes / 1e6; };
        const auto text = [&](const Sum& s) {
            return fmt::format("{} {:.1f} MB (same content {} {:.1f} MB, unknown {})", s.count,
                               mb(s.bytes), s.same, mb(s.same_bytes), s.unknown);
        };
        Sum back{};
        for (size_t i = size_t(Origin::Cleaned1); i < first.size(); ++i) {
            back.count += first[i].count;
            back.bytes += first[i].bytes;
            back.same += first[i].same;
            back.same_bytes += first[i].same_bytes;
            back.unknown += first[i].unknown;
        }
        const auto n = [&](Origin o) { return made[size_t(o)]; };
        const auto m = [&](Origin o) { return mb(first[size_t(o)].bytes); };
        std::string line = fmt::format(
            "D1 lot3 images {:.1f} s: memory {:.0f} of {:.0f} MB; cleaned {} {:.1f} MB; made again "
            "after cleaning <1 s {} ({:.1f} MB), <5 s {} ({:.1f}), <30 s {} ({:.1f}), <120 s {} "
            "({:.1f}), later {} ({:.1f}); made new {}, dropped otherwise {}; uploads: cleaned "
            "before {} | never seen {} | dropped otherwise {} | CPU wrote {} | GPU wrote {}; "
            "table forgot {}",
            seconds, mb(used), mb(critical), cleaned, mb(cleaned_bytes), n(Origin::Cleaned1),
            m(Origin::Cleaned1), n(Origin::Cleaned5), m(Origin::Cleaned5), n(Origin::Cleaned30),
            m(Origin::Cleaned30), n(Origin::Cleaned120), m(Origin::Cleaned120),
            n(Origin::CleanedLong), m(Origin::CleanedLong), n(Origin::New), n(Origin::Other),
            text(back), text(first[size_t(Origin::New)]), text(first[size_t(Origin::Other)]),
            text(changed_cpu), text(changed_gpu), std::exchange(seen.forgotten, 0));
        made = {};
        first = {};
        changed_cpu = changed_gpu = {};
        cleaned = cleaned_bytes = 0;
        return line;
    }

    std::string TakeRepeated(double seconds, FormatName format_name) {
        std::vector<const Repeated*> often;
        for (const auto& [hash, r] : repeated) {
            if (r.count > Often) {
                often.push_back(&r);
            }
        }
        const auto text = [&](const ImageKey& k) {
            return k.address == 0
                       ? std::string{"none"}
                       : fmt::format("{}x{}x{} L{} M{} {} {} KB", k.width, k.height, k.depth,
                                     k.layers, k.levels, format_name(k.format), k.bytes / 1024);
        };
        std::string line = fmt::format(
            "D1 lot3 repeated uploads {:.1f} s: {} images over {}:", seconds, often.size(), Often);
        for (const auto* r : Top(std::move(often), 4, [](const auto* r) { return r->count; })) {
            u64 used = 0;
            for (const u64 u : r->uses) {
                used += u;
            }
            const auto& w = r->why;
            const auto& u = r->uses;
            line += fmt::format(
                " | {}x {:#x} {}; why: never seen {} cleaned {} dropped {} (line {}) CPU {} maybe "
                "{} GPU {}; before it: {}; first use: sampled {} storage {} target {} covered {} "
                "cleared {} depth {} cleared {} none {}",
                r->count, r->key.address, text(r->key), w[0], w[1], w[2], r->freed_line, w[3], w[4],
                w[5], text(r->previous), u[0], u[1], u[2], u[3], u[4], u[5], u[6],
                r->count > used ? r->count - used : 0);
        }
        repeated.clear();
        return line;
    }
};

inline ImageStats& Images() {
    static auto* stats = new ImageStats;
    return *stats;
}

// ---- D. Draw repeats ----

/// The registers outside a draw's own set, on the thread that applies them (one thread).
template <u32 NumRegs>
struct DrawStates {
    struct Reg {
        u32 first, alone;
    };
    std::vector<Reg> regs = std::vector<Reg>(NumRegs);
    std::array<u64, 5> recent{}; ///< the states seen last, the current one first
    std::array<u64, 5> back{};   ///< states that were at that place in `recent`
    u64 state = 1;               ///< sum of a hash of each register and its value
    u64 batches = 0, changed = 0, alone = 0;
    u64 last = Now();
    u32 first_reg = 0, distinct = 0; ///< of the batch being applied

    static u64 Part(u32 reg, u32 value) {
        return Mix((u64(reg) << 32 | value) + 0x9e3779b97f4a7c15ULL);
    }

    void Write(u32 reg, u32 from, u32 to) {
        first_reg = distinct++ == 0 ? reg : first_reg;
        state += Part(reg, to) - Part(reg, from);
    }

    /// All registers were reset: what was seen before cannot be compared.
    void Reset() {
        state = 1;
        recent = {1};
    }

    /// The end of a batch of register writes (about one a draw).
    void EndBatch() {
        ++batches;
        if (distinct == 0) {
            return;
        }
        ++changed;
        ++regs[first_reg].first;
        regs[first_reg].alone += distinct == 1;
        alone += distinct == 1;
        distinct = 0;
        const auto it = std::find(recent.begin(), recent.end(), state);
        if (it != recent.end()) {
            ++back[it - recent.begin()];
            std::rotate(recent.begin(), it, it + 1);
        } else {
            std::rotate(recent.begin(), recent.end() - 1, recent.end());
            recent[0] = state;
        }
    }

    template <typename Name>
    void LogIfDue(Name&& name) {
        if (changed % 4096 != 0) {
            return;
        }
        if (const u64 now = Now(); now >= last + PeriodNs) {
            LOG_INFO(Lib_VideoOut, "{}", Take((now - last) / 1e9, name));
            last = now;
        }
    }

    template <typename Name>
    std::string Take(double seconds, Name&& name) {
        std::vector<u32> order;
        for (u32 i = 0; i < NumRegs; ++i) {
            if (regs[i].first != 0) {
                order.push_back(i);
            }
        }
        const double all = changed ? 100.0 / changed : 0.0;
        std::string line = fmt::format(
            "D1 lot3 draw states {:.1f} s: {} register batches, {} changed the state ({:.1f}%), {} "
            "by one register; back to the state 1 before {:.1f}%, 2 {:.1f}%, 3 {:.1f}%, 4 {:.1f}% "
            "(any {:.1f}%); first register (alone)",
            seconds, batches, changed, batches ? 100.0 * changed / batches : 0.0, alone,
            back[1] * all, back[2] * all, back[3] * all, back[4] * all,
            (back[1] + back[2] + back[3] + back[4]) * all);
        for (const u32 i : Top(std::move(order), 12, [&](u32 i) { return regs[i].first; })) {
            line += fmt::format(" | {} {} ({})", name(i), regs[i].first, regs[i].alone);
        }
        std::ranges::fill(regs, Reg{});
        back = {};
        batches = changed = alone = 0;
        return line;
    }
};

} // namespace Common::D1Lot3
