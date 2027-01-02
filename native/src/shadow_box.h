// SPDX-License-Identifier: GPL-2.0-or-later
// Where a mesh inside the unit cube lands in a shadow layer seen by a parallel projection.
// m: rows of the object's 3x4 matrix; vp: columns of the layer's.
#pragma once
#include <math.h>

#define FAR_LAYER_WIDTH 200.0f
static inline int shadow_parallel(const float vp[16]) { return vp[3] == 0 && vp[7] == 0 && vp[11] == 0 && vp[15] == 1; }
static inline float shadow_half(const float m[12], const float vp[16], int a) {  // of the box, in clip space (two units wide)
    float x = 0;
    for (int e = 0; e < 3; e++) x += fabsf(vp[a] * m[e] + vp[4 + a] * m[4 + e] + vp[8 + a] * m[8 + e]);
    return x;
}
// Its whole box covers less than `min` texels of a layer hundreds of units wide.
static inline int far_too_small(const float m[12], const float vp[16], unsigned pitch, float min) {
    float s2 = vp[0] * vp[0] + vp[4] * vp[4] + vp[8] * vp[8], half = 0;
    if (!shadow_parallel(vp) || !(s2 > 0) || s2 * FAR_LAYER_WIDTH * FAR_LAYER_WIDTH > 4) return 0;
    for (int a = 0; a < 2; a++) {
        float x = shadow_half(m, vp, a);
        if (!(x <= half)) half = x;  // (a matrix that is not a number stays one, and is drawn)
    }
    return half * (float)pitch < min;
}
// It writes no texel at all: the box lies beside the layer, or between two rows or columns of texel centres.
// scale, offset: the viewport's. Vertices are rounded to 1/256 texel, so half of 1/64 is left on each side.
static inline int shadow_misses(const float m[12], const float vp[16], const float scale[2], const float offset[2]) {
    if (!shadow_parallel(vp)) return 0;
    for (int a = 0; a < 2; a++) {
        float half = shadow_half(m, vp, a), mid = vp[a] * m[3] + vp[4 + a] * m[7] + vp[8 + a] * m[11] + vp[12 + a];
        float texel = fabsf(scale[a]) * half + 1 / 64.0f, at = offset[a] + scale[a] * mid;
        if (fabsf(scale[a]) * (fabsf(mid) - half - 1) > 1 / 64.0f) return 1;
        if (floorf(at + texel - 0.5f) < ceilf(at - texel - 0.5f)) return 1;
    }
    return 0;  // (also for what is not a number)
}
