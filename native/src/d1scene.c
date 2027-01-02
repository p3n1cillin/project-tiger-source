// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: a scene smaller than the display, for a graphics card that is the limit. Build 56578.
//
// The game can do this itself. It keeps sizes by class: 1 is the scene, 2 to 4 are a half, a quarter and an eighth of it, 5 is the display
// (0x18DEA10, filled by 0x8180F0). At the start of every frame the scene's are made anew when the frame's packet asks for another size than the
// last one (0x7E5630 -> 0x818250); the packet has it from 0x7ED1C0, which reads 0x18DCC58 and 0x18DCC5C. The interface and the display buffers go
// by class 5. So all it takes are those two numbers, at any time, and the interface stays as large and as sharp as it was.
//
// With a scene of the display's size the last pass of the picture (0x873010: anti-aliasing and film grain) draws into the display buffer. With
// another it draws into a surface of the scene's size, and 0x7EE310 scales that to the display, with the grain; the interface comes after (0x7EDB1C).
#include "d1scene.h"

#include <stdatomic.h>
#include <string.h>

#include "d1upscale.h"
#include "settings.h"

#define EB D1_EBOOT
enum { SCENE_W = 0x18DCC58, SCENE_H = 0x18DCC5C, FRAME_W = 0x18DEA16, FRAME_H = 0x18DEA18 /* class 1 of the table above */ };

static int g_ready;
static atomic_uint g_scene;  // width << 16 | height; 0: the display's
int d1_scene_ready(void) { return g_ready; }
int d1_scene_small(u32* w, u32* h) {
    u32 s = atomic_load_explicit(&g_scene, memory_order_relaxed);
    *w = s >> 16;
    *h = s & 0xFFFF;
    return s != 0;
}
int d1_scene_frame(u32* w, u32* h) {
    u16 v[2] = {0, 0};
    if (g_ready) memcpy(v, (const void*)(EB + FRAME_W), sizeof v);
    *w = v[0];
    *h = v[1];
    return v[0] && v[1] && v[1] < d1_render_height() && v[0] <= d1_render_width();
}
int d1_scene_height(void) {
    u32 w, h;
    return d1_scene_small(&w, &h) ? (int)h : d1_render_height();
}

static atomic_int g_want;  // what was last asked for
void d1_scene_again(void) { d1_scene_want(atomic_load_explicit(&g_want, memory_order_relaxed)); }
// Not above the display's size: the game's surfaces are made for that when it starts
void d1_scene_want(int height) {
    if (!g_ready) return;
    atomic_store_explicit(&g_want, height, memory_order_relaxed);
    u32 dh = (u32)d1_render_height(), dw = (u32)d1_render_width(), h = (u32)height >= dh ? dh : (u32)height;
    // In the display's shape, in whole GPU tiles (128 pixels). At 21:9 that can be a little narrow (1664x720); the cameras go by the display's shape, so
    // the picture is stretched back to the right one.
    u32 w = h == dh ? dw : h * dw / dh / 128 * 128;
    // Eight lines less than the display, which nobody sees, and the scene goes to the upscaler in place of the game's anti-aliasing: it smooths the edges
    // over several frames. The width stays, for the GPU's tiles. Eight, so that the half, quarter and eighth of the scene
    // are whole lines too.
    if (h == dh && g_set.full_aa && d1_up_temporal(d1_upscale_kind())) h -= 8;
    u32 s = h == dh ? 0 : w << 16 | h;
    if (atomic_exchange(&g_scene, s) == s) return;
    u16 v[2] = {(u16)w, (u16)h};
    memcpy((void*)(EB + SCENE_W), &v[0], 2);
    memcpy((void*)(EB + SCENE_H), &v[1], 2);
    d1_log("[scene] drawn at %ux%u, the interface at %ux%u", w, h, dw, dh);
}

void d1_scene_boot(void) {
    static const struct { u32 va; u8 n, code[7]; } k_uses[] = {
        {0x7ED1C0, 7, {0x48, 0x8D, 0x05, 0x91, 0xFA, 0x0E, 0x01}},  // lea rax,[0x18DCC58]
        {0x7ED1E6, 7, {0x48, 0x8D, 0x05, 0x6F, 0xFA, 0x0E, 0x01}},  // lea rax,[0x18DCC5C]
        {0x7E5658, 5, {0xE8, 0xF3, 0x2B, 0x03, 0x00}},              // call 0x818250
        {0x7EDAB6, 5, {0xE8, 0x55, 0x08, 0x00, 0x00}},              // call 0x7EE310
        {0x818250, 7, {0x4C, 0x8D, 0x0D, 0xB9, 0x67, 0x0C, 0x01}},  // lea r9,[0x18DEA10]
        {0x818257, 5, {0x66, 0x41, 0x89, 0x79, 0x06}},              // mov [r9+6],di: the width
        {0x818270, 5, {0x66, 0x45, 0x89, 0x51, 0x08}},              // mov [r9+8],r10w: the height
    };
    for (unsigned i = 0; i < sizeof k_uses / sizeof *k_uses; i++)
        if (!d1_module_by_addr(EB + k_uses[i].va) || memcmp((const void*)(EB + k_uses[i].va), k_uses[i].code, k_uses[i].n)) {
            d1_log("[scene] can't be smaller than the display: unexpected code at eboot+0x%x", k_uses[i].va);
            return;
        }
    u16 have[2];
    memcpy(&have[0], (const void*)(EB + SCENE_W), 2);
    memcpy(&have[1], (const void*)(EB + SCENE_H), 2);
    if (have[0] != d1_render_width() || have[1] != d1_render_height()) {
        d1_log("[scene] can't be smaller than the display: the game has %ux%u, not %dx%d", have[0], have[1], d1_render_width(), d1_render_height());
        return;
    }
    g_ready = 1;
}
