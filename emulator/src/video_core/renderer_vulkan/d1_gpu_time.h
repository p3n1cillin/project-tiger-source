// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once

#include <algorithm>
#include <chrono>
#include <cstdlib>
#include <map>
#include <string>
#include <vector>
#include <fmt/format.h>
#include "common/logging/log.h"
#include "video_core/renderer_vulkan/vk_common.h"
#include "video_core/renderer_vulkan/vk_platform.h"

namespace Vulkan {

/// D1_GPU_TIME=1: how long the GPU spends on each kind of render pass. Every 2 s, the ends of about
/// 3000 passes in a row are timed. Passes overlap on a tile based GPU, so a pass is charged the
/// time from the end of the one before to its own end, and the charges add up to the time that went
/// by.
class D1GpuTime {
public:
    struct Key {
        u32 width, height, colors, depth;
        u64 shader; ///< of the pixel shader for passes of a few draws, or the compute shader
        bool compute;
        bool first; ///< first of a submission: what came before it is counted in
        auto operator<=>(const Key&) const = default;
    };

    static bool Enabled() {
        static const bool enabled = [] {
            const char* v = std::getenv("D1_GPU_TIME");
            return v && v[0] == '1';
        }();
        return enabled;
    }

    D1GpuTime(vk::Device device_, float period_) : device{device_}, period{period_} {
        pool = Check<"create GPU time query pool">(device.createQueryPoolUnique({
            .queryType = vk::QueryType::eTimestamp,
            .queryCount = Count,
        }));
        device.resetQueryPool(*pool, 0, Count);
    }

    vk::QueryPool Pool() const {
        return *pool;
    }

    /// The query to write at the end of this pass, or ~0u.
    u32 Next(Key key, u64 draws, u64 tick) {
        if (state != State::Recording) {
            return ~0u;
        }
        key.first = tick != last_tick;
        last_tick = tick;
        marks.push_back({key, draws});
        if (marks.size() == Count) {
            state = State::Waiting;
        }
        return static_cast<u32>(marks.size() - 1);
    }

    /// Once per submission.
    template <typename IsFree>
    void Update(IsFree&& is_free) {
        const auto now = std::chrono::steady_clock::now();
        if (state == State::Idle && now - last > std::chrono::seconds(2)) {
            state = State::Recording;
            last_tick = 0;
        } else if (state == State::Waiting && is_free(last_tick)) {
            Report();
            device.resetQueryPool(*pool, 0, Count);
            marks.clear();
            state = State::Idle;
            last = now;
        }
    }

private:
    static constexpr u32 Count = 3000;
    enum class State { Idle, Recording, Waiting };
    struct Mark {
        Key key;
        u64 draws;
    };
    struct Sum {
        double ms;
        u64 passes, draws;
    };

    void Report() {
        std::vector<u64> at(Count);
        const auto result =
            device.getQueryPoolResults(*pool, 0, Count, at.size() * sizeof(u64), at.data(),
                                       sizeof(u64), vk::QueryResultFlagBits::e64);
        if (result != vk::Result::eSuccess) {
            LOG_WARNING(Lib_VideoOut, "D1 GPU time: no results ({})", vk::to_string(result));
            return;
        }
        std::map<Key, Sum> sums;
        u64 end = at[0], missing = 0, backwards = 0;
        for (u32 i = 1; i < Count; ++i) {
            auto& sum = sums[marks[i].key];
            ++sum.passes;
            sum.draws += marks[i].draws;
            missing += at[i] == 0;
            backwards += at[i] != 0 && at[i] < end;
            if (at[i] > end) {
                sum.ms += static_cast<double>(at[i] - end) * period / 1e6;
                end = at[i];
            }
        }
        const double all = static_cast<double>(end - at[0]) * period / 1e6;
        std::vector<std::pair<Key, Sum>> list(sums.begin(), sums.end());
        std::ranges::sort(list,
                          [](const auto& a, const auto& b) { return a.second.ms > b.second.ms; });
        std::string line;
        for (size_t i = 0; i < std::min<size_t>(list.size(), 100); ++i) {
            const auto& [k, sum] = list[i];
            line += fmt::format(
                " | {:.1f}% {:.2f} ms {}{}x{} c{} d{}{} {} passes {} draws", 100 * sum.ms / all,
                sum.ms, k.compute ? "compute " : "", k.width, k.height, k.colors, k.depth,
                k.first ? " FIRST" : fmt::format(" {:016x}", k.shader), sum.passes, sum.draws);
        }
        LOG_INFO(Lib_VideoOut,
                 "D1 GPU time: {:.1f} ms, {} passes, {} without time, {} out of order:{}", all,
                 Count, missing, backwards, line);
    }

    vk::Device device;
    double period;
    vk::UniqueQueryPool pool;
    State state = State::Idle;
    std::vector<Mark> marks;
    u64 last_tick{};
    std::chrono::steady_clock::time_point last = std::chrono::steady_clock::now();
};

} // namespace Vulkan
