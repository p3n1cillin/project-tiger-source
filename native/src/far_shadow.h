// SPDX-License-Identifier: GPL-2.0-or-later
// Part of draw.c: shadow draws that change nothing, or next to nothing, are left out before any work is done for them.
//
// The game draws every object of the zone into each of its shadow layers, most of the draws of a frame outdoors.
// An object that touches no texel of a layer is always left out. F10 > Video > Distant shadows (or
// D1_SHADOW_MIN_TEXELS=N; 0: none) also leaves out those under 12 texels in the far layers, each hundreds of units
// wide: a blot of a shadow at best.
//
// Only the plain rigid mesh shader is judged: its positions are 16 bit normalized, so the mesh lies within the unit cube,
// placed by the 3x4 matrix in its first constant buffer (64 bytes); the other (160 bytes) starts with the layer's
// view-projection, one vector per column.
#define RIGID_MESH_SHADER 0x4801a271624eb217ull
#include "settings.h"
#include "shadow_box.h"

static int g_far_turn = 1;
static _Atomic u64 g_far_judged, g_far_missed, g_far_left;

static float far_min_texels(void) {
    static float v = -2;
    if (v == -2) { const char* e = getenv("D1_SHADOW_MIN_TEXELS"); v = e && *e ? strtof(e, NULL) : -1; if (e && *e && !(v >= 0)) v = 0; }
    return v >= 0 ? v : g_set.shadow_detail ? 0 : 12;
}
static const char* g_far_why;  // why the last one that couldn't be judged wasn't
static int far_no(const char* why) { g_far_why = why; return 0; }
// A plain rigid mesh drawn into a depth buffer alone: its matrix and the layer's. 0: not one, or not known to be.
static int shadow_mesh(const u32* ctx, const u32* sh, const ShaderEnt* vs, const ShaderEnt* ps, const DrawInfo* di, float m[12], float vp[16]) {
    if (!vs || vs->hash != RIGID_MESH_SHADER || g_cap_on) return 0;
    if ((ctx[0x202] >> 4 & 7) != 0)
        for (int i = 0; i < 8; i++)  // as draw_execute_inner finds the colour targets
            if ((ctx[0x08E] >> (i * 4) & 0xf) && (ctx[0x318 + i * 0xf + 4] >> 2 & 0x1f) && ctx[0x318 + i * 0xf]) return 0;
    if (di->instances > 1) return far_no("several instances");
    if ((ctx[0] & 3) || !(ctx[0x010] & 3)) return far_no("a clear, or no depth");
    if (ps && (ps->kills || ps->writes_depth || ps->status != ST_OK)) return far_no("its pixel shader matters");
    const u32* user = &sh[0x4C];
    u64 object = 0, layer = 0;
    int plain = 0;
    for (int i = 0; i < 13 + vs->nvsh; i++) {
        u32 v[4];
        if (i < 13) {
            if (!(vs->user_vsharp_mask >> i & 1)) continue;
            memcpy(v, &user[i], 16);
        } else {
            u32 at = vs->vsh[i - 13];
            const GcnFlat* f = NULL;
            for (int k = 0; k < vs->nflat && !f; k++)
                if (vs->flat[k].at <= at && at + 4 <= (u32)vs->flat[k].at + vs->flat[k].dwords) f = &vs->flat[k];
            if (!f || f->ref.nlevels < 1 || f->ref.user < 0) return far_no("a descriptor loaded in parts");
            u64 p = user[f->ref.user] | (u64)(user[f->ref.user + 1] & 0xff) << 32;
            for (int l = 0; l + 1 < f->ref.nlevels; l++) {
                u64 a = p + f->ref.offs[l], pv = 0;
                if (!d1_mem_valid(a, 8)) return far_no("a table that isn't there");
                table_read(a, &pv, 8);
                p = pv & 0xffffffffffull;
            }
            p += f->ref.offs[f->ref.nlevels - 1] + (at - f->at) * 4ull;
            if (!d1_mem_valid(p, 16)) return far_no("a table that isn't there");
            table_read(p, v, 16);
        }
        u64 base = v[0] | (u64)(v[1] & 0xffff) << 32, stride = v[1] >> 16 & 0x3fff, size = (u64)v[2] * (stride ? stride : 1);
        if (size == 64 && !object) object = base;
        else if (size == 160 && !layer) layer = base;
        else if ((v[3] >> 15 & 15) == 12 && (v[3] >> 12 & 7) == 1) plain = 1;  // the positions: 16_16_16_16 SNORM
    }
    if (!object || !layer || !plain || !d1_mem_valid(object, 48) || !d1_mem_valid(layer, 64)) {
        static int said;
        if (!said++) d1_log("[draw] far shadows: object %d, layer %d, positions %d; %d descriptors in tables, user mask %x", !!object, !!layer, plain, vs->nvsh, vs->user_vsharp_mask);
        return far_no("its buffers aren't the ones known");
    }
    table_read(object, m, 48);
    table_read(layer, vp, 64);
    return 1;
}
static int far_shadow_skip(const u32* ctx, const u32* sh, const ShaderEnt* vs, const ShaderEnt* ps, const DrawInfo* di) {
    float m[12], vp[16];
    if (!g_far_turn || !shadow_mesh(ctx, sh, vs, ps, di, m, vp)) return 0;
    int miss = (ctx[0x206] & 15) == 15 && shadow_misses(m, vp, (float[2]){f32(ctx[0x10F]), f32(ctx[0x111])}, (float[2]){f32(ctx[0x110]), f32(ctx[0x112])});
    int tiny = !miss && far_too_small(m, vp, ((ctx[0x016] & 0x7ff) + 1) * 8, far_min_texels());
    g_far_judged++; g_far_missed += miss; g_far_left += tiny;
    return miss | tiny;
}
static void far_shadow_report(void) {
    u64 j = atomic_exchange(&g_far_judged, 0), a = atomic_exchange(&g_far_missed, 0), l = atomic_exchange(&g_far_left, 0);
    if (j) d1_log("[draw] shadows: of %lu plain meshes %lu would touch no texel and %lu were under %.0f texels of a far layer: left out", j, a, l, (double)far_min_texels());
    else if (g_far_why) d1_log("[draw] shadows: no mesh judged: %s", g_far_why);
}
