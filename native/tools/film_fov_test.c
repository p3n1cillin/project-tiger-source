// SPDX-License-Identifier: GPL-2.0-or-later
// The custom field of view over the game's own cameras: play and aiming get the player's, a film keeps its scene's
// from its first view to its last, and the player's comes back after it.
#define _GNU_SOURCE
#ifdef NDEBUG
#error This standalone regression requires assertions; compile with -UNDEBUG.
#endif
#include <assert.h>
#include <stdio.h>
#include <sys/mman.h>
#include <time.h>

static unsigned long long g_ms = 1000;
static int test_clock(clockid_t id, struct timespec* t) {
    (void)id;
    t->tv_sec = (time_t)(g_ms / 1000);
    t->tv_nsec = (long)(g_ms % 1000) * 1000000;
    return 0;
}
#define clock_gettime test_clock
#include "../src/d1mouse.c"

D1Settings g_set;
static int g_pokes;
void d1_kbm_get(D1KbmGameplayState* out) { memset(out, 0, sizeof *out); }
void d1_log(const char* fmt, ...) { (void)fmt; }
int d1_render_height(void) { return 1080; }
int d1_interp_enabled(void) { return 0; }
int d1_mem_valid(u64 addr, u64 len) { return addr >= 0x10000 && len != 0; }
Module* d1_module_by_addr(u64 a) { (void)a; return NULL; }
void d1_abilities_frame(u64 mgr) { (void)mgr; }
void d1_sprint_frame(void) {}
void d1_travel_frame(void) {}
void d1_code_poke(u64 addr, const void* bytes, u32 n) { memcpy((void*)addr, bytes, n); g_pokes++; }
int d1_detour(u64 va, const u8* span, u32 len, void (*cb)(u64* regs, float* xmm)) {
    (void)va; (void)span; (void)len; (void)cb;
    return 1;
}

enum { FIRST_PERSON = 0x194A430, FILM = 0x1949DF0, AUTHORED = 0x1949BA0 };  // c_first_person_camera, c_cinematic_camera, c_authored_camera
#define RAD 0.017453292f
#define GAME 77.0f  // the camera settings' own, 1.3439035 rad where the game has no tag

static u8 g_observer[0xA58], g_command[0x1F0];
static u64 g_director[0x3D0 / 8];

// One camera update: the camera writes its command (fov 0: it leaves the field of view to the game), then 0x8F0300..0x8F036E
// as the game has it. Returns the field of view that is drawn, in degrees.
static float view(u64 camera, float fov, float px) {
    float pos[3] = {px, 2, 3}, fwd[3] = {0, 1, 0}, rad = fov * RAD, *slot = (float*)(EB + 0x18DCA70);
    g_director[2] = EB + camera;
    g_command[0] = 1;
    g_command[1] = fov > 0 ? 0x80 : 0;
    if (fov > 0) memcpy(g_command + 0x30, &rad, 4);
    memcpy(g_observer + 0x794, g_command + 0x30, 4);
    memcpy(g_observer + 0x768, pos, 12);
    memcpy(g_observer + 0x494, fwd, 12);
    u64 r[16] = {0};
    r[3] = (u64)(uintptr_t)g_observer;
    on_fov(r, NULL);
    if (!(g_command[1] & 0x80) || memcmp((void*)(EB + 0x8F0308), k_jne, 2)) {
        rad = *slot > 0 ? *slot * RAD : *(float*)(EB + 0x26B0818);  // 0x526FE0
        memcpy(g_command + 0x30, &rad, 4);
        memcpy(g_observer + 0x794, &rad, 4);
    }
    g_ms += 33;
    memcpy(&rad, g_observer + 0x794, 4);
    return rad / RAD;
}
static int is(float a, float b) { return fabsf(a - b) < 0.01f; }

int main(void) {
    u64 lo = (EB + 0x8F0000) & ~0xFFFFull, hi = EB + 0x2740000;
    assert(mmap((void*)lo, hi - lo, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS | MAP_FIXED_NOREPLACE, -1, 0) == (void*)lo);
    memcpy((void*)(EB + 0x8F0308), k_jne, 2);
    *(float*)(EB + 0x18DCA70) = -1;
    *(s32*)(EB + 0x26B0A28) = -1;
    *(float*)(EB + 0x26B0818) = GAME * RAD;
    *(u64*)(EB + 0x273C3E0) = (u64)(uintptr_t)g_observer;
    *(u64*)(EB + 0x273C150) = (u64)(uintptr_t)g_director;
    *(u64*)(g_observer + 8) = (u64)(uintptr_t)g_command;
    float* slot = (float*)(EB + 0x18DCA70);

    // no field of view of the player's: nothing is touched, in play or in a film
    assert(is(view(FIRST_PERSON, GAME, 0), GAME) && is(view(FILM, 34, 50), 34) && !g_pokes && *slot == -1);

    // play and aiming: the player's, and the scope keeps its zoom
    g_set.fov = 110;
    assert(is(view(FIRST_PERSON, GAME, 0), 110) && is(view(FIRST_PERSON, GAME / 2, 0), 55) && is(view(FIRST_PERSON, GAME, 0), 110));

    // a film: every shot and every zoom is the scene's, from the first view on, even when it starts out of a scope
    assert(is(view(FIRST_PERSON, GAME / 4, 0), 27.5f));
    int pokes = g_pokes;
    for (float f = 34; f < 60; f++) assert(is(view(FILM, f, 50 + f), f) && *slot == -1);
    assert(g_pokes == pokes + 1);  // the code is put back once, not at every view
    g_set.fov = 100;               // the slider moves during the film
    assert(is(view(FILM, 20, 7), 20));
    g_set.fov = 110;

    // the film ends with a cut: the player's at once, and aiming keeps its proportion
    assert(is(view(FIRST_PERSON, GAME, 0), 110) && is(view(FIRST_PERSON, GAME / 2, 0), 55));

    // the film ends in the Guardian's own eyes: it opens from the film's to the player's, never back, and stays there
    for (int i = 0; i < 5; i++) assert(is(view(FILM, 70, 1), 70));
    float last = view(FIRST_PERSON, GAME, 1.1f);
    assert(is(last, 70));
    for (int i = 0; i < 20; i++) {
        float now = view(FIRST_PERSON, GAME, 1.1f);
        assert(now >= last - 0.001f && now - last < 15 && (i < 15 || is(now, 110)));
        last = now;
    }

    // a film straight after the opening began: the scene's again
    view(FILM, 40, 1);
    view(FIRST_PERSON, GAME, 1);
    assert(is(view(FILM, 41, 1), 41) && is(view(FIRST_PERSON, GAME, 90), 110));

    // a camera without a field of view of its own after a film: the game's from its first view
    view(FILM, 30, 1);
    assert(is(view(AUTHORED, 0, 1), GAME));

    // the slider is switched off during a film
    view(FIRST_PERSON, GAME, 0);
    view(FILM, 30, 1);
    g_set.fov = 0;
    assert(is(view(FILM, 31, 1), 31) && is(view(FIRST_PERSON, GAME, 1), GAME) && *slot == -1);

    // D1_FILM_FOV=0: as before
    g_set.fov = 110;
    g_film_own = 0;
    assert(is(view(FILM, 35, 1), 50) && is(view(FIRST_PERSON, GAME, 1), 110));
    puts("PASS: films keep their own field of view; play, aiming and the way back have the player's");
    return 0;
}
