// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: where the Guardian stands, for the Mission sandbox's map, and its "go there" (tools/script-host/src/sandbox_live.mjs).
//
// On This PC only: D1_MISSION_STATE names the folder of this session's mission (d1mission.c), which Our servers' start leaves
// out. me.txt there is written four times a second, `x y z`; go.txt is the sandbox's, taken once.
#include <math.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

#include "d1.h"

int d1_player_pos(float pos[3]);

static int parse(const char* text, float p[3]) {
    char end = 0;
    return sscanf(text, "%f %f %f%c", &p[0], &p[1], &p[2], &end) == 4 && end == '\n' && isfinite(p[0]) && isfinite(p[1]) && isfinite(p[2]);
}

static void* run(void* folder) {
    char me[1200], go[1200], text[128];
    snprintf(me, sizeof me, "%s/me.txt", (const char*)folder);
    snprintf(go, sizeof go, "%s/go.txt", (const char*)folder);
    remove(go);
    for (;; usleep(250000)) {
        float p[3];
        FILE* f;
        if (d1_player_pos(p) && (f = fopen(me, "wb"))) {
            fprintf(f, "%.2f %.2f %.2f\n", p[0], p[1], p[2]);
            fclose(f);
        }
        if (!(f = fopen(go, "rb"))) continue;
        text[fread(text, 1, sizeof text - 1, f)] = 0;
        fclose(f);
        if (!parse(text, p)) continue;  // half written: the next look has it
        remove(go);
        d1_tele_place(p);
    }
    return NULL;
}

void d1_where_start(void) {
    pthread_t t;
    const char* folder = getenv("D1_MISSION_STATE");
    if (folder && *folder && !pthread_create(&t, NULL, run, (void*)folder)) pthread_detach(t);
}
