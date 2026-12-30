// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstring>
#include "common/types.h"

/// D1_AUDIO_FILTERS: the filters of Destiny's sound effects (build 56578) that take most of its
/// audio thread's time, rewritten. Each gives the bits the game's own code gives: the same single
/// precision operations in the same order, never fused, with denormals flushed to zero (the caller
/// sets that). `s` is the filter's object, with its coefficients and history; the original returns
/// the end of the object.
namespace Core::D1AudioFilters {

#if defined(__clang__)
#pragma clang fp contract(off)
#endif

inline float Get(const u8* s, u32 at) {
    float v;
    std::memcpy(&v, s + at, sizeof(v));
    return v;
}

inline void Set(u8* s, u32 at, float v) {
    std::memcpy(s + at, &v, sizeof(v));
}

/// `N` second order filters in a row: b0 b1 b2 a1 a2 each from `Coefs`, x1 x2 y1 y2 each from
/// `History`, 0x18 bytes apart. `mix(x, y)` makes the output of the input and the last filter's.
template <u32 N, u32 Coefs, u32 History>
inline void Cascade(u8* s, const float* in, float* out, u64 count, auto&& mix) {
    struct Filter {
        float b0, b1, b2, a1, a2, x1, x2, y1, y2;
    };
    Filter filters[N];
    for (u32 i = 0; i < N; ++i) {
        std::memcpy(&filters[i].b0, s + Coefs + i * 0x14, 0x14);
        std::memcpy(&filters[i].x1, s + History + i * 0x18, 0x10);
    }
    for (u64 n = 0; n < count; ++n) {
        const float input = in[n];
        float x = input;
        for (Filter& f : filters) {
            const float y = f.b1 * f.x1 + f.b0 * x + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2;
            f.x2 = f.x1;
            f.x1 = x;
            f.y2 = f.y1;
            f.y1 = y;
            x = y;
        }
        out[n] = mix(input, x);
    }
    for (u32 i = 0; i < N; ++i) {
        std::memcpy(s + History + i * 0x18, &filters[i].x1, 0x10);
    }
}

/// eboot+0xF3D3B0
inline void Single(u8* s, const float* in, float* out, u64 count) {
    Cascade<1, 0x0, 0x18>(s, in, out, count, [](float, float y) { return y; });
}

/// eboot+0xF3D750
inline void Four(u8* s, const float* in, float* out, u64 count) {
    Cascade<4, 0x0, 0x60>(s, in, out, count, [](float, float y) { return y; });
}

/// eboot+0xF3F400. Seven filters do not fit in the processor's registers: four, then three.
inline void Seven(u8* s, const float* in, float* out, u64 count) {
    const float wet = Get(s, 0x98), dry = Get(s, 0x9c);
    constexpr u64 Block = 64;
    float half[Block];
    float input[Block]; // (`out` may be `in`)
    for (u64 done = 0; done < count; done += Block) {
        const u64 size = std::min(count - done, Block);
        std::memcpy(input, in + done, size * sizeof(float));
        Cascade<4, 0x8, 0xb4>(s, input, half, size, [](float, float y) { return y; });
        Cascade<3, 0x58, 0x114>(s, half, half, size, [](float, float y) { return y; });
        for (u64 n = 0; n < size; ++n) {
            out[done + n] = dry * input[n] + wet * half[n];
        }
    }
}

/// eboot+0xF3C710: a level follower, its curve read from a table, then a limiter and a filter.
inline void Shaper(u8* s, const float* in, float* out, u64 count) {
    if (count == 0) {
        return;
    }
    const auto f = [s](u32 at) { return Get(s, at); };
    const float threshold = f(0x08), b0 = f(0x10), b1 = f(0x14), a1 = f(0x18), rise = f(0x1c),
                fall = f(0x20), speed = f(0x24), knee = f(0x2c), c0 = f(0x30), c1 = f(0x34),
                c2 = f(0x38), d1 = f(0x3c), d2 = f(0x40), gain = f(0x50), one = f(0x60),
                level = f(0x6c), boost = f(0x70), wet1 = f(0x8c), wet2 = f(0x90), dry = f(0x94);
    float x = 0, over = f(0x58), follow = f(0x5c), curve = f(0x64), x1 = f(0x74), x2 = f(0x78),
          y1 = f(0x7c), y2 = f(0x80);
    for (u64 n = 0; n < count; ++n) {
        x = gain * in[n];
        const float size = std::fabs(x);
        const float above = (size < 1.0f ? size : 1.0f) - threshold;
        const float last_over = over;
        over = above > 0.0f ? above : 0.0f;
        follow = (last_over * b1 + b0 * over) * 0.5f - a1 * follow;
        const float at = follow * 255.0f;
        const float part = at - std::floor(at);
        const u32 entry = 0x98 + u32(s64(at)) * 4;
        const float wanted = part * f(entry + 4) + (one - part) * f(entry);
        const float step = wanted - curve;
        curve = curve + step * (follow * speed + (step >= 0.0f ? rise : fall));
        const float shaped = x * curve * level;
        const float raised = shaped + shaped * (shaped >= knee ? 0.0f : boost);
        const float low = raised < 1.0f ? raised : 1.0f;
        const float limited = low > -1.0f ? low : -1.0f;
        const float y = x1 * c1 + limited * c0 + c2 * x2 - y1 * d1 - d2 * y2;
        x2 = x1;
        x1 = limited;
        y2 = y1;
        y1 = y;
        out[n] = x * dry + y * wet1 * wet2;
    }
    Set(s, 0x54, x);
    Set(s, 0x58, over);
    Set(s, 0x5c, follow);
    Set(s, 0x64, curve);
    Set(s, 0x74, x1);
    Set(s, 0x78, x2);
    Set(s, 0x7c, y1);
    Set(s, 0x80, y2);
}

using Filter = void (*)(u8* s, const float* in, float* out, u64 count);
struct Entry {
    u64 site;    ///< the function in the game's executable
    u8 start[8]; ///< its first bytes
    u32 size;    ///< of the object: the original returns its end
    Filter run;
};
inline constexpr Entry Entries[] = {
    {0xF3C710, {0x48, 0x85, 0xC9, 0x0F, 0x84, 0xA7, 0x01, 0x00}, 0x498, Shaper},
    {0xF3D3B0, {0xC5, 0xFA, 0x10, 0x77, 0x24, 0xC5, 0xFA, 0x10}, 0x30, Single},
    {0xF3D750, {0x48, 0x83, 0xEC, 0x0C, 0xC5, 0x7A, 0x10, 0xB7}, 0xC0, Four},
    {0xF3F400, {0x48, 0x81, 0xEC, 0x98, 0x00, 0x00, 0x00, 0xC5}, 0x168, Seven},
};

} // namespace Core::D1AudioFilters
