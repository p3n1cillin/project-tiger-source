/* SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * The mod runtime (mod API 1): one library for the native game and the emulator.
 *
 * Threads: every function may be called from any thread. Calls are run one at a time; a mod's
 * script and the D1ModHost callbacks run on the thread that made the call (frame, key, text,
 * wheel, list, set_on, stop). d1mod_net and d1mod_net_state only queue, and never wait for a script.
 * A callback must not call back into this library, except d1mod_net and d1mod_net_state.
 * Call d1mod_net_state after d1mod_start (and again after every start): before it, nothing is kept.
 *
 * All strings are UTF-8, paths included. Coordinates are pixels from the top left. Colours are
 * 0xRRGGBBAA. A text's x, y is the top left of its line and size is the line's font height. */
#ifndef D1MOD_H
#define D1MOD_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct {
    void* user;
    void (*rect)(void*, float x, float y, float w, float h, uint32_t rgba, float radius);
    void (*text)(void*, float x, float y, float size, uint32_t rgba, const char* utf8);
    float (*text_width)(void*, float size, const char* utf8);
    void (*clip)(void*, float x, float y, float w, float h); /* w<=0: none */
    void (*log)(void*, const char* mod, const char* line);
    int (*send)(void*, const char* json, size_t n); /* to the server, 1 = accepted */
    /* a mod's text box has the keyboard: the game gets no keys, no movement stays held */
    void (*capture)(void*, int on);
    /* as if the player had accepted that invitation */
    int (*join)(void*, const char* session, const char* invitation);
} D1ModHost;

typedef struct {
    const char* where; /* "title|select|orbit|loading|world" ("loading" includes films) */
    const char* activity;
    const char* player;
    int in_menu;
} D1ModGame;

/* bits of mods_held */
enum { D1MOD_SHIFT = 1, D1MOD_CTRL = 2, D1MOD_ALT = 4 };

typedef struct {
    char id[33];
    char name[64];
    char version[24];
    char author[64];
    char description[256];
    char problem[200]; /* empty, or one plain sentence: why it isn't running */
    int on;            /* switched on by the player */
    int running;       /* its code is loaded */
    int own;           /* from the player's own folder */
} D1ModInfo;

/* mods: the release's folder; user_mods: the player's (may be NULL); state_file: mods.json
 * (NULL or empty: no mods, nothing is loaded); server: "our", "test" or "this-pc" (anything
 * else counts as "our"). The host struct is copied. Returns the number of mods running, or -1.
 * A change to state_file is picked up within a second (d1mod_frame). */
int d1mod_start(const D1ModHost* host, const char* mods, const char* user_mods, const char* state_file,
                const char* server);
/* runs timers, then every mod's draw */
void d1mod_frame(float w, float h, float ui_scale, double now, const D1ModGame* game);
/* scancode: SDL scancode. 1 = consumed (don't give it to the game). The key-up of a key whose
 * key-down the game got is never consumed. */
int d1mod_key(int scancode, int down, int mods_held);
int d1mod_text(const char* utf8); /* 1 = consumed */
int d1mod_wheel(float dy);        /* dy > 0: wheel up. 1 = consumed */
/* from the server, any thread: queued (at most 64 wait, 16 KB each). A message with "mod":"<id>"
 * reaches that mod; one without reaches the release's own mods. Hand {"op":"unavailable"} here
 * when the server answers ModMessage with "unknown command". */
void d1mod_net(const char* json, size_t n);
void d1mod_net_state(int up);
/* for the F10 page: fills up to max entries, returns how many mods there are */
int d1mod_list(D1ModInfo* out, int max);
/* switches a mod on or off now and writes it to the state file */
void d1mod_set_on(const char* id, int on);
void d1mod_stop(void);

#ifdef __cplusplus
}
#endif

#endif
