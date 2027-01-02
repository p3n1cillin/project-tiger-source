// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Our servers went down and another player's PC goes on (docs/players-pcs-take-over.md): the game shows its error box and then the title.
// The two presses that take it back in are made here, once the relay client says that there is somewhere to go: its file `moved` in
// D1_TAKEOVER_DIR.
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "d1again.h"

enum { AGAIN_CROSS = 0x4000, AGAIN_CIRCLE = 0x2000, EVERY_MS = 1500, HELD_MS = 150, MOST = 40 };
enum { NOTHING, THE_BOX, THE_TITLE };
static atomic_int g_at, g_lost;
static atomic_uint g_entered;  // counts the states, so that a new one starts a new count of presses
static atomic_int g_cut_off;   // ... in a mission the relay client has a record of (docs/the-mission-goes-on.md)

// A file of the relay client's
static int there(const char* name) {
    FILE* f = NULL;
#ifdef _WIN32
    const wchar_t* dir = _wgetenv(L"D1_TAKEOVER_DIR");  // the path holds the Windows user's name
    wchar_t path[1024];
    if (dir && dir[0] && swprintf(path, 1024, L"%ls/%hs", dir, name) > 0) f = _wfopen(path, L"rb");
#else
    const char* dir = getenv("D1_TAKEOVER_DIR");
    char path[1024];
    if (dir && dir[0] && snprintf(path, sizeof path, "%s/%s", dir, name) < (int)sizeof path) f = fopen(path, "rb");
#endif
    if (f) fclose(f);
    return f != NULL;
}

int d1_again_on(void) {
    const char* dir = getenv("D1_TAKEOVER_DIR");
    return dir && dir[0];
}

// "state_manager: Entering state 'cleanup' for reason 'error.lost_bap_connection'."
void d1_again_log(const char* s, size_t n) {
    static const char k_mark[] = "state_manager: Entering state '";
    char line[160];
    for (const char* p = s; (p = memchr(p, 's', n - (size_t)(p - s))) != NULL; p++) {
        size_t left = n - (size_t)(p - s);
        if (left < sizeof k_mark || memcmp(p, k_mark, sizeof k_mark - 1)) continue;
        snprintf(line, sizeof line, "%.*s", (int)(left < 150 ? left : 150), p + sizeof k_mark - 1);
        line[strcspn(line, "\n")] = 0;
        int box = !strncmp(line, "cleanup' for reason 'error.", 27), title = !strncmp(line, "bootflow:start'", 15);
        if (box) {
            atomic_store(&g_lost, 1);
            atomic_store(&g_cut_off, there("run.jsonl"));
        }
        else if (!title && strncmp(line, "bootflow:", 9) && strncmp(line, "cleanup'", 8)) atomic_store(&g_lost, 0);  // it is in, or never left
        atomic_store(&g_at, !atomic_load(&g_lost) ? NOTHING : box ? THE_BOX : title ? THE_TITLE : NOTHING);
        atomic_fetch_add(&g_entered, 1);
    }
}

int d1_again_cut_off(void) { return atomic_exchange(&g_cut_off, 0) && there("moved"); }

u32 d1_again_buttons(u64 now_ms) {
    static atomic_uint seen;
    static _Atomic u64 since;
    static atomic_int go;
    int at = atomic_load(&g_at);
    if (at == NOTHING) return 0;
    unsigned e = atomic_load(&g_entered);
    if (atomic_exchange(&seen, e) != e) {
        atomic_store(&since, now_ms);
        atomic_store(&go, 0);
    }
    u64 in = now_ms - atomic_load(&since);
    int press = (int)(in / EVERY_MS);
    // a count that stands still while there is nowhere to go; asked once per press
    if (press < 1 || press > MOST || in % EVERY_MS >= HELD_MS) {
        atomic_store(&go, 0);
        return 0;
    }
    if (!atomic_load(&go)) {
        if (!there("moved")) {
            atomic_store(&since, now_ms);
            return 0;
        }
        atomic_store(&go, 1);
    }
    // the box closes with Circle; Cross in turn, for one that doesn't
    return at == THE_BOX && press % 2 ? AGAIN_CIRCLE : AGAIN_CROSS;
}
