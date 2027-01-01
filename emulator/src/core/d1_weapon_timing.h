// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once

#include <cmath>
#include <cstdint>

namespace Core::D1FrameRate {
// D1: weapons with an integral PS4 interval can round each burst boundary up once.
// The difference between two boundaries is the interval since the previous shot.
inline float WeaponInterval(float interval, std::uint32_t rate, std::int32_t shots) {
    if (rate <= 30 || rate % 30 == 0 || shots <= 0 || !(interval > 1 && interval < 0x1p24f)) {
        return interval;
    }
    const double at_30 = static_cast<double>(interval) * 30 / rate;
    const auto ticks_at_30 = static_cast<std::uint64_t>(at_30 + 0.5);
    if (ticks_at_30 == 0 || std::abs(at_30 - static_cast<double>(ticks_at_30)) > 1e-5) {
        // The authored interval falls between PS4 ticks. Preserve the native rule for it.
        return interval;
    }
    const auto scaled = ticks_at_30 * rate;
    const auto fraction = scaled % 30;
    const auto n = static_cast<std::uint64_t>(shots);
    const auto current_boundary = (n * fraction + 29) / 30;
    const auto previous_boundary = ((n - 1) * fraction + 29) / 30;
    return static_cast<float>(scaled / 30 + current_boundary - previous_boundary);
}

// D1: a weapon's cycle (56578: 0x7007C0) in whole ticks: all of it (`seconds`) and its first phase
// (less `share` of it). With one phase (both the same) the next round leaves a tick after the count
// ends, with two in the tick that ends it. The PS4 rounds to whole ticks of 1/30 s; here a cycle
// lasts as long as there. The same rule as native/src/d1ticks.h (finding: Project Golden Age).
inline void WeaponCycle(std::int32_t& all, std::int32_t& first, float seconds, float share,
                        std::uint32_t rate) {
    if (rate <= 30 || all <= 0) { // 0: the game wants none
        return;
    }
    const auto a = static_cast<std::int32_t>(seconds * 30.0f);
    const auto b = static_cast<std::int32_t>(seconds * (1.0f - share) * 30.0f);
    const std::int32_t one = a == b && b != 0 ? 1 : 0;
    const auto scaled = [rate](std::int32_t ticks) {
        return static_cast<std::int32_t>(
            std::lround(static_cast<float>(ticks) * static_cast<float>(rate) / 30.0f));
    };
    all = scaled(a + one) - one;
    first = one != 0 ? all : scaled(b);
}
} // namespace Core::D1FrameRate
