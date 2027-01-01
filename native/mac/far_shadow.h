// SPDX-License-Identifier: GPL-2.0-or-later
// Part of draw.c, on Apple only: tiny objects are left out of the far shadow layers.
//
// The game redraws every object of the zone into its two farthest shadow layers, most of the shadow draws of a heavy
// frame. An object whose whole box covers less than a few texels of such a layer (each hundreds of units wide) leaves a
// blot of a shadow at best. D1_SHADOW_MIN_TEXELS: that size, 12 by default, 0 = draw everything.
//
// Only the plain rigid mesh shader is judged: its positions are 16 bit normalized, so the mesh lies within the unit cube,
// placed by the 3x4 matrix in its first constant buffer (64 bytes); the other (160 bytes) starts with the layer's
// view-projection, one vector per column.
#define RIGID_MESH_SHADER 0x4801a271624eb217ull
#define FAR_LAYER_WIDTH 200.0f

static int g_far_turn = 1;
static _Atomic u64 g_far_judged, g_far_left;

static float far_min_texels(void) {
    static float v = -1;
    if (v < 0) { const char* e = getenv("D1_SHADOW_MIN_TEXELS"); v = e && *e ? strtof(e, NULL) : 12; if (!(v >= 0)) v = 0; }
    return g_far_turn ? v : 0;
}
// m: rows of the object's matrix; vp: columns of the layer's.
static int far_too_small(const float m[12], const float vp[16], u32 pitch, float min) {
    if (vp[3] != 0 || vp[7] != 0 || vp[11] != 0 || vp[15] != 1) return 0;  // not a parallel projection
    float s2 = vp[0] * vp[0] + vp[4] * vp[4] + vp[8] * vp[8], half = 0;
    if (!(s2 > 0) || s2 * FAR_LAYER_WIDTH * FAR_LAYER_WIDTH > 4) return 0;
    for (int a = 0; a < 2; a++) {
        float x = 0;
        for (int e = 0; e < 3; e++) x += fabsf(vp[a] * m[e] + vp[4 + a] * m[4 + e] + vp[8 + a] * m[8 + e]);
        if (!(x <= half)) half = x;  // (a matrix that is not a number stays one, and is drawn)
    }
    return half * (float)pitch < min;  // clip space is two units wide
}
static const char* g_far_why;  // why the last one that couldn't be judged wasn't
static int far_no(const char* why) { g_far_why = why; return 0; }
static int far_shadow_skip(const u32* ctx, const u32* sh, const ShaderEnt* vs, const ShaderEnt* ps, const DrawInfo* di) {
    float min = far_min_texels();
    if (!(min > 0) || !vs || vs->hash != RIGID_MESH_SHADER || g_cap_on) return 0;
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
    float m[12], vp[16];
    table_read(object, m, sizeof m);
    table_read(layer, vp, sizeof vp);
    int skip = far_too_small(m, vp, ((ctx[0x016] & 0x7ff) + 1) * 8, min);
    atomic_fetch_add_explicit(&g_far_judged, 1, memory_order_relaxed);
    if (skip) atomic_fetch_add_explicit(&g_far_left, 1, memory_order_relaxed);
    return skip;
}
static void far_shadow_report(void) {
    u64 j = atomic_exchange(&g_far_judged, 0), l = atomic_exchange(&g_far_left, 0);
    if (j) d1_log("[draw] far shadows: %lu of %lu draws left out (under %.0f texels)", l, j, (double)far_min_texels());
    else if (g_far_why) d1_log("[draw] far shadows: none judged: %s", g_far_why);
}
