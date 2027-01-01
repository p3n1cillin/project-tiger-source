// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: the game's side of upscaling a smaller scene (d1scene.c). Build 56578.
//
// The renderer puts its own upscaling in the place of the game's scaling pass, 0x7EE310. It is told where in the command stream by two marks, NOP
// packets the graphics chip would skip:
//   0x80D165   before the anti-aliasing: a temporal upscaler does that itself, and better from the picture without it.
//   0x7EE310   before the scaling.
//
// The jitter: 0x814B52 has every matrix of the frame, and hands them out to the views next (0x7E9580). The world's projection and the weapon's get
// it. Shadow maps have their own, without. After that (0x814B5D) it is taken out of the world's again: the interface puts names and way points on the
// screen with it, and they would tremble.
#include "d1upscale.h"

#include <math.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#include "settings.h"
#include "upscale.h"

#define EB D1_EBOOT
static int g_hooked;
int d1_upscale_ready(void) { return g_hooked; }
enum {
    WORLD_VIEW = 0x26F1360, HELD_VIEW = 0x26EFD50, VIEW_PROJ = 0x40, VIEW_PROJ2 = 0x80,
    SURFACES = 0x26F2398, SURFACE = 0xE0, SURFACE_MOST = 0x5420 / 0xE0, SURFACE_AT = 0x58, PASS_GFX = 0x15C0, GFX_CHIP = 0x50, CTX_DEPTH = 0x134, FRAME_PACKET = 0x26E43D8
};

// ---- cameras ----
enum { CAMS = 16 };
static pthread_mutex_t g_m = PTHREAD_MUTEX_INITIALIZER;
static struct { D1UpCam cam; u64 packet; } g_cams[CAMS];
static u32 g_id;
int d1_upscale_cam(u32 id, D1UpCam* out) {
    pthread_mutex_lock(&g_m);
    int ok = id && g_cams[id % CAMS].cam.id == id;
    if (ok) *out = g_cams[id % CAMS].cam;
    pthread_mutex_unlock(&g_m);
    return ok;
}
static u32 cam_of(u64 packet) {
    u32 id = 0;
    pthread_mutex_lock(&g_m);
    for (int i = 0; i < CAMS; i++) if (g_cams[i].packet == packet && g_cams[i].cam.id > id) id = g_cams[i].cam.id;
    pthread_mutex_unlock(&g_m);
    return id;
}
static u64 up_now(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (u64)ts.tv_sec * 1000000000ull + (u64)ts.tv_nsec;
}

// A projection as the game makes them: x' = m0 x + m8 z, y' = m5 y + m9 z, z' = m10 z + m14, w' = -z
static int is_projection(const float m[16]) {
    return m[1] == 0 && m[2] == 0 && m[3] == 0 && m[4] == 0 && m[6] == 0 && m[7] == 0 && m[11] == -1 && m[12] == 0 && m[13] == 0 && m[15] == 0 &&
           m[0] > 0.01f && m[5] > 0.01f && m[0] < 1000 && m[5] < 1000 && m[14] != 0 && isfinite(m[14]) && isfinite(m[8]) && isfinite(m[9]);
}
// The picture moves by x to the right and y down, in its own pixels
static void shift(float m[16], const float px[2], u32 w, u32 h) {
    m[8] -= 2 * px[0] / (float)w;
    m[9] += 2 * px[1] / (float)h;
}

int d1_upscale_kind(void) {
    // what was chosen, or the next that runs on this card
    static const int next[D1_UP_KINDS] = {[D1_UP_XESS] = D1_UP_FSR4, [D1_UP_FSR4] = D1_UP_FSR3, [D1_UP_FSR3] = D1_UP_METALFX, [D1_UP_METALFX] = D1_UP_FSR1, [D1_UP_FSR1] = D1_UP_FSR1};
    int k = g_set.fsr ? g_set.upscale : D1_UP_OFF;
    while (k > D1_UP_FSR1 && !d1_up_can(k)) k = next[k];
    return k;
}
// What a player can choose: only what runs on this card, and FSR 1 only where nothing newer does
int d1_upscale_offered(int kind) {
    if (d1_up_temporal(kind) && !g_hooked) return 0;
    if (kind == D1_UP_FSR1 && (d1_up_can(D1_UP_METALFX) || (g_hooked && (d1_up_can(D1_UP_FSR3) || d1_up_can(D1_UP_FSR4) || d1_up_can(D1_UP_XESS))))) return 0;
    return d1_up_can(kind);
}
static int jittered(void) { return g_hooked && d1_up_temporal(d1_upscale_kind()); }
static __thread struct { float world[16], held[16]; int on, second[2]; } tl_was;  // the projections as the game made them
static void put_projection(u64 view, const float m[16], int second) {
    memcpy((void*)(view + VIEW_PROJ), m, 64);
    if (second) memcpy((void*)(view + VIEW_PROJ2), m, 64);
}
// Films go without upscaling on the Mac only; Windows and Linux upscale them like everything else
static int plain_film(void) {
#ifdef __APPLE__
    return d1_cinematic_playing();
#else
    return 0;
#endif
}
// 0x814B52: r15 = the packet
static void on_views(u64* r, float* x) {
    (void)x;
    u32 w, h;
    tl_was.on = 0;
    if (!d1_scene_small(&w, &h) || !jittered() || plain_film()) return;  // (moved without the upscaling, the picture would shake)
    const u64 world = EB + WORLD_VIEW, held = EB + HELD_VIEW;
    memcpy(tl_was.world, (const void*)(world + VIEW_PROJ), 64);
    memcpy(tl_was.held, (const void*)(held + VIEW_PROJ), 64);
    if (!is_projection(tl_was.world) || !is_projection(tl_was.held)) return;  // a menu's view, or none: nothing to upscale over time
    tl_was.second[0] = !memcmp((const void*)(world + VIEW_PROJ2), tl_was.world, 64);
    tl_was.second[1] = !memcmp((const void*)(held + VIEW_PROJ2), tl_was.world, 64);
    pthread_mutex_lock(&g_m);
    u32 id = ++g_id ? g_id : ++g_id;
    typeof(g_cams[0])* c = &g_cams[id % CAMS];
    c->packet = r[1];
    c->cam = (D1UpCam){.id = id, .w = w, .h = h, .ns = up_now()};
    memcpy(c->cam.view, (const void*)world, 64);
    memcpy(c->cam.world, tl_was.world, 64);
    memcpy(c->cam.held, tl_was.held, 64);
    d1_up_jitter(id, w, (u32)d1_render_width(), c->cam.jitter);
    float px[2] = {c->cam.jitter[0], c->cam.jitter[1]}, m[16];
    pthread_mutex_unlock(&g_m);
    memcpy(m, tl_was.world, 64);
    shift(m, px, w, h);
    put_projection(world, m, tl_was.second[0]);
    if (tl_was.second[1]) memcpy((void*)(held + VIEW_PROJ2), m, 64);  // (behind the held things' own lies the world's)
    memcpy(m, tl_was.held, 64);
    shift(m, px, w, h);
    put_projection(held, m, 0);
    tl_was.on = 1;
}
// 0x814B5D: the views have their copies
static void on_views_done(u64* r, float* x) {
    (void)r; (void)x;
    if (!tl_was.on) return;
    tl_was.on = 0;
    put_projection(EB + WORLD_VIEW, tl_was.world, tl_was.second[0]);
    if (tl_was.second[1]) memcpy((void*)(EB + HELD_VIEW + VIEW_PROJ2), tl_was.world, 64);
    put_projection(EB + HELD_VIEW, tl_was.held, 0);
}

// ---- marks ----
static u32 surface(u32 s) {  // its address >> 8, 0: none
    u64 at;
    if (!s || s >= SURFACE_MOST) return 0;
    memcpy(&at, (const void*)(EB + SURFACES + s * (u64)SURFACE + SURFACE_AT), 8);
    return at & 0xFF || at >> 40 ? 0 : (u32)(at >> 8);
}
// Into the commands of a pass (its graphics context is at +0x15C0, and that one's stream at +0x50: 0x7EE371, 0x7DE42C), the way the game's own code
// does it (0xF80365): from [0], to [1], here [2], and a function that makes room
static void mark(u64 pass, const D1UpMark* m) {
    _Static_assert(sizeof *m == D1_UP_MARK_WORDS * 4, "a mark is what the packet holds");
    u64 at, gfx;
    if (!d1_mem_valid(pass + PASS_GFX, 8)) return;
    memcpy(&gfx, (const void*)(pass + PASS_GFX), 8);
    if (!gfx || !d1_mem_valid(gfx + GFX_CHIP, 8)) return;
    memcpy(&at, (const void*)(gfx + GFX_CHIP), 8);
    if (!at || (at & 7) || !d1_mem_valid(at, 40)) return;
    u64* c = (u64*)at;
    const u32 n = D1_UP_MARK_WORDS + 1;
    if (c[2] > c[1] || c[1] - c[2] > 1ull << 32 || (c[2] & 3)) return;
    if ((c[1] - c[2]) / 4 < n) {
        PS4_SYSV_ABI u8 (*room)(u64*, u32, u64) = (void*)c[3];
        if (!d1_module_by_addr(c[3]) || !D1_GAME(u8, room, c, n, c[4]) || (c[1] - c[2]) / 4 < n) return;
    }
    u32* p = (u32*)c[2];
    p[0] = 0xC0000000u | (D1_UP_MARK_WORDS - 1) << 16 | 0x10 << 8;
    memcpy(p + 1, m, sizeof *m);
    c[2] += n * 4;
}
// 0x80D165: rbx = the finished scene's surface, [rsp+8] = where the anti-aliasing puts it, r13 = the view's drawing, rdi = the pass, rsi = the packet
static void on_aa(u64* r, float* x) {
    (void)x;
    u32 w, h, depth;
    if (!g_hooked || plain_film() || !d1_scene_frame(&w, &h)) return;
    const u32* stack = (const u32*)d1_detour_stack(r);
    memcpy(&depth, (const void*)(r[3] + CTX_DEPTH), 4);
    D1UpMark m = {D1_UP_MARK, D1_UP_AA, surface((u32)r[12]), surface(stack[2]), surface(depth), cam_of(r[10]), w << 16 | h};
    if (m.color && m.to) mark(r[9], &m);
}
// 0x7EE310: rdi = the pass, esi = from, edx = to
static void on_scale(u64* r, float* x) {
    (void)x;
    u32 w, h;
    u64 packet;
    if (!g_hooked || !d1_scene_frame(&w, &h)) return;
    memcpy(&packet, (const void*)(EB + FRAME_PACKET), 8);
    // (a cinematic still needs its mark: without one the last picture stays in place of whatever comes to its memory)
    D1UpMark m = {D1_UP_MARK, plain_film() ? D1_UP_PLAIN : D1_UP_SCALE, surface((u32)r[10]), surface((u32)r[13]), 0, cam_of(packet), w << 16 | h};
    if (m.color) mark(r[9], &m);
}

typedef struct { u32 va; u8 n, code[9]; void (*hook)(u64*, float*); } Site;  // no hook: only looked at
static const Site k_sites[] = {
    {0x814B58, 5, {0xE8, 0x23, 0x4A, 0xFD, 0xFF}, NULL},                             // call 0x7E9580
    {0x80D16D, 5, {0xE8, 0x9E, 0x5E, 0x06, 0x00}, NULL},                             // call 0x873010
    {0x7EE371, 7, {0x49, 0x8B, 0xBE, 0xC0, 0x15, 0x00, 0x00}, NULL},                 // mov rdi,[pass+0x15C0]
    {0x7DE42C, 4, {0x48, 0x8B, 0x7F, 0x50}, NULL},                                   // mov rdi,[gfx+0x50]
    {0x814B52, 6, {0x4C, 0x89, 0xFF, 0x4C, 0x89, 0xF1}, on_views},                   // mov rdi,r15; mov rcx,r14
    {0x814B5D, 8, {0x49, 0x8B, 0x04, 0x24, 0x48, 0x3B, 0x45, 0xD8}, on_views_done},  // mov rax,[r12]; cmp rax,[rbp-0x28]
    {0x80D165, 8, {0x4C, 0x8D, 0x84, 0x24, 0x60, 0x04, 0x00, 0x00}, on_aa},          // lea r8,[rsp+0x460]
    {0x7EE310, 6, {0x55, 0x48, 0x89, 0xE5, 0x41, 0x57}, on_scale},                   // push rbp; mov rbp,rsp; push r15
};

void d1_upscale_boot(void) {
    const unsigned n = sizeof k_sites / sizeof *k_sites;
    if (!d1_scene_ready()) return;
    for (unsigned i = 0; i < n; i++)
        if (!d1_module_by_addr(EB + k_sites[i].va) || memcmp((const void*)(EB + k_sites[i].va), k_sites[i].code, k_sites[i].n)) {
            d1_log("[up] off: unexpected code at eboot+0x%x. The game scales a smaller scene itself", k_sites[i].va);
            return;
        }
    int ok = 1;
    for (unsigned i = 0; i < n; i++)
        if (k_sites[i].hook) ok &= d1_detour(k_sites[i].va, k_sites[i].code, k_sites[i].n, k_sites[i].hook);
    g_hooked = ok;  // (without all of them the ones there are do nothing)
    if (!ok) d1_log("[up] off: the game's code can't be hooked. The game scales a smaller scene itself");
}

// ---- how things moved ----
typedef struct { double m[4][4]; } M4;
static M4 mul(const M4* a, const M4* b) {
    M4 r;
    for (int i = 0; i < 4; i++)
        for (int j = 0; j < 4; j++) {
            r.m[i][j] = 0;
            for (int k = 0; k < 4; k++) r.m[i][j] += a->m[i][k] * b->m[k][j];
        }
    return r;
}
static M4 from(const float f[16]) {
    M4 r;
    for (int i = 0; i < 16; i++) r.m[i / 4][i % 4] = f[i];
    return r;
}
// The camera's three axes are at right angles and one long; its place comes out of the fourth row
static int is_view(const M4* v) {
    for (int i = 0; i < 3; i++)
        for (int j = i; j < 3; j++) {
            double s = v->m[0][i] * v->m[0][j] + v->m[1][i] * v->m[1][j] + v->m[2][i] * v->m[2][j];
            if (!(fabs(s - (i == j)) < 1e-2)) return 0;
        }
    return fabs(v->m[0][3]) < 1e-6 && fabs(v->m[1][3]) < 1e-6 && fabs(v->m[2][3]) < 1e-6 && fabs(v->m[3][3] - 1) < 1e-6;
}
static void place(const M4* v, double at[3]) {
    for (int i = 0; i < 3; i++) at[i] = -(v->m[3][0] * v->m[i][0] + v->m[3][1] * v->m[i][1] + v->m[3][2] * v->m[i][2]);
}
int d1_upscale_motion(const D1UpCam* now, const D1UpCam* last, D1UpMotion* out) {
    memset(out, 0, sizeof *out);
    M4 v = from(now->view), o = from(last->view);
    const float *p = now->world, *q = last->world;
    if (!is_projection(p) || !is_projection(q) || !is_projection(now->held) || !is_projection(last->held) || !is_view(&v) || !is_view(&o)) return 0;
    // The depth buffer has z' = w' - (c z + d), turned round (0x81338D), with w' = -z: a value of D means z = d / (D - 1 - c)... so of (x', y', D, 1) times
    // w' the camera's x, y, z and 1 are plain sums, and no matrix has to be inverted. All of it over w'.
    double c = -1 - (double)p[10], d = -(double)p[14];  // turned round: z' = c z + d
    M4 in = {{{1.0 / p[0], 0, 0, 0}, {0, 1.0 / p[5], 0, 0}, {0, 0, 0, 1.0 / d}, {(double)p[8] / p[0], (double)p[9] / p[5], -1, c / d}}};
    // From this camera's axes to the last one's: by the places' difference, for far from the world's origin the two places alone are large numbers
    M4 step = {0};
    double a[3], b[3];
    place(&v, a);
    place(&o, b);
    for (int i = 0; i < 3; i++)
        for (int j = 0; j < 3; j++) {
            for (int k = 0; k < 3; k++) step.m[i][j] += v.m[k][i] * o.m[k][j];
            step.m[3][j] += (a[i] - b[i]) * o.m[i][j];
        }
    step.m[3][3] = 1;
    M4 to = {{{q[0], 0, 0, 0}, {0, q[5], 0, 0}, {q[8], q[9], 0, -1}, {0, 0, 0, 0}}};
    M4 m = mul(&in, &step);
    m = mul(&m, &to);
    for (int i = 0; i < 4; i++)
        for (int j = 0; j < 4; j++) out->world[i][j] = (float)m.m[i][j];
    out->held[0] = last->held[0] / now->held[0];
    out->held[1] = last->held[5] / now->held[5];
    out->held[2] = now->held[8] * out->held[0] - last->held[8];
    out->held[3] = now->held[9] * out->held[1] - last->held[9];
    out->near = (float)(p[14] / p[10]);
    out->far = fabs(p[10] + 1.0) > 1e-9 ? (float)(p[14] / (p[10] + 1.0)) : 0;
    if (!(out->near > 0)) return 0;
    if (!(out->far > out->near)) out->far = 0;
    out->fov = 2 * atanf(1 / p[5]);
    double gone = 0, facing = v.m[0][2] * o.m[0][2] + v.m[1][2] * o.m[1][2] + v.m[2][2] * o.m[2][2];
    for (int i = 0; i < 3; i++) gone += (a[i] - b[i]) * (a[i] - b[i]);
    // Further than anyone goes in a frame, or facing elsewhere: another camera. A quick turn of the player's own leaves little to reuse either.
    out->cut = gone > 9 || facing < 0.5 || now->ns - last->ns > 500000000ull || p[5] > 1.5f * q[5] || q[5] > 1.5f * p[5];
    return 1;
}
