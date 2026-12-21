// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: keyboard-and-mouse play and the custom field of view (build 56578).
//
// Where the game's code is hooked comes from Project Tiger's findings (d1_native_mouse.cpp,
// d1_video.cpp in their shadPS4 fork); the code is our own.
//
//   menu cursor   0x985D00 mov ebx,[r15+0x210]: runs once a frame while a menu cursor exists,
//                 r15 the UI root, the cursor's position the floats at +0x350 / +0x354. The
//                 mouse's movement is added to it (x the cursor speed).
//   mouse look    0x91C7DC mov [rbp-0x320],rbx: the look update; when r13 is player 0's input
//                 record (eboot+0x273EFE0), the mouse's counts are added to its look rates
//                 (+0x2CC yaw, +0x2D4 pitch), scaled by the frame's time ([rbp-0x2DC]) so one
//                 count turns the camera by the same angle at any frame rate: 0.00025 s of the
//                 stick's full rate per count, x the sensitivity (x the aim multiplier while
//                 aim, control 0, is held: byte +2 of the record).
//   field of view 0x18DCA70: the game's FOV override in degrees (-1: the camera's own). The camera
//                 director only applies it to views whose flag byte +1 bit 7 is clear
//                 (0x8F0304 test, 0x8F0308 jne): with a custom FOV the jne becomes two nops. A
//                 first-person camera writes its own FOV first (scope zoom, sprint widening), so
//                 at 0x8F0300 the camera's value over the game's default FOV (the camera settings'
//                 +0x18, radians) gives the zoom, and the override is the custom FOV x that zoom.
#define _GNU_SOURCE
#include <math.h>
#include <pthread.h>
#include <string.h>
#include <time.h>

#include "d1.h"
#include "settings.h"

#define EB 0x400000ull

static pthread_mutex_t g_mm = PTHREAD_MUTEX_INITIALIZER;
static float g_dx, g_dy;
static u64 g_cursor_ms;  // the last frame the menu cursor update ran
static int g_installed;

static u64 now_ms(void) {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return (u64)t.tv_sec * 1000 + t.tv_nsec / 1000000;
}

void d1_mouse_add(float dx, float dy) {
    pthread_mutex_lock(&g_mm);
    g_dx += dx;
    g_dy += dy;
    pthread_mutex_unlock(&g_mm);
}
static void take(float* dx, float* dy) {
    pthread_mutex_lock(&g_mm);
    *dx = g_dx; *dy = g_dy;
    g_dx = g_dy = 0;
    pthread_mutex_unlock(&g_mm);
}
static void clear(void) { float a, b; take(&a, &b); }

// a menu cursor is up (its update ran within the last 100 ms)
int d1_mouse_menu(void) {
    u64 t = __atomic_load_n(&g_cursor_ms, __ATOMIC_RELAXED);
    return g_installed && t && now_ms() - t < 100;
}

static void on_cursor(u64* r, float* x) {
    (void)x;
    u64 prev = __atomic_exchange_n(&g_cursor_ms, now_ms(), __ATOMIC_RELAXED);
    float dx, dy;
    take(&dx, &dy);
    if (!g_set.mouse || !prev || now_ms() - prev >= 100) return;  // a menu just opened: no stale travel
    if (dx == 0 && dy == 0) return;
    u64 root = r[1];  // r15 (regs: rflags, r15, r14, r13, ...)
    if (!d1_mem_valid(root + 0x350, 8)) return;
    float* xy = (float*)(root + 0x350);
    float nx = xy[0] + dx * g_set.cursor_sens, ny = xy[1] + dy * g_set.cursor_sens;
    if (isfinite(nx) && isfinite(ny)) { xy[0] = nx; xy[1] = ny; }
}

static void on_look(u64* r, float* x) {
    (void)x;
    u64 r13 = r[3], rbp = r[11];
    if (r13 != EB + 0x273EFE0) return;
    if (!g_set.mouse || d1_mouse_menu()) { clear(); return; }
    float dt;
    memcpy(&dt, (void*)(rbp - 0x2DC), 4);
    if (!(dt > 0.0001f && dt <= 0.25f)) return;  // the counts wait for the next frame
    float dx, dy;
    take(&dx, &dy);
    if (dx == 0 && dy == 0) return;  // an idle mouse leaves the stick's look alone
    const float lim = 16384;
    if (dx > lim) dx = lim;
    if (dx < -lim) dx = -lim;
    if (dy > lim) dy = lim;
    if (dy < -lim) dy = -lim;
    int aiming = ((u8*)r13)[2] != 0;
    float sens = g_set.look_sens * (aiming ? g_set.ads_mult : 1.0f);
    float gain = 0.00025f * sens / dt;
    float* yaw = (float*)(r13 + 0x2CC);
    float* pitch = (float*)(r13 + 0x2D4);
    float ny = *yaw - dx * gain, np = *pitch + (g_set.invert_y ? -dy : dy) * gain;
    if (isfinite(ny) && isfinite(np)) { *yaw = ny; *pitch = np; }
}

// ---- field of view ----
static int g_fov_ok;
static float g_last_written = -1, g_last_ratio = 1, g_last_default;
static int g_unflagged;
static const u8 k_jne[2] = {0x75, 0x2B}, k_nops[2] = {0x90, 0x90};
static int g_jne_nopped;

// the camera settings object, found the way the game's 0x526F80 does
static const u8* camera_settings(void) {
    s32 h;
    memcpy(&h, (void*)(EB + 0x26B0A28), 4);
    if (h == -1) return (const u8*)(EB + 0x26B0800);
    s32 hi = h >> 13;
    u32 bucket = (((u32)hi >> 18) | 0x3FF) & (u32)hi;
    u64 idx = (u64)bucket << 6, reg_ptr, reg, pool, raw;
    s32 mask;
    u32 stride;
    memcpy(&reg_ptr, (void*)(EB + 0x1A238A0), 8);
    if (!d1_mem_valid(reg_ptr, 8)) return NULL;
    memcpy(&reg, (void*)reg_ptr, 8);
    if (!d1_mem_valid(reg + 0x10 + idx, 0x28)) return NULL;
    memcpy(&pool, (void*)(reg + 0x10 + idx), 8);
    memcpy(&stride, (void*)(reg + 0x30 + idx), 4);
    memcpy(&mask, (void*)(reg + 0x34 + idx), 4);
    u32 at = (u32)(h & 0x1FFF) * stride;
    if (!d1_mem_valid(pool + 8 + at, 8)) return NULL;
    memcpy(&raw, (void*)(pool + 8 + at), 8);
    u64 addr = pool + at - ((u64)(s64)mask & raw);
    return d1_mem_valid(addr, 0x20) ? (const u8*)addr : NULL;
}

static void fov_jne(int nop) {
    u8* at = (u8*)(EB + 0x8F0308);
    if (nop && !g_jne_nopped && !memcmp(at, k_jne, 2)) { d1_code_poke((u64)at, k_nops, 2); g_jne_nopped = 1; }
    if (!nop && g_jne_nopped) { d1_code_poke((u64)at, k_jne, 2); g_jne_nopped = 0; }
}

static void on_fov(u64* r, float* x) {
    (void)x;
    float custom = g_set.fov;
    float* slot = (float*)(EB + 0x18DCA70);
    if (custom <= 0) {
        if (g_jne_nopped) { fov_jne(0); *slot = -1; g_last_written = -1; g_last_ratio = 1; }
        return;
    }
    fov_jne(1);
    u64 r13 = r[3], view;
    memcpy(&view, (void*)(r13 + 8), 8);
    float ratio = g_last_ratio;
    if (view && d1_mem_valid(view, 0x34) && (((u8*)view)[1] & 0x80)) {
        const u8* cs = camera_settings();
        float def = cs ? *(const float*)(cs + 0x18) : g_last_default;
        if (cs && isfinite(def) && def > 0) g_last_default = def;
        if (!(def > 0)) return;
        float v = *(float*)(view + 0x30);
        int own = fabsf(v - g_last_written) <= fmaxf(1e-5f, g_last_written * 1e-4f);
        if (!own && isfinite(v) && v > 0) {
            ratio = v / def;
            if (ratio < 0.05f) ratio = 0.05f;
            if (ratio > 2) ratio = 2;
        }
        g_unflagged = 0;
    } else if (++g_unflagged >= 10) {
        // no first-person camera (character creation, cutscenes, the sparrow): the game's own FOV
        g_last_ratio = 1;
        g_last_written = -1;
        *slot = -1;
        return;
    }
    g_last_ratio = ratio;
    g_last_written = custom * ratio * 0.017453292f;
    *slot = custom * ratio;
}

void d1_mouse_install(void) {
    static const u8 s_cursor[7] = {0x41, 0x8B, 0x9F, 0x10, 0x02, 0x00, 0x00};
    static const u8 s_look[7] = {0x48, 0x89, 0x9D, 0xE0, 0xFC, 0xFF, 0xFF};
    static const u8 s_fov[8] = {0x49, 0x8B, 0x45, 0x08, 0xF6, 0x40, 0x01, 0x80};
    int c = d1_detour(0x985D00, s_cursor, 7, on_cursor);
    int l = d1_detour(0x91C7DC, s_look, 7, on_look);
    g_installed = c && l;
    g_fov_ok = !memcmp((void*)(EB + 0x8F0308), k_jne, 2) && d1_detour(0x8F0300, s_fov, 8, on_fov);
    d1_log("[mouse] menu cursor %s, mouse look %s, custom field of view %s", c ? "on" : "NOT FOUND", l ? "on" : "NOT FOUND",
           g_fov_ok ? "available" : "NOT FOUND");
}
int d1_fov_available(void) { return g_fov_ok; }
