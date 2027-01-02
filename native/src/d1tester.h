// SPDX-License-Identifier: GPL-2.0-or-later
// F10 > Tester's tools for testers and builders, on This PC only (d1tester.c). One page for both versions of the game: the native
// one (ui.c) and the emulator (emulator/src/core/d1_video.cpp) each hand over how they draw and what they can do with the game.
// Plain C and the C library only, so that both can build it on every system.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#ifdef __cplusplus
extern "C" {
#endif

#define D1_MISSION_STEPS 64
#define D1_MISSION_WAITS 12
#define D1_MISSION_GROUPS 768
#define D1_MISSION_TEXT 131072
typedef struct {
    char name[72];                            // the scripts' own, which the `sandbox` lines take
    int placed, alive;                        // a trigger: armed, fired. An object: there, can be used
    uint32_t bundle;
    int index;
} D1MissionRow;
typedef struct {
    char world[64];
    int activity, step, steps;                // activity: -1 when the server's table doesn't say
    char name[D1_MISSION_STEPS][56];          // each step's name in the scripts
    char wait[D1_MISSION_WAITS][128];         // what the scripts wait for now
    char waits_for[D1_MISSION_WAITS][128];    // and which of them does
    int waits;
    char said[200];                           // what the last `sandbox` line came to
    D1MissionRow group[D1_MISSION_GROUPS];    // those that stand first
    int groups;
} D1Mission;

int d1_mission_parse(const char* text, D1Mission* m);  // the sidecar's text (live_state.mjs `forGame`); 0: not one

typedef struct {
    uint32_t bundle;  // with index: the group's row in the scripts
    int index;
    float pos[3];
} D1Enemy;
// The enemies that stand in the game now, read only. `peek`: n bytes at an address of the game, 0 when it can't be read.
typedef int (*D1Read)(uint64_t at, void* out, size_t n);
int d1_enemies(D1Read peek, uint64_t image, D1Enemy* out, int max);

typedef struct {
    // drawing. A row's answer: which of its buttons was clicked, `n` for its text, else -1
    int (*fold)(const char* title, int* open);  // a group's heading; 1: it is unfolded
    void (*text)(const char* s, int dim);
    int (*row)(const char* s, const char* const* names, int n);
    int (*buttons)(const char* const* names, int n);
    int (*check)(const char* s, int* on);
    int (*slider)(const char* s, float* v, float lo, float hi, const char* fmt);
    void (*input)(const char* hint, char* s, size_t n);
    void (*copy)(const char* s);
    // the servers on this PC
    const D1Mission* (*mission)(void);           // NULL: none runs
    const char* (*missions)(void);               // the list the start of the session wrote (missions.list); NULL: none
    int (*ask)(const char* command);             // one `sandbox` line (docs/CHECKS.md)
    FILE* (*file)(const char* mode);             // the saved places, in the player's own settings folder
    // the game
    D1Read peek;
    uint64_t image;
    int (*pos)(float pos[3]);
    void (*go)(const float pos[3]);
    void (*damage)(int unhurt, int one_hit);
    void (*ammo)(void);                          // from here on NULL where a version can't
    int (*camera)(float pos[3]);                 // where the free camera is; 0: it isn't free
    int (*travel_here)(void);                    // d1travel.h
    int (*travel_may)(int activity);
    int (*travel_go)(int activity);
} D1Tester;
void d1_tester_page(const D1Tester* t);

// What the page's "On the screen" switched on, over the game's picture (w by h), once per picture. `view`: where the game's
// camera is, its way ahead and up, and its field of view across at 16:9 in radians. `m` is the caller's own, for its thread.
typedef struct {
    float place[3], ahead[3], up[3], fov;
} D1View;
typedef void (*D1Label)(float x, float y, const char* s);  // centred on x
int d1_tester_overlay_on(void);
void d1_tester_overlay(D1Read peek, uint64_t image, const D1Mission* m, const D1View* view, float w, float h, D1Label label);
int d1_view_point(const D1View* view, const float p[3], float w, float h, float* x, float* y);  // 0: behind or beside the picture

#ifdef __cplusplus
}
#endif
