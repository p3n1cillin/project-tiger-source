// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include <stdint.h>

// With a raised render resolution, a texture the game still describes at about its old size (2048x1152 for a
// 2560x1440 target) means the whole target. One that is only a little smaller is a scene of that size drawn into it
// (anti-aliasing at full size, d1scene.c): the rest is from before.
static inline int target_raised_whole(uint32_t w, uint32_t h, uint32_t tw, uint32_t th, int raised) {
    return raised && tw * 10 >= w * 7 && th * 10 >= h * 7 && (tw * 20 < w * 19 || th * 20 < h * 19);
}
// 1: a tw x th texture with this row length means the newest target (w x h, row length kw) at its address.
static inline int target_newest_fits(uint32_t kw, uint32_t w, uint32_t h, uint32_t pitch, uint32_t tw, uint32_t th, int raised) {
    return kw == pitch || (w == tw && h == th) || target_raised_whole(w, h, tw, th, raised);
}
// 1: a tw x th texture with this row length can be a target (w x h, row length kw) older than the newest. It may be larger: targets keep
// the size of the largest scene they had.
static inline int target_own(uint32_t kw, uint32_t w, uint32_t h, uint32_t pitch, uint32_t tw, uint32_t th) {
    return kw == pitch && w >= tw && h >= th;
}
// 1: an ew x eh target is only a little smaller than this one (w x h): another scene size, which gets an image of its own.
static inline int target_other_scene(uint32_t w, uint32_t h, uint32_t ew, uint32_t eh) {
    return ew <= w && eh <= h && (ew < w || eh < h) && ew * 20 >= w * 19 && eh * 20 >= h * 19;
}
