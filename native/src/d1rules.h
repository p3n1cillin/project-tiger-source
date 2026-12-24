// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: the small rules that need no game to be tested (tools/rules_test.c).
#pragma once

#include <math.h>
#include <string.h>

// The test teleport is a Test server feature: the launchers leave D1_TELEPORT unset anywhere else.
static inline int d1_teleport_allowed(const char* env) { return env && !strcmp(env, "1"); }

// The system language for sceSystemServiceParamGetInt: the launchers' D1_LAUNCHER_LANGUAGE, one of the ids
// Destiny 1 shipped (Japanese 0 ... Portuguese (Brazil) 17). Unset or anything else: 1, US English.
static inline int d1_language(const char* env) {
    static const char* const ids[] = {"0", "1", "2", "3", "4", "5", "17"};
    for (unsigned i = 0; env && i < sizeof ids / sizeof *ids; i++)
        if (!strcmp(env, ids[i])) return i < 6 ? (int)i : 17;
    return 1;
}

// Frame-rate rules that hold with and without interpolation.
// Cloth: the game's fixed 1/30 s step, shortened to the tick when the simulation runs faster (fork #98).
static inline float d1_cloth_step(float stock, float tick) { return tick > 0.001f && tick < stock ? tick : stock; }
// The loading spinner's frame counter, at 30 a second of wall time.
static inline float d1_spinner_phase(double seconds) { return (float)(seconds * 30.0); }
// The menu cursor's per-30Hz-frame smoothing k, for a frame of dt seconds (the game caps dt at 0.034).
static inline float d1_cursor_alpha(float k, float dt) {
    float d = dt < 0.034f ? dt : 0.034f;
    return k > 0.0f && k < 1.0f && dt > 0.0f ? 1.0f - powf(1.0f - k, d * 30.0f) : k;
}

// scePadSetVibration's motor strength (0..255) on SDL's scale (0..65535).
static inline unsigned short d1_rumble_scale(unsigned char v) { return (unsigned short)(v * 0x101); }

// The call-stack capture's link reads (d1guard.c): mov rax,[rax] or mov rax,[rax+8]. 1 for either.
static inline int d1_is_link_read(const unsigned char* c) {
    return c[0] == 0x48 && c[1] == 0x8B && (c[2] == 0x00 || (c[2] == 0x40 && c[3] == 0x08));
}

// The ammunition an Ammo Synthesis item fills, by content index: 0 primary, 1 special, 2 heavy; -1 for any other item.
static inline int d1_ammo_kind(unsigned short content) { return content == 716 ? 0 : content == 718 ? 1 : content == 714 ? 2 : -1; }

// A setting both the launcher's environment and F10 set (settings.c). now / noted: the launcher's value at this start and
// at the last one, "-" for none ("" noted: no note yet, a fresh or an earlier build's settings.ini). cur: settings.ini's
// value or the default; was: the one in force before the launcher set it; of_now / of_noted: what now / noted stand for.
// A new launcher value wins; an unchanged one leaves what settings.ini has (F10's). One the launcher took away goes back
// to was, unless F10 had changed it. Without a note a saved value is kept.
static inline float d1_env_value(const char* now, const char* noted, int saved, float cur, float was, float of_now, float of_noted) {
    int set = strcmp(now, "-") != 0;
    if (!noted[0]) return set && !saved ? of_now : cur;
    if (!strncmp(now, noted, 31)) return cur;
    if (set) return of_now;
    return fabsf(cur - of_noted) < 0.01f ? was : cur;
}
