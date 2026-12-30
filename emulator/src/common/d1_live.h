// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#include <atomic>
#include <chrono>
#include <cstdint>
#include <cstdlib>
#include <fstream>
#include <string>

/// D1_LIVE_SWITCHES=/some/file: turns optimisations off and on while the game runs, to find the one
/// behind a wrong picture. The file holds the names of those that are off, read twice a second.
namespace Common::D1Live {

enum Switch : std::uint32_t {
    KeepDepth = 1,
    TextureMemo = 2,
    SubmitDefer = 4,
    NativePasses = 8,
    FarShadows = 16,
    DrawRepeat = 32,
    DepthShared = 64,
    DepthStay = 128,
    FastCopies = 256,
    MemoByAddress = 512,
    LabelSleep = 1024,
    DrawHold = 2048,
    PresentSleep = 4096,
};

inline std::atomic<std::uint32_t> off{0};

inline bool IsOff(Switch s) {
    return (off.load(std::memory_order_relaxed) & s) != 0;
}

/// Once a frame, between frames, on the thread that runs the rasterizer. Returns whether the
/// switches changed.
inline bool Poll() {
    static const char* const path = std::getenv("D1_LIVE_SWITCHES");
    static std::chrono::steady_clock::time_point next{};
    if (!path) {
        return false;
    }
    const auto now = std::chrono::steady_clock::now();
    if (now < next) {
        return false;
    }
    next = now + std::chrono::milliseconds(500);
    std::uint32_t wanted = 0;
    std::ifstream file{path};
    for (std::string word; file >> word;) {
        wanted |= word == "keep_depth"        ? KeepDepth
                  : word == "texture_memo"    ? TextureMemo
                  : word == "submit_defer"    ? SubmitDefer
                  : word == "native_passes"   ? NativePasses
                  : word == "far_shadows"     ? FarShadows
                  : word == "draw_repeat"     ? DrawRepeat
                  : word == "depth_shared"    ? DepthShared
                  : word == "depth_stay"      ? DepthStay
                  : word == "fast_copies"     ? FastCopies
                  : word == "memo_by_address" ? MemoByAddress
                  : word == "label_sleep"     ? LabelSleep
                  : word == "draw_hold"       ? DrawHold
                  : word == "present_sleep"   ? PresentSleep
                                              : 0;
    }
    return off.exchange(wanted, std::memory_order_relaxed) != wanted;
}

} // namespace Common::D1Live
