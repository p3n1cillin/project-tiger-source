// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
#include <cassert>
#include <initializer_list>
#include "core/d1_weapon_timing.h"

int main() {
    using Core::D1FrameRate::WeaponInterval;
    for (unsigned rate : {30u, 60u, 100u, 120u, 144u, 240u, 1000u}) {
        const float native = static_cast<float>(rate) * 4 / 30;
        float elapsed = 0;
        for (unsigned shot = 1; shot <= 60; ++shot) {
            elapsed += WeaponInterval(native, rate, static_cast<int>(shot));
            assert(elapsed == (shot * 4 * rate + 29) / 30);
        }
    }
    assert(WeaponInterval(100.0f * 4 / 30, 100, 0) == 100.0f * 4 / 30);
    assert(WeaponInterval(12.5f, 100, 2) == 12.5f);
    assert(WeaponInterval(0.5f, 144, 2) == 0.5f);
    assert(WeaponInterval(4.01f, 30, 2) == 4.01f);
    assert(WeaponInterval(12.5f, 0, 2) == 12.5f);

    // A cycle of 0.25 s is 7 ticks on PS4 and the next round leaves a tick later: 8 / 30 s at any
    // rate. With a second phase the round leaves in the tick that ends it: 7 / 30 s.
    using Core::D1FrameRate::WeaponCycle;
    for (int rate : {60, 90, 120, 240}) {
        std::int32_t all = rate / 4, first = all;
        WeaponCycle(all, first, 0.25f, 0.0f, static_cast<unsigned>(rate));
        assert(all == 8 * rate / 30 - 1 && first == all);
        all = rate / 4, first = rate / 8;
        WeaponCycle(all, first, 0.25f, 0.5f, static_cast<unsigned>(rate));
        assert(all == 7 * rate / 30 && first == 3 * rate / 30);
    }
    std::int32_t all = 7, first = 3;
    WeaponCycle(all, first, 0.25f, 0.5f, 30);
    assert(all == 7 && first == 3);
    all = first = 0;
    WeaponCycle(all, first, 0.0f, 0.0f, 120);
    assert(all == 0 && first == 0);
}
