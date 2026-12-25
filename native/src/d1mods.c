// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: what the mod runtime (mods/runtime/d1mod.h) asks of the game: drawing goes to the
// overlay (ui.c), chat lines to the shadNet connection, joining to the fireteam invitations.
#define _GNU_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#ifdef _WIN32
#include <windows.h>
#endif

#include "d1.h"
#include "d1mod.h"
#include "d1mods.h"
#include "ui.h"

static int g_on, g_capture, g_net_up, g_where;
static bool g_held_back[512]; // consumed keys that are still down (input thread only)

static const char* const k_where[] = {"title", "select", "orbit", "loading", "world"};

int d1_mods_on(void) { return __atomic_load_n(&g_on, __ATOMIC_RELAXED); }
int d1_mods_captured(void) { return __atomic_load_n(&g_capture, __ATOMIC_RELAXED); }

// ---- the host ----
static void h_rect(void* u, float x, float y, float w, float h, u32 rgba, float radius) { d1_ui_mod_rect(x, y, w, h, rgba, radius); }
static void h_text(void* u, float x, float y, float size, u32 rgba, const char* s) { d1_ui_mod_text(x, y, size, rgba, s); }
static float h_width(void* u, float size, const char* s) { return d1_ui_mod_text_width(size, s); }
static void h_clip(void* u, float x, float y, float w, float h) { d1_ui_mod_clip(x, y, w, h); }
static void h_log(void* u, const char* mod, const char* line) { d1_log("[mods] %s: %s", mod, line); }
static int h_send(void* u, const char* json, size_t n) { return d1_shadnet_mod_send(json, n); }
// any thread: only a flag; the input thread acts on it (text input, held keys)
static void h_capture(void* u, int on) { __atomic_store_n(&g_capture, on, __ATOMIC_RELAXED); }
static int h_join(void* u, const char* session, const char* invitation) { return d1_invite_join(session, invitation); }
static const D1ModHost k_host = {NULL, h_rect, h_text, h_width, h_clip, h_log, h_send, h_capture, h_join};

// an environment value as UTF-8 (Windows holds it wide: paths carry the user's name)
static const char* env_utf8(const char* name, char out[1024]) {
#ifdef _WIN32
    wchar_t wide[64];
    int i = 0;
    for (; name[i] && i < 63; i++) wide[i] = (wchar_t)name[i];
    wide[i] = 0;
    const wchar_t* v = _wgetenv(wide);
    if (!v || !WideCharToMultiByte(CP_UTF8, 0, v, -1, out, 1024, NULL, NULL)) return NULL;
    return out;
#else
    const char* v = getenv(name);
    return v ? strncpy(out, v, 1023) : NULL;
#endif
}

void d1_mods_start(void) {
    static char mods[1024], state[1024], server[1024];
    const char* file = env_utf8("D1_MODS_STATE", state);
    if (!file || !*file) return;
    int n = d1mod_start(&k_host, env_utf8("D1_MODS_DIR", mods), NULL, file, env_utf8("D1_MODS_SERVER", server));
    if (n < 0) {
        d1_log("[mods] could not start");
        return;
    }
    __atomic_store_n(&g_on, 1, __ATOMIC_RELEASE);
    d1mod_net_state(__atomic_load_n(&g_net_up, __ATOMIC_RELAXED));
    d1_log("[mods] %d running, %d found", n, d1mod_list(NULL, 0));
}

void d1_mods_stop(void) {
    if (!__atomic_exchange_n(&g_on, 0, __ATOMIC_ACQ_REL)) return;
    d1mod_stop();
}

int d1_mods_key(u16 scancode, int down, int repeat, u16 sdl_mod) {
    if (!d1_mods_on() || scancode >= 512) return 0;
    int captured = d1_mods_captured();
    // a dialog or a "press to continue" screen keeps its keys (Enter confirms there)
    if (down && !captured) {
        D1MouseUiMode m = d1_mouse_ui_mode();
        if (repeat || m == D1_UI_MODE_MODAL || m == D1_UI_MODE_PROMPT) return 0;
    }
    int held = (sdl_mod & 0x0003 ? D1MOD_SHIFT : 0) | (sdl_mod & 0x00C0 ? D1MOD_CTRL : 0) | (sdl_mod & 0x0300 ? D1MOD_ALT : 0);
    int used = d1mod_key(scancode, down, held);
    if (!down) g_held_back[scancode] = false;
    else if (used && !repeat) g_held_back[scancode] = true;
    return used;
}

void d1_mods_focus(int focused) {
    if (!d1_mods_on()) return;
    d1mod_focus(focused);
    if (!focused) memset(g_held_back, 0, sizeof g_held_back);
}

void d1_mods_mask(bool* keys, int n) {
    for (int i = 0; i < n && i < 512; i++)
        if (g_held_back[i]) {
            if (keys[i]) keys[i] = false;
            else g_held_back[i] = false; // its release never reached us (the window lost focus)
        }
}

void d1_mods_text(const char* utf8) {
    if (d1_mods_on() && utf8) d1mod_text(utf8);
}

int d1_mods_wheel(float dy) { return d1_mods_on() && d1mod_wheel(dy); }

void d1_mods_frame(int win_w, int win_h) {
    if (!d1_mods_on()) return;
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    float scale = win_h / 1080.0f;
    D1ModGame game = {k_where[__atomic_load_n(&g_where, __ATOMIC_RELAXED)], "", d1_user_name(), d1_mouse_menu()};
    d1mod_frame((float)win_w, (float)win_h, scale < 0.7f ? 0.7f : scale, (double)t.tv_sec + t.tv_nsec * 1e-9, &game);
}

void d1_mods_net(const u8* json, size_t n) {
    if (d1_mods_on()) d1mod_net((const char*)json, n);
}

void d1_mods_net_state(int up) {
    __atomic_store_n(&g_net_up, up, __ATOMIC_RELAXED);
    if (d1_mods_on()) d1mod_net_state(up);
}

void d1_mods_unavailable(void) {
    static const char json[] = "{\"op\":\"unavailable\"}";
    d1_mods_net((const u8*)json, sizeof json - 1);
}

// "world_controller:state_manager: Entering state 'activity:in_world' ..."
void d1_mods_game_log(const void* text, size_t n) {
    static const char k_mark[] = "state_manager: Entering state '";
    const size_t m = sizeof k_mark - 1;
    const char* s = text;
    if (!d1_mods_on()) return;
    for (const char* p = s; n >= m && (p = memchr(p, 's', n - (size_t)(p - s))) && (size_t)(p - s) + m <= n; p++) {
        if (memcmp(p, k_mark, m)) continue;
        const char* name = p + m;
        const char* end = memchr(name, '\'', n - (size_t)(name - s));
        if (!end) return;
        char state[64];
        snprintf(state, sizeof state, "%.*s", (int)(end - name), name);
        int where = !strcmp(state, "activity:in_world") ? 4
                  : !strcmp(state, "setup:orbit") ? 2
                  : !strcmp(state, "character:signin") ? 1
                  : !strncmp(state, "bootflow:", 9) && strcmp(state, "bootflow:prepare_for_orbit") ? 0
                  : 3;
        if (__atomic_exchange_n(&g_where, where, __ATOMIC_RELAXED) != where)
            d1_log("[mods] the game is at: %s (%s)", k_where[where], state);
        p = end;
    }
}
