// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// cc -std=c11 tools/shadow_box_test.c -lm -o shadow_box_test
#undef NDEBUG
#include <assert.h>
#include <string.h>
#include "../src/shadow_box.h"

// a layer `w` units wide looking down z; an object of half size r at x, y
static void layer(float vp[16], float w) { memset(vp, 0, 64); vp[0] = 2 / w; vp[5] = -2 / w; vp[10] = 0.001f; vp[15] = 1; }
static void object(float m[12], float r, float x, float y) { memset(m, 0, 48); m[0] = m[5] = m[10] = r; m[3] = x; m[7] = y; }

int main(void) {
    float vp[16], m[12], s[2] = {768, -768}, o[2] = {768, 768};
    layer(vp, 768);  // two texels a unit
    object(m, 2.9f, 10, 10);  // 11.6 texels wide
    assert(far_too_small(m, vp, 1536, 12) && !far_too_small(m, vp, 1536, 11) && !far_too_small(m, vp, 1536, 0));
    layer(vp, 100);  // a near layer is never thinned out
    assert(!far_too_small(m, vp, 1536, 1000));

    layer(vp, 768);
    object(m, 5, 0, 0); assert(!shadow_misses(m, vp, s, o));
    object(m, 5, 388, 0); assert(!shadow_misses(m, vp, s, o));  // half of it inside
    object(m, 5, 390, 0); assert(shadow_misses(m, vp, s, o));
    object(m, 5, 0, -390); assert(shadow_misses(m, vp, s, o));
    object(m, 0.1f, 0, 0); assert(shadow_misses(m, vp, s, o));         // on the corner of four texels
    object(m, 0.1f, 0.25f, 0.25f); assert(!shadow_misses(m, vp, s, o));  // over a centre
    object(m, 0.1f, 0.25f, 0); assert(shadow_misses(m, vp, s, o));     // between two rows
    object(m, 0.245f, 0, 0); assert(!shadow_misses(m, vp, s, o));       // too near to call
    object(m, NAN, 0, 0); assert(!shadow_misses(m, vp, s, o) && !far_too_small(m, vp, 1536, 12));
    vp[15] = 0; vp[11] = 1;  // a spot light
    object(m, 5, 390, 0); assert(!shadow_misses(m, vp, s, o) && !far_too_small(m, vp, 1536, 12));
    return 0;
}
