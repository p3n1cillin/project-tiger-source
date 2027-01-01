// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: the mission that runs on this PC's own servers, for F10 > Tester (d1mission.c).
#pragma once
#include <stddef.h>

#define D1_MISSION_STEPS 64
#define D1_MISSION_WAITS 5
typedef struct {
    char world[64];
    int activity, step, steps;                // activity: -1 when the server's table doesn't say
    char name[D1_MISSION_STEPS][56];          // each step's name in the scripts
    char wait[D1_MISSION_WAITS][128];         // what the scripts wait for now
    int waits;
} D1Mission;

int d1_mission_parse(const char* text, D1Mission* m);  // the sidecar's text (live_state.mjs `forGame`); 0: not one
int d1_mission_now(D1Mission* m);                      // 0: none runs, or these aren't this PC's servers. Reads at most once a second

// A report through the launcher (D1_REPORT_REQUEST, D1_REPORT_RESULT; tools/launcher/src/ingame_report.cpp), as the emulator's panel
// sends it: log and facts are the launcher's, with the screenshot that is taken right after this. 0: no launcher listens.
int d1_report_ready(void);
int d1_report_ask(const float* pos, const char* note);  // 0: it couldn't be handed over
int d1_report_answer(char* out, size_t n);              // 1: what came of it, once; 0: nothing new
int d1_mission_ask(const char* command);               // one `sandbox` command (docs/TESTING.md); 0: it couldn't be handed over
