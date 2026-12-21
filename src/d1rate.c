// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: Destiny's frame rate (build 56578).
//
// The PS4 game simulates 30 ticks a second. The 60 Hz client patch (in the lab-orbit patch file)
// raises the engine's time control to 60, and with D1_FPS=N this file sets any rate from 30 to
// 240 at boot instead. Facts about the executable come from the D1 Reimagined research notes
// (the project's 56578 frame-rate notes) and the Project Tiger shadPS4 fork's findings
// (d1_frame_rate.cpp, d1_recoil.cpp); the code here is our own.
//
//   time control   0x592A03 period (f32 ms, 1001/N), 0x592A17 rate (u32 N), 0x592A21 step
//                  (f32 ms, 1000/N): immediates the clock is set up from
//   override byte  0x18DCAA4: 1 = one tick per frame (game speed follows the frame rate);
//                  0 = the engine's accumulator ticks by wall time
//   outer cadence  0x594A3B add rcx,[rsi+8] (the present deadline, the table's period); the 60 Hz
//                  patch reads +0x28 instead, which stays 16,683 us and caps any rate at 60
//   cadence table  *0x26BCD08: +0x08 period us (1001000/N), +0x38 rate, +0x40 step us (1000000/N)
//   engine clock   *0x26BC880: +0x04 ticks a second, +0x08 tick length s, +0x0C tick count
//
// Rules the game counts in 30 Hz ticks, scaled to the clock's ticks a second:
//   recoil         0x900BA2: the kick scales by dt / tick with strengths per 30 Hz tick, so at
//                  60 recoil doubled; it now scales by dt x 30 (the same at the stock clock)
//   jump           the hold boost (0x6F58A0) counts ticks held up to 15 and arms a 10-tick
//                  buffer; at 60 a 100-200 ms press jumped 15-19% higher than on PS4
//   ground window  0x4DABCB / 0x4DAC1B (<= 4 ticks after leaving the ground), 0x4D3D61 (starts 16)
//   weapons        0x6FEF7D: whole-tick shot intervals at rates that are not multiples of 30
//
// D1_FPS=N        frame rate 30..240 (default: what the patch file sets, 60 with the 60 Hz patch)
// D1_FPS_GUARD    1: when the engine can't simulate the rate (game time below real time), lower
//                 it to what it achieves and try higher again later. Default on above 60.
// D1_RATE_RULES=0 leaves the recoil, jump, ground-window and weapon rules alone.
// D1_FLIP_IMMEDIATE=0 presents on a 60 Hz timer as before, instead of as each frame arrives.
#define _GNU_SOURCE
#include <math.h>
#include <pthread.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

#include "d1.h"
#include "settings.h"

#define EB 0x400000ull
#define CADENCE_PTR 0x26BCD08
#define CLOCK_PTR 0x26BC880

static int g_boot_rate, g_target, g_guard, g_rules, g_immediate = -1;
static float g_stat_tps, g_stat_speed;

int d1_flip_immediate(void) {
    if (g_immediate < 0) {
        const char* e = getenv("D1_FLIP_IMMEDIATE");
        g_immediate = !(e && *e == '0');
    }
    return g_immediate;
}

static int code_is(u64 va, const u8* b, u32 n) { return d1_module_by_addr(EB + va) && !memcmp((void*)(EB + va), b, n); }

// guest pointers held in the eboot's data
static u64 gptr(u64 va, u64 span) {
    u64 p;
    memcpy(&p, (void*)(EB + va), 8);
    return p && d1_mem_valid(p, span) ? p : 0;
}
static u32 clock_rate(void) {
    u64 c = gptr(CLOCK_PTR, 0x10);
    return c ? *(volatile u32*)(c + 4) : 0;
}

// ------------------------------------------------------------------------------------------
// the 30 Hz rules
static float step_scale(void) {  // 30 / ticks a second
    u32 n = clock_rate();
    return n ? 30.0f / (float)n : 1.0f;
}
static s32 ticks_for(s32 at30, float step) { return (s32)lroundf((float)at30 / step); }

// jump: t = ticks held / 15, taken at the 30 Hz tick the moment falls in
static void jump_time(u64* r, float* x) {
    (void)r;
    x[1 * 8] = floorf(x[1 * 8] * 15.0f * step_scale() + 1e-3f) / 15.0f;
}
// ticks held: min(held, 15 x N/30)
static void jump_count(u64* r, float* x) {
    (void)x;
    s32 held = (s32)r[15];
    s32 cap = ticks_for(15, step_scale());
    r[14] = (u32)(held < cap ? held : cap);
}
// a fresh press arms 10 x N/30 ticks
static void jump_buffer(u64* r, float* x) {
    (void)x;
    u64 c = r[12];
    if (*(u8*)(c + 0x1BC) == 0 && *(s32*)(c + 0x1B8) == 10) *(s32*)(c + 0x1B8) = ticks_for(10, step_scale());
}
// takeoff: keep the 30 Hz integrator's first half-step, g x (1/30 - 1/N) / 2
static __thread int t_takeoff;
static void jump_takeoff(u64* r, float* x) {
    (void)r;
    u32 n = clock_rate();
    u64 g = gptr(0x2647D10, 0x14);
    if (n > 30 && g) {
        float gs = *(float*)(g + 0x10), gv = *(float*)g * sqrtf(gs);
        if (isfinite(gv) && gv >= 0) x[0] += gv * (1.0f / 30.0f - 1.0f / (float)n) * 0.5f;
    }
    t_takeoff = 1;
}
// held boost: only on the first subtick of each 30 Hz tick
static void jump_store(u64* r, float* x) {
    if (t_takeoff) { t_takeoff = 0; return; }
    u32 n = clock_rate();
    s32 held = *(s32*)(r[3] + 0x1C0);
    if (n > 30 && held > 0 && (u64)held * 30 / n == (u64)(held - 1) * 30 / n) x[0] = 0;
}
// weapons: an interval of whole PS4 ticks, rounded at burst boundaries at rates not a multiple of 30
static void weapon_gate(u64* r, float* x) {
    u32 rate = clock_rate();
    if (rate <= 30 || rate % 30 == 0) return;
    s32 shots = *(s32*)(r[12] + 0x1440);
    float iv = x[1 * 8];
    if (shots <= 0 || !(iv > 1 && iv < 16777216.0f)) return;
    double at30 = (double)iv * 30 / rate;
    u64 t30 = (u64)(at30 + 0.5);
    if (!t30 || fabs(at30 - (double)t30) > 1e-5) return;
    u64 scaled = t30 * rate, frac = scaled % 30, n = (u64)shots;
    x[1 * 8] = (float)(scaled / 30 + (n * frac + 29) / 30 - ((n - 1) * frac + 29) / 30);
}

static const struct { u64 va; u8 width; s32 at30; u8 code[4]; } k_imm[] = {
    {0x4DABCB, 1, 4, {0x83, 0x7F, 0x50, 0x04}},   // cmp dword [rdi+0x50], 4
    {0x4DAC1B, 1, 4, {0x83, 0x7F, 0x50, 0x04}},
    {0x4D3D61, 4, 16, {0xC7, 0x43, 0x50, 0x10}},  // mov dword [rbx+0x50], 16
};
static int g_imm_ok;
static u32 g_imm_rate;
static void write_immediates(u32 n, int live) {
    if (!g_imm_ok || n == g_imm_rate || !n) return;
    for (unsigned i = 0; i < sizeof k_imm / sizeof *k_imm; i++) {
        s32 t = ticks_for(k_imm[i].at30, 30.0f / (float)n);
        if (t < 1) t = 1;
        if (k_imm[i].width == 1) {
            s8 v = (s8)(t > 127 ? 127 : t);
            if (live) d1_code_poke(EB + k_imm[i].va, &v, 1); else memcpy((void*)(EB + k_imm[i].va), &v, 1);
        } else {
            if (live) d1_code_poke(EB + k_imm[i].va, &t, 4); else memcpy((void*)(EB + k_imm[i].va), &t, 4);
        }
    }
    g_imm_rate = n;
}

static void install_rules(void) {
    // recoil: vmovss xmm1,[rbp-0x6C]; vdivss xmm0,xmm1,xmm0  ->  xmm0 = dt x 30
    static const u8 kick[9] = {0xC5, 0xFA, 0x10, 0x4D, 0x94, 0xC5, 0xF2, 0x5E, 0xC0};
    const char* rf = getenv("D1_RECOIL_FIX");
    if (rf && *rf == '0') d1_log("[rate] D1_RECOIL_FIX=0: recoil left as the 60 Hz patch makes it");
    else if (!code_is(0x900BA2, kick, 9)) d1_log("[rate] recoil fix not installed: unexpected code at eboot+0x900ba2");
    else {
        u64 site = EB + 0x900BA2;
        u8* t = d1_near_alloc(site, 48);
        if (t) {
            static const float thirty = 30.0f;
            u8 c[] = {0xC5, 0xFA, 0x10, 0x4D, 0x94,        // vmovss xmm1, [rbp-0x6C]
                      0xC5, 0xF2, 0x59, 0x05, 0, 0, 0, 0,  // vmulss xmm0, xmm1, [rip+30.0]
                      0xE9, 0, 0, 0, 0};                   // jmp site + 9
            s32 d = (s32)((s64)(u64)(t + 32) - (s64)(u64)(t + 13));
            memcpy(c + 9, &d, 4);
            d = (s32)((s64)(site + 9) - (s64)(u64)(t + 18));
            memcpy(c + 14, &d, 4);
            memcpy(t, c, sizeof c);
            memcpy(t + 32, &thirty, 4);
            u8 j[9] = {0xE9, 0, 0, 0, 0, 0x90, 0x90, 0x90, 0x90};
            d = (s32)((s64)(u64)t - (s64)(site + 5));
            memcpy(j + 1, &d, 4);
            memcpy((void*)site, j, 9);
            d1_log("[rate] recoil follows 30 Hz kicks at any frame rate (D1_RECOIL_FIX=0 to leave it)");
        }
    }
    if (!g_rules) { d1_log("[rate] D1_RATE_RULES=0: the jump, ground-window and weapon rules stay per tick"); return; }
    g_imm_ok = 1;
    for (unsigned i = 0; i < sizeof k_imm / sizeof *k_imm; i++)
        if (!code_is(k_imm[i].va - 3, k_imm[i].code, 4)) {
            g_imm_ok = 0;
            d1_log("[rate] ground-window ticks left alone: unexpected code at eboot+0x%lx", k_imm[i].va - 3);
            break;
        }
    static const u8 s_time[6] = {0x81, 0xCA, 0xFF, 0x03, 0x00, 0x00};       // or edx, 0x3ff
    static const u8 s_take[5] = {0xC5, 0xFA, 0x10, 0x4D, 0x9C};             // vmovss xmm1, [rbp-0x64]
    static const u8 s_store[6] = {0xC4, 0xC1, 0x7A, 0x11, 0x46, 0x34};      // vmovss [r14+0x34], xmm0
    static const u8 s_count[7] = {0x41, 0x89, 0x8D, 0xC0, 0x01, 0x00, 0x00}; // mov [r13+0x1c0], ecx
    static const u8 s_buf[7] = {0xC6, 0x83, 0xBC, 0x01, 0x00, 0x00, 0x01};   // mov byte [rbx+0x1bc], 1
    static const u8 s_gate[6] = {0x2B, 0x83, 0x34, 0x14, 0x00, 0x00};       // sub eax, [rbx+0x1434]
    int ok = code_is(0x6F5A32, s_time, 6) && code_is(0x6F5B04, s_time, 6) && code_is(0x6F5A97, s_take, 5) &&
             code_is(0x6F5AA0, s_store, 6) && code_is(0x6F4619, s_count, 7) && code_is(0x6F3CA9, s_buf, 7);
    if (ok) {
        ok = d1_detour(0x6F5A32, s_time, 6, jump_time) && d1_detour(0x6F5B04, s_time, 6, jump_time) &&
             d1_detour(0x6F5A97, s_take, 5, jump_takeoff) && d1_detour(0x6F5AA0, s_store, 6, jump_store) &&
             d1_detour(0x6F4619, s_count, 7, jump_count) && d1_detour(0x6F3CA9, s_buf, 7, jump_buffer);
        d1_log(ok ? "[rate] the jump's hold boost follows 30 Hz ticks" : "[rate] jump rule: a detour failed (partly installed)");
    } else d1_log("[rate] jump rule not installed: unexpected code");
    if (code_is(0x6FEF7D, s_gate, 6) && d1_detour(0x6FEF7D, s_gate, 6, weapon_gate))
        d1_log("[rate] weapon intervals keep whole PS4 ticks at any rate");
}

// ------------------------------------------------------------------------------------------
// the rate at boot
static void put_f32(u64 va, float v) { memcpy((void*)(EB + va), &v, 4); }
static void set_boot_rate(void) {
    static const u8 p[6] = {0xC7, 0x85, 0xBC, 0xFE, 0xFF, 0xFF}, r[6] = {0xC7, 0x85, 0xC4, 0xFE, 0xFF, 0xFF},
                    s[6] = {0xC7, 0x85, 0xC8, 0xFE, 0xFF, 0xFF};
    if (!code_is(0x592A03, p, 6) || !code_is(0x592A17, r, 6) || !code_is(0x592A21, s, 6)) {
        d1_log("[rate] the time control isn't build 56578's: frame rate left alone");
        g_target = 0;
        return;
    }
    memcpy(&g_boot_rate, (void*)(EB + 0x592A17 + 6), 4);
    int want = g_set.fps;  // settings.ini or D1_FPS (settings.c); 0 = what the patch file set
    if (want && (want < 30 || want > 240)) {
        d1_log("[rate] frame rate %d ignored (30..240)", want);
        want = 0;
    }
    g_target = want ? want : g_boot_rate;
    if (want && want != g_boot_rate) {
        put_f32(0x592A03 + 6, 1001.0f / (float)want);
        memcpy((void*)(EB + 0x592A17 + 6), &want, 4);
        put_f32(0x592A21 + 6, 1000.0f / (float)want);
    }
    // above 30 the engine must tick by wall time, or game speed follows the frame rate
    u8* ov = (u8*)(EB + 0x18DCAA4);
    if (g_target > 30 && *ov == 1) { *ov = 0; d1_log("[rate] engine ticks by elapsed time (fixed-clock override off)"); }
    // the 60 Hz patch's present deadline caps every rate at 60: put the original back otherwise
    static const u8 oc60[4] = {0x48, 0x03, 0x4E, 0x28}, oc[4] = {0x48, 0x03, 0x4E, 0x08};
    if (g_target != 60 && code_is(0x594A3B, oc60, 4)) memcpy((void*)(EB + 0x594A3B), oc, 4);
    d1_log("[rate] frame rate %d%s (the patch file set %d)", g_target, want ? " from the settings" : "", g_boot_rate);
}

// five live values, for the guard
static void apply_rate(u32 n) {
    u64 t = gptr(CADENCE_PTR, 0x48), c = gptr(CLOCK_PTR, 0x10);
    if (!t || !c) return;
    *(volatile u32*)(c + 4) = n;
    *(volatile u64*)(t + 0x08) = (u64)(1001000.0 / n + 0.5);
    *(volatile u64*)(t + 0x38) = n;
    *(volatile u64*)(t + 0x40) = (u64)(1000000.0 / n + 0.5);
    *(volatile float*)(c + 0x08) = 1.0f / (float)n;
    write_immediates(n, 1);
}

static double now_s(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return ts.tv_sec + ts.tv_nsec * 1e-9;
}

static void* rate_thread(void* a) {
    (void)a;
    pthread_setname_np(pthread_self(), "d1:rate");
    double last = now_s(), log_at = last + 10;
    u32 last_ticks = 0, rate = 0, ceiling = 0;
    u64 last_flips = d1_flip_count();
    int have = 0, slow = 0, good = 0, mem_reports = 0;
    double sum_ticks = 0, sum_game = 0, sum_t = 0, slow_t = 0;
    u64 sum_flips = 0;
    for (;;) {
        usleep(500000);
        d1_guards_poll();
        u64 c = gptr(CLOCK_PTR, 0x10);
        double t = now_s(), dt = t - last;
        if (!c) { last = t; have = 0; continue; }
        u32 n = *(volatile u32*)(c + 4), ticks = *(volatile u32*)(c + 0x0C);
        float tick = *(volatile float*)(c + 0x08);
        u64 flips = d1_flip_count();
        write_immediates(n, 1);  // the clock is set up again after loads
        if (!rate || (n && n != rate && n == (u32)g_target)) rate = n;
        if (have && ticks >= last_ticks && n) {
            double tps = (ticks - last_ticks) / dt, game = tps * tick;
            g_stat_tps = (float)tps; g_stat_speed = (float)game;
            sum_ticks += ticks - last_ticks; sum_game += (ticks - last_ticks) * tick; sum_t += dt;
            sum_flips += flips - last_flips;
            if (game < 0.97) slow_t += dt;
            g_guard = g_set.fps_guard;
            if (g_guard && tps >= 2) {  // the clock stands still in loading and menus
                if (game < 0.97) {
                    good = 0;
                    if (++slow >= 3 && n > 30) {
                        u32 lower = (u32)(tps * 0.96);
                        if (lower < 30) lower = 30;
                        if (lower < n) {
                            d1_log("[rate] the engine ran %.0f ticks a second at %u: holding %u so game time stays real", tps, n, lower);
                            ceiling = n;
                            apply_rate(lower);
                            rate = lower;
                        }
                        slow = 0;
                    }
                } else {
                    slow = 0;
                    if (n < (u32)g_target && ++good >= 20) {  // 10 s at real time: try higher
                        u32 up = n + (n / 8 > 5 ? n / 8 : 5);
                        if (ceiling && up >= ceiling) up = ceiling > n + 5 ? ceiling - 5 : n;
                        if (up > (u32)g_target) up = g_target;
                        if (up > n) { apply_rate(up); rate = up; }
                        good = 0;
                    }
                }
            }
        }
        last = t; last_ticks = ticks; last_flips = flips; have = 1;
        if (t >= log_at) {
            if (sum_t > 0 && sum_ticks > 0)
                d1_log("[rate] last %.0f s: %.1f frames/s, the engine at %u ticks/s took %.1f a second, game time %.2fx real (%.0f s slower than real)",
                       sum_t, sum_flips / sum_t, n, sum_ticks / sum_t, sum_game / sum_t, slow_t);
            sum_ticks = sum_game = sum_t = slow_t = 0;
            sum_flips = 0;
            log_at = t + 10;
            if (++mem_reports % 6 == 1) d1_mem_hugepage_report();  // every minute
            ceiling = 0;
        }
    }
    return NULL;
}

void d1_rate_boot(void) {
    const char* e = getenv("D1_RATE_RULES");
    g_rules = !(e && *e == '0');
    set_boot_rate();
    if (!g_target) return;
    g_guard = g_set.fps_guard;
    install_rules();
    write_immediates((u32)g_target, 0);
    if (g_imm_ok) d1_log("[rate] ground window: %d ticks", ticks_for(4, 30.0f / (float)g_target));
    d1_log("[rate] presenting %s; guard %s", d1_flip_immediate() ? "each frame as it arrives" : "on a 60 Hz timer",
           g_guard ? "on (lowers the rate when the engine can't keep real time)" : "off");
    pthread_t th;
    pthread_create(&th, NULL, rate_thread, NULL);
    pthread_detach(th);
}

// ---- live changes (the F10 panel) ----
void d1_rate_stats(float* ticks, float* speed) { *ticks = g_stat_tps; *speed = g_stat_speed; }
int d1_rate_current(void) { u32 n = clock_rate(); return n ? (int)n : g_target; }
void d1_rate_set(int n) {
    if (!g_target || n < 30 || n > 240) return;
    // the boot values too, so a loading screen that sets the clock up again keeps the new rate
    static const u8 p[6] = {0xC7, 0x85, 0xBC, 0xFE, 0xFF, 0xFF};
    if (code_is(0x592A03, p, 6)) {
        float per = 1001.0f / (float)n, step = 1000.0f / (float)n;
        d1_code_poke(EB + 0x592A03 + 6, &per, 4);
        d1_code_poke(EB + 0x592A17 + 6, &n, 4);
        d1_code_poke(EB + 0x592A21 + 6, &step, 4);
    }
    if (n > 30) *(volatile u8*)(EB + 0x18DCAA4) = 0;  // ticks by elapsed time
    static const u8 oc60[4] = {0x48, 0x03, 0x4E, 0x28}, oc[4] = {0x48, 0x03, 0x4E, 0x08};
    if (code_is(0x594A3B, oc60, 4)) d1_code_poke(EB + 0x594A3B, oc, 4);  // +0x08 is the same at 60, and right at any other rate
    g_target = n;
    apply_rate((u32)n);
    d1_log("[rate] frame rate %d (from the F10 panel)", n);
}
