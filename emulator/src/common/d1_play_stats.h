// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once

#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cstdlib>
#include <string>
#include <fmt/format.h>
#include "common/d1_switch.h"
#include "common/logging/log.h"
#include "common/types.h"

/// D1_PLAY_STATS=1: one line every 5 s, light enough to leave on while playing (no clock reads per
/// draw, unlike D1_DRAW_STATS): render passes and who ended them, file reads, image uploads.
namespace Common::D1PlayStats {

inline const bool g_enabled = [] {
    const char* v = std::getenv("D1_PLAY_STATS");
    return v && v[0] == '1';
}();

inline std::atomic<u64> reads{0};
inline std::atomic<u64> read_bytes{0};
inline std::atomic<u64> read_us{0};
inline std::atomic<u64> read_slowest_us{0};
inline std::atomic<u64> uploads{0};
inline std::array<u64, 4> flushes{}; ///< by what: 1 buffers, 2 images, 3 both (one thread)
inline std::atomic<u64> upload_bytes{0};

inline void NoteRead(u64 bytes, std::chrono::steady_clock::time_point start) {
    const u64 us = static_cast<u64>(std::chrono::duration_cast<std::chrono::microseconds>(
                                        std::chrono::steady_clock::now() - start)
                                        .count());
    reads.fetch_add(1, std::memory_order_relaxed);
    read_bytes.fetch_add(bytes, std::memory_order_relaxed);
    read_us.fetch_add(us, std::memory_order_relaxed);
    u64 slowest = read_slowest_us.load(std::memory_order_relaxed);
    while (us > slowest && !read_slowest_us.compare_exchange_weak(slowest, us)) {
    }
}

inline void NoteUpload(u64 bytes) {
    uploads.fetch_add(1, std::memory_order_relaxed);
    upload_bytes.fetch_add(bytes, std::memory_order_relaxed);
}

/// What passes cost a tile based GPU: the pixels loaded and stored, times the attachments. Kept by
/// kind of pass; `resumed` ones reopen the pass that just ended, with the same targets.
struct PassKind {
    u32 width, height, colors, depth, feedback;
    bool operator==(const PassKind&) const = default;
};
struct PassWeight {
    PassKind kind;
    u64 passes, resumed, draws;
};
inline std::array<PassWeight, 96> weights{};
inline PassWeight* current_weight = nullptr;
inline bool last_resumed = false;
/// The last image transition that ended a pass: what most of the reopened ones were reopened for.
struct PassBreak {
    u64 image;
    u32 from, to, caller; ///< layouts; which EndRendering (see the callers in "passes ended by")
    bool operator==(const PassBreak&) const = default;
};
inline PassBreak last_break{};
struct ResumedFor {
    PassBreak why;
    PassKind kind;
    u64 count;
};
inline std::array<ResumedFor, 64> resumed_for{};

inline void NoteResumed(const PassKind& kind) {
    for (auto& r : resumed_for) {
        if (r.count == 0 || (r.why == last_break && r.kind == kind)) {
            r = {last_break, kind, r.count + 1};
            return;
        }
    }
}

inline void LogResumed(double seconds) {
    std::ranges::sort(resumed_for, [](const auto& a, const auto& b) { return a.count > b.count; });
    std::string line;
    for (size_t i = 0; i < 12 && resumed_for[i].count != 0; ++i) {
        const auto& r = resumed_for[i];
        line += fmt::format(" | {:.0f}/s {}x{} c{} d{} by image {:#x} layout {}->{}",
                            r.count / seconds, r.kind.width, r.kind.height, r.kind.colors,
                            r.kind.depth, r.why.image, r.why.from, r.why.to);
    }
    LOG_INFO(Lib_VideoOut, "D1 passes resumed for:{}", line);
    resumed_for = {};
}

/// Why passes were reopened: target count, clear, layout, size, layers, barrier or copy between.
inline std::array<u64, 6> resumed_why{};

inline void NotePassBegin(const PassKind& kind, bool resumed) {
    current_weight = nullptr;
    last_resumed = resumed;
    for (auto& w : weights) {
        if (w.passes == 0 || w.kind == kind) {
            w.kind = kind;
            ++w.passes;
            w.resumed += resumed;
            current_weight = &w;
            return;
        }
    }
}

inline void LogWeights(double seconds) {
    const auto pixels = [](const PassWeight& w, u64 n) {
        return static_cast<double>(n) * w.kind.width * w.kind.height *
               (w.kind.colors + w.kind.depth) / 1e6;
    };
    double all = 0, wasted = 0;
    for (const auto& w : weights) {
        all += pixels(w, w.passes);
        wasted += pixels(w, w.resumed);
    }
    std::ranges::sort(weights, [&](const auto& a, const auto& b) {
        return pixels(a, a.passes) > pixels(b, b.passes);
    });
    std::string line;
    for (size_t i = 0; i < 14 && weights[i].passes != 0; ++i) {
        const auto& w = weights[i];
        line +=
            fmt::format(" | {}x{} c{} d{}{} {:.0f}/s resumed {:.0f}/s draws {:.0f}/s {:.0f} Mpx/s",
                        w.kind.width, w.kind.height, w.kind.colors, w.kind.depth,
                        w.kind.feedback ? " feedback" : "", w.passes / seconds, w.resumed / seconds,
                        w.draws / seconds, pixels(w, w.passes) / seconds);
    }
    LOG_INFO(
        Lib_VideoOut,
        "D1 pass weight: {:.0f} Mpx/s, of which resumed {:.0f} (per s: count {:.0f} clear {:.0f} "
        "layout {:.0f} size {:.0f} layers {:.0f} barrier {:.0f}):{}",
        all / seconds, wasted / seconds, resumed_why[0] / seconds, resumed_why[1] / seconds,
        resumed_why[2] / seconds, resumed_why[3] / seconds, resumed_why[4] / seconds,
        resumed_why[5] / seconds, line);
    resumed_why = {};
    weights = {};
    current_weight = nullptr;
}

/// A render pass ended by the code at `caller`. Called by the thread that executes the GPU's
/// commands only.
inline void NotePassEnd(const void* caller, u64 draws) {
    struct Slot {
        const void* caller;
        u64 passes;
        u64 empty; ///< with one draw or none
    };
    static std::array<Slot, 24> slots{};
    static u64 passes = 0;
    static u64 all_draws = 0;
    static auto last = std::chrono::steady_clock::now();
    ++passes;
    all_draws += draws;
    if (current_weight) {
        current_weight->draws += draws;
    }
    for (auto& slot : slots) {
        if (slot.caller == caller || slot.caller == nullptr) {
            slot.caller = caller;
            ++slot.passes;
            slot.empty += draws <= 1;
            break;
        }
    }
    if (passes % 256 != 0) {
        return;
    }
    const auto now = std::chrono::steady_clock::now();
    const double s = std::chrono::duration<double>(now - last).count();
    if (s < 5.0) {
        return;
    }
    std::string ends;
    for (const auto& slot : slots) {
        if (slot.passes != 0) {
            ends += fmt::format(" {}:{:.0f}({:.0f})", slot.caller, slot.passes / s, slot.empty / s);
        }
    }
    const u64 n = reads.exchange(0);
    LOG_INFO(
        Lib_VideoOut,
        "D1 play stats: {:.0f} draws/s in {:.0f} passes/s; reads {:.0f}/s {:.1f} MB/s, {:.1f}% "
        "busy, slowest {} us; uploads {:.0f}/s {:.1f} MB/s; barriers buffer {:.0f} image {:.0f} "
        "both {:.0f}; passes ended by (of 0-1 draws):{}",
        all_draws / s, passes / s, n / s, read_bytes.exchange(0) / s / 1e6,
        read_us.exchange(0) / s / 1e4, read_slowest_us.exchange(0), uploads.exchange(0) / s,
        upload_bytes.exchange(0) / s / 1e6, flushes[1] / s, flushes[2] / s, flushes[3] / s, ends);
    LogWeights(s);
    LogResumed(s);
    flushes = {};
    slots = {};
    passes = all_draws = 0;
    last = now;
}

} // namespace Common::D1PlayStats

namespace Common {
/// The settings panel's far shadows: an object smaller than this many texels of a far shadow layer
/// is not drawn into it (D1_SHADOW_MIN_TEXELS, when set, wins).
inline std::atomic<float> d1_shadow_min_texels{D1AppleSilicon ? 12.0f : 0.0f};
} // namespace Common
