// SPDX-License-Identifier: GPL-2.0-or-later
// d1native, lab builds only: loads D1_LAB_PLUGIN and loads it again when the file changes (d1lab.h).
#include <dlfcn.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

#include "d1damage.h"
#include "d1lab.h"

int d1_local_unit(u64* player, u64* unit);
int d1_player_pos(float pos[3]);
void d1_teleport_to(const float pos[3]);
int d1_lab_detour(u64 va, const u8* span, u32 len, void (*cb)(u64* regs, float* xmm));  // detour.c

// A detour stays in the game's code for good, so it leads to a slot here and the slot to the library that is loaded now.
typedef void (*Hook)(u64*, float*);
#define HOOKS 16
static struct { u64 at; Hook cb; } g_hook[HOOKS];
#define STUB(n) static void stub##n(u64* r, float* x) { Hook cb = g_hook[n].cb; if (cb) cb(r, x); }
STUB(0) STUB(1) STUB(2) STUB(3) STUB(4) STUB(5) STUB(6) STUB(7)
STUB(8) STUB(9) STUB(10) STUB(11) STUB(12) STUB(13) STUB(14) STUB(15)
static const Hook g_stub[HOOKS] = {stub0, stub1, stub2, stub3, stub4, stub5, stub6, stub7,
                                   stub8, stub9, stub10, stub11, stub12, stub13, stub14, stub15};

static int hook(u64 at, const u8* span, u32 len, Hook cb) {
    for (int i = 0; i < HOOKS; i++) {
        if (g_hook[i].at && g_hook[i].at != at) continue;
        if (!g_hook[i].at && !d1_lab_detour(at, span, len, g_stub[i])) return 0;
        g_hook[i].at = at;
        g_hook[i].cb = cb;
        return 1;
    }
    return 0;
}

static const D1LabApi g_api = {d1_log, d1_mem_valid, hook, d1_local_unit, d1_player_pos, d1_teleport_to, d1_damage_testing};
static void (*g_tick)(void);

static void load(const char* path, long version) {
    // Under a new name each time: dlopen hands out the old library again for a name it knows. The old one stays loaded,
    // because one of its functions may still be on another thread's stack.
    char copy[1100], cmd[2400];
    snprintf(copy, sizeof copy, "%s.%d.%ld", path, (int)getpid(), version);
    snprintf(cmd, sizeof cmd, "cp -- '%s' '%s'", path, copy);
    void* lib = system(cmd) ? NULL : dlopen(copy, RTLD_NOW | RTLD_LOCAL);
    const char* why = lib ? NULL : dlerror();
    unlink(copy);
    void (*start)(const D1LabApi*) = lib ? (void (*)(const D1LabApi*))dlsym(lib, "lab_start") : NULL;
    void (*tick)(void) = lib ? (void (*)(void))dlsym(lib, "lab_tick") : NULL;
    if (!start || !tick) {
        d1_log("[lab] %s not loaded, the one that runs stays: %s", path, why ? why : "it needs lab_start and lab_tick");
        return;
    }
    for (int i = 0; i < HOOKS; i++) g_hook[i].cb = NULL;
    g_tick = tick;
    start(&g_api);
    d1_log("[lab] %s loaded", path);
}

void d1_lab_tick(void) {
    static struct timespec had;
    static int n;
    const char* path = getenv("D1_LAB_PLUGIN");
    struct stat st;
    if (path && *path && n++ % 30 == 0 && !stat(path, &st) &&
        (st.st_mtim.tv_sec != had.tv_sec || st.st_mtim.tv_nsec != had.tv_nsec)) {
        had = st.st_mtim;
        load(path, n);
    }
    if (g_tick) g_tick();
}
