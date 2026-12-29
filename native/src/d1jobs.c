// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// How many threads the game gives its own jobs (D1_JOB_THREADS=<job>,<async>). From Project Golden Age's native client
// (d1_submit_split.c). PS4 build 56578.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "d1.h"

// mov edi, 4; mov esi, 4: job_manager_initialize(job threads, async threads)
#define VA_THREADS 0x928aa4ul
static const u8 k_threads[10] = {0xbf, 4, 0, 0, 0, 0xbe, 4, 0, 0, 0};
// The queue of priority 9 (trophies and the like). Only the third and fourth async thread serve queue 12: with fewer the
// start waits for it forever. Queue 10 is the one the Xbox One build, with two async threads, gives it.
#define VA_PRIO9 0x18dacd4ul
static const u8 k_prio9[4] = {12, 0, 0, 0}, k_prio9_new[4] = {10, 0, 0, 0};

// The game has 8 worker slots in all, and 6 of them can record its draw lists.
int d1_job_threads_parse(const char* s, u8* job, u8* async) {
    int j, a, end = 0;
    if (sscanf(s, "%d,%d%n", &j, &a, &end) != 2 || s[end] || j < 1 || j > 6 || a < 1 || a > 8 - j) return 0;
    *job = (u8)j, *async = (u8)a;
    return 1;
}

static int is(u64 va, const u8* want, u32 n) { return d1_module_by_addr(va) && d1_module_by_addr(va + n - 1) && !memcmp((const void*)va, want, n); }

void d1_jobs_boot(void) {
    const char* e = getenv("D1_JOB_THREADS");
    if (!e || !*e || !strcmp(e, "0")) return;
    u8 code[10];
    memcpy(code, k_threads, sizeof code);
    if (!d1_job_threads_parse(e, &code[1], &code[6])) {
        d1_log("[jobs] D1_JOB_THREADS=%s: not <1 to 6>,<1 or more> with 8 at most together; the game keeps its 4,4", e);
        return;
    }
    const u64 eb = g_modules[0].base;  // its code is still writable here, its data stays so
    if (!is(eb + VA_THREADS, k_threads, sizeof k_threads) || !is(eb + VA_PRIO9, k_prio9, sizeof k_prio9)) {
        d1_log("[jobs] unexpected code at eboot+0x%lx; the game keeps its 4,4", VA_THREADS);
        return;
    }
    if (code[6] < 3) memcpy((void*)(eb + VA_PRIO9), k_prio9_new, sizeof k_prio9_new);
    memcpy((void*)(eb + VA_THREADS), code, sizeof code);
    d1_detour_track_code(eb + VA_THREADS, sizeof code);
    d1_log("[jobs] %u job and %u async threads (the game's own: 4 and 4)", code[1], code[6]);
}
