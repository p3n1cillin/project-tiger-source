// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// D1_JOB_THREADS: which numbers are taken, and what is written into the game with them.
#define _GNU_SOURCE
#include <assert.h>
#include <stdarg.h>
#include <stdlib.h>
#include "../src/d1jobs.c"

#ifdef _WIN32
#define setenv(name, value, over) _putenv_s(name, value)
#define unsetenv(name) _putenv_s(name, "")
#endif

Module g_modules[MAX_MODULES];
static Module* known = g_modules;
Module* d1_module_by_addr(u64 a) { (void)a; return known; }
void d1_log(const char* f, ...) { (void)f; }
void d1_detour_track_code(u64 va, u32 n) { (void)va, (void)n; }

static u8* boot(const char* v, u8 first) {
    static u8* image;
    if (!image) image = calloc(1, 0x18db000);
    assert(image);
    g_modules[0].base = (u64)image;
    memcpy(image + 0x928aa4, (u8[]){first, 4, 0, 0, 0, 0xbe, 4, 0, 0, 0}, 10);
    memcpy(image + 0x18dacd4, (u8[]){12, 0, 0, 0}, 4);
    v ? setenv("D1_JOB_THREADS", v, 1) : unsetenv("D1_JOB_THREADS");
    d1_jobs_boot();
    return image;
}

static void expect(const char* v, u8 first, int job, int async, int queue) {
    const u8* m = boot(v, first);
    if (m[0x928aa5] != job || m[0x928aaa] != async || m[0x18dacd4] != queue) {
        printf("%s: %d,%d queue %d\n", v ? v : "-", m[0x928aa5], m[0x928aaa], m[0x18dacd4]);
        abort();
    }
}

int main(void) {
    expect(NULL, 0xbf, 4, 4, 12);
    expect("0", 0xbf, 4, 4, 12);
    expect("6,2", 0xbf, 6, 2, 10);
    expect("5,3", 0xbf, 5, 3, 12);  // the third thread serves queue 12
    static const char* const bad[] = {"7,1", "6,3", "0,4", "6,0", "6", "6,2x", "-1,2", "six"};
    for (unsigned i = 0; i < sizeof bad / sizeof *bad; i++) expect(bad[i], 0xbf, 4, 4, 12);
    expect("6,2", 0x90, 4, 4, 12);  // another build: nothing is written
    puts("jobs_test OK");
    return 0;
}
