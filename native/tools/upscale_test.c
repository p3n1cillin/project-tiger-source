// SPDX-License-Identifier: GPL-2.0-or-later
// Upscaling without a game and a graphics card: how a pixel moved between two cameras, the jitter in the projections, and the marks in the
// command stream. The hooks run on memory laid out as build 56578 has it.
#include "../src/d1upscale.c"
static u32 g_small[2];
void d1_scene_want(int h) { (void)h; }
void d1_shot_request(void) {}
int d1_scene_ready(void) { return 1; }
int d1_scene_small(u32* w, u32* h) { *w = g_small[0]; *h = g_small[1]; return g_small[1] != 0; }
static u32 g_frame[2];
int d1_scene_frame(u32* w, u32* h) { *w = g_frame[0]; *h = g_frame[1]; return g_frame[1] != 0; }
static int g_cinematic;
int d1_cinematic_playing(void) { return g_cinematic; }
u8* d1_detour_stack(u64* regs) { return (u8*)(regs + 16) + 128; }

#include <assert.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/mman.h>

D1Settings g_set;
static int g_height = 1080, g_can = 1, g_no4;
int d1_render_height(void) { return g_height; }
int d1_render_width(void) { return g_height * 16 / 9; }
int d1_up_can(int kind) { return kind <= D1_UP_FSR1 || (g_can && kind != D1_UP_METALFX && kind != D1_UP_XESS && !(g_no4 && kind == D1_UP_FSR4)); }
const char* d1_up_name(int kind) { return kind == D1_UP_FSR3 ? "fsr3" : "another"; }
void d1_up_jitter(uint32_t n, uint32_t w, uint32_t W, float out[2]) { (void)w; (void)W; out[0] = n & 1 ? 0.25f : -0.375f; out[1] = n & 1 ? -0.125f : 0.4375f; }
void d1_log(const char* f, ...) { va_list a; va_start(a, f); vprintf(f, a); va_end(a); puts(""); }
int d1_mem_valid(u64 a, u64 n) { (void)n; return a != 0; }
static Module g_mod;
Module* d1_module_by_addr(u64 a) { return a >= EB && a < EB + 0x2800000 ? &g_mod : NULL; }
static struct { u32 va; void (*cb)(u64*, float*); } g_hook[8];
static int g_nhook;
int d1_detour(u64 va, const u8* span, u32 len, void (*cb)(u64*, float*)) { (void)span; (void)len; g_hook[g_nhook].va = (u32)va; g_hook[g_nhook++].cb = cb; return 1; }
static void (*hook(u32 va))(u64*, float*) { for (int i = 0; i < g_nhook; i++) if (g_hook[i].va == va) return g_hook[i].cb; abort(); }

// the game's own arithmetic, as far as it matters here
static void projection(float m[16], float fov, float near, float far) {  // 0x80F730
    float t = tanf(fov / 2), k = far / (near - far);
    memset(m, 0, 64);
    m[0] = 1 / (t * 16 / 9); m[5] = 1 / t; m[10] = k; m[11] = -1; m[14] = near * k;
}
static void camera(float m[16], const float at[3], float yaw, float pitch) {
    float f[3] = {cosf(yaw) * cosf(pitch), sinf(yaw) * cosf(pitch), sinf(pitch)}, r[3] = {sinf(yaw), -cosf(yaw), 0};
    float u[3] = {r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]};
    memset(m, 0, 64);
    for (int i = 0; i < 3; i++) { m[4 * i] = r[i]; m[4 * i + 1] = u[i]; m[4 * i + 2] = -f[i]; }
    for (int j = 0; j < 3; j++) m[12 + j] = -(at[0] * m[j] + at[1] * m[4 + j] + at[2] * m[8 + j]);
    m[15] = 1;
}
static int see(const float v[16], const float p[16], const double w[3], double ndc[3]) {  // the depth turned round, as the GPU has it
    double c[4], q[4];
    for (int j = 0; j < 4; j++) c[j] = w[0] * v[j] + w[1] * v[4 + j] + w[2] * v[8 + j] + v[12 + j];
    for (int j = 0; j < 4; j++) q[j] = c[0] * p[j] + c[1] * p[4 + j] + c[2] * p[8 + j] + c[3] * p[12 + j];
    if (q[3] < 0.2) return 0;
    ndc[0] = q[0] / q[3]; ndc[1] = q[1] / q[3]; ndc[2] = (q[3] - q[2]) / q[3];
    return fabs(ndc[0]) < 1 && fabs(ndc[1]) < 1;
}
static double r01(void) { return rand() / (double)RAND_MAX; }

static void moves(void) {
    int seen = 0;
    double worst = 0;
    for (int n = 0; n < 400; n++) {
        D1UpCam now = {.id = 2, .w = 1280, .h = 720, .ns = 1016000000}, last = {.id = 1, .w = 1280, .h = 720, .ns = 1000000000};
        float at[3] = {(float)(r01() * 600 - 300), (float)(r01() * 600 - 300), (float)(r01() * 60)}, yaw = (float)(r01() * 6), pitch = (float)(r01() - 0.5);
        camera(now.view, at, yaw, pitch);
        for (int i = 0; i < 3; i++) at[i] += (float)(r01() * 0.4 - 0.2);
        camera(last.view, at, yaw + (float)(r01() * 0.2 - 0.1), pitch + (float)(r01() * 0.1 - 0.05));
        projection(now.world, 0.9f, 0.15f, 56000);
        projection(last.world, n & 1 ? 0.9f : 0.8f, 0.15f, 56000);
        projection(now.held, 0.7f, 0.05f, 10);
        projection(last.held, 0.7f, 0.05f, 10);
        D1UpMotion m;
        assert(d1_upscale_motion(&now, &last, &m) && !m.cut);
        // (the far end is what is left of 1 in the matrix, some twenty of a float's smallest steps: 3 percent is as near as it gets)
        assert(fabsf(m.near - 0.15f) < 1e-4f && fabsf(m.far - 56000) < 0.03f * 56000 && fabsf(m.fov - 0.9f) < 1e-4f);
        assert(m.held[0] == 1 && m.held[1] == 1 && m.held[2] == 0 && m.held[3] == 0);
        for (int k = 0; k < 40; k++) {
            double p[3], a[3], b[3], d = pow(10, r01() * 3.3 - 0.3);
            for (int i = 0; i < 3; i++) p[i] = at[i] + d * (r01() * 2 - 1);
            if (!see(now.view, now.world, p, a) || !see(last.view, last.world, p, b)) continue;
            double q[4];
            for (int j = 0; j < 4; j++) q[j] = a[0] * m.world[0][j] + a[1] * m.world[1][j] + a[2] * m.world[2][j] + m.world[3][j];
            double off = fmax(fabs(q[0] / q[3] - b[0]) * 640, fabs(q[1] / q[3] - b[1]) * 360);
            worst = fmax(worst, off);
            seen++;
        }
    }
    printf("%d points, at most %.4f pixels off\n", seen, worst);
    assert(seen > 1000 && worst < 0.1);

    // a cut: another place, another way, much later
    D1UpCam a = {.id = 1, .ns = 1000000000}, b;
    const float home[3] = {10, 20, 3}, away[3] = {40, 20, 3};
    camera(a.view, home, 1, 0);
    projection(a.world, 0.9f, 0.15f, 56000);
    projection(a.held, 0.7f, 0.05f, 10);
    D1UpMotion m;
    b = a; b.ns += 16000000;
    assert(d1_upscale_motion(&b, &a, &m) && !m.cut);
    camera(b.view, away, 1, 0);
    assert(d1_upscale_motion(&b, &a, &m) && m.cut);
    camera(b.view, home, 3, 0);
    assert(d1_upscale_motion(&b, &a, &m) && m.cut);
    b = a; b.ns += 900000000;
    assert(d1_upscale_motion(&b, &a, &m) && m.cut);
    b.world[11] = 0;  // no perspective: a menu's
    assert(!d1_upscale_motion(&b, &a, &m));
}

static void in_the_game(void) {
    void* at = mmap((void*)EB, 0x2800000, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS | MAP_FIXED_NOREPLACE, -1, 0);
#ifdef _WIN32
    if (at != (void*)EB) { puts("the hooks: only where the test can have the game's addresses (Linux)"); return; }
#endif
    assert(at == (void*)EB);
    d1_upscale_boot();
    assert(!d1_upscale_ready());  // other code: nothing is touched
    for (unsigned i = 0; i < sizeof k_sites / sizeof *k_sites; i++) memcpy((void*)(EB + k_sites[i].va), k_sites[i].code, k_sites[i].n);
    d1_upscale_boot();
    assert(d1_upscale_ready() && g_nhook == 4);
    g_set.fsr = 1;
    g_set.upscale = D1_UP_FSR3;

    const float eye[3] = {5, 6, 7};
    float world[16], held[16], view[16];
    projection(world, 0.9f, 0.15f, 56000);
    projection(held, 0.7f, 0.05f, 10);
    camera(view, eye, 0.5f, 0.1f);
    u8 *W = (u8*)(EB + WORLD_VIEW), *H = (u8*)(EB + HELD_VIEW);
    memcpy(W, view, 64); memcpy(W + 0x40, world, 64); memcpy(W + 0x80, world, 64);
    memcpy(H, view, 64); memcpy(H + 0x40, held, 64); memcpy(H + 0x80, world, 64);
    u64 r[80] = {0};
    r[1] = 0x1234560;
    hook(0x814B52)(r, NULL);
    assert(!memcmp(W + 0x40, world, 64) && !memcmp(H + 0x40, held, 64));  // a scene of the display's size: no jitter

    g_small[0] = 1280; g_small[1] = 720;
    hook(0x814B52)(r, NULL);
    float j[16], jh[16];
    memcpy(j, W + 0x40, 64);
    memcpy(jh, H + 0x40, 64);
    assert(!memcmp(W + 0x80, j, 64) && !memcmp(H + 0x80, j, 64));
    // every point moves by the jitter: right by x and down by y, in the scene's pixels
    D1UpCam cam;
    assert(d1_upscale_cam(cam_of(0x1234560), &cam) && cam.w == 1280 && !memcmp(cam.world, world, 64) && !memcmp(cam.held, held, 64) && !memcmp(cam.view, view, 64));
    for (int k = 0; k < 2; k++) {
        double p[3] = {5 + 8 * cos(0.6), 6 + 8 * sin(0.6), 7.3}, a[3], b[3];
        assert(see(view, k ? held : world, p, a) && see(view, k ? jh : j, p, b));
        assert(fabs((b[0] - a[0]) * 640 - cam.jitter[0]) < 1e-3 && fabs((a[1] - b[1]) * 360 - cam.jitter[1]) < 1e-3 && a[2] == b[2]);
    }
    hook(0x814B5D)(r, NULL);
    assert(!memcmp(W + 0x40, world, 64) && !memcmp(W + 0x80, world, 64) && !memcmp(H + 0x40, held, 64) && !memcmp(H + 0x80, world, 64));

    // the marks: a NOP packet at the end of the commands, and none where there is no room
    static _Alignas(16) u8 gfx[0x100], pass[0x1600], view_ctx[0x200];
    static u32 commands[64];
    u64 chip[5] = {(u64)commands, (u64)(commands + 40), (u64)(commands + 4), 0, 0}, chip_at = (u64)chip, a0 = 0x812345600, a1 = 0x855555500, a2 = 0x8AAAAAA00;
    const u64 gfx_at = (u64)gfx;
    memcpy(gfx + GFX_CHIP, &chip_at, 8);
    memcpy(pass + PASS_GFX, &gfx_at, 8);
    memcpy((void*)(EB + SURFACES + 7 * SURFACE + SURFACE_AT), &a0, 8);
    memcpy((void*)(EB + SURFACES + 8 * SURFACE + SURFACE_AT), &a1, 8);
    memcpy((void*)(EB + SURFACES + 9 * SURFACE + SURFACE_AT), &a2, 8);
    const u32 depth = 9;
    memcpy(view_ctx + CTX_DEPTH, &depth, 4);
    r[9] = (u64)pass; r[10] = 0x1234560; r[12] = 7; r[3] = (u64)view_ctx;
    ((u32*)((u8*)(r + 16) + 128))[2] = 8;
    hook(0x80D165)(r, NULL);
    assert(chip[2] == (u64)(commands + 4));  // the frame being built is still one of the display's size
    g_frame[0] = 1536; g_frame[1] = 864;     // and this one has the size before the last change: it is what counts
    hook(0x80D165)(r, NULL);
    const D1UpMark* m = (const D1UpMark*)(commands + 5);
    assert(chip[2] == (u64)(commands + 12) && commands[4] == (0xC0001000u | 6 << 16) && m->size == (1536u << 16 | 864));
    assert(m->magic == D1_UP_MARK && m->what == D1_UP_AA && m->color == a0 >> 8 && m->to == a1 >> 8 && m->depth == a2 >> 8 && m->cam == cam.id);
    const u64 packet = 0x1234560;
    memcpy((void*)(EB + FRAME_PACKET), &packet, 8);
    r[10] = 8; r[13] = 1;
    hook(0x7EE310)(r, NULL);
    m = (const D1UpMark*)(commands + 13);
    assert(m->what == D1_UP_SCALE && m->color == a1 >> 8 && m->cam == cam.id && m->size == (1536u << 16 | 864) && chip[2] == (u64)(commands + 20));
#ifdef __APPLE__
    // a cinematic: no anti-aliasing mark, and the scaling's says that nothing is to be upscaled
    g_cinematic = 1;
    hook(0x80D165)(r, NULL);
    assert(chip[2] == (u64)(commands + 20));
    hook(0x7EE310)(r, NULL);
    m = (const D1UpMark*)(commands + 21);
    assert(m->what == D1_UP_PLAIN && m->color == a1 >> 8 && chip[2] == (u64)(commands + 28));
    g_cinematic = 0;
#endif
    const u64 full = chip[2];
    chip[1] = chip[2] + 8;
    hook(0x7EE310)(r, NULL);
    assert(chip[2] == full);

    // FSR 1 and none at all: no jitter. A graphics card without FSR 4 gets 3.1, one with neither FSR 1
    g_set.upscale = D1_UP_FSR1;
    hook(0x814B52)(r, NULL);
    assert(!memcmp(W + 0x40, world, 64));
    g_set.upscale = D1_UP_FSR4; g_can = 0;
    assert(d1_upscale_kind() == D1_UP_FSR1);
    // FSR 1 can be chosen only there, "off" everywhere
    assert(d1_upscale_offered(D1_UP_OFF) && d1_upscale_offered(D1_UP_FSR1) && !d1_upscale_offered(D1_UP_FSR3) && !d1_upscale_offered(D1_UP_FSR4));
    g_can = 1;
    assert(d1_upscale_kind() == D1_UP_FSR4);
    assert(d1_upscale_offered(D1_UP_OFF) && !d1_upscale_offered(D1_UP_FSR1) && d1_upscale_offered(D1_UP_FSR3) && d1_upscale_offered(D1_UP_FSR4));
    g_no4 = 1;
    assert(d1_upscale_kind() == D1_UP_FSR3);
    assert(!d1_upscale_offered(D1_UP_FSR1) && d1_upscale_offered(D1_UP_FSR3) && !d1_upscale_offered(D1_UP_FSR4));
    g_no4 = 0;
    g_set.fsr = 0;
    assert(d1_upscale_kind() == D1_UP_OFF);
}

int main(void) {
    moves();
    in_the_game();
    puts("upscale_test: PASS");
    return 0;
}
