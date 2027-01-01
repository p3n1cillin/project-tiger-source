// SPDX-License-Identifier: GPL-2.0-or-later
// A lab library (d1lab.h): `x y z` in $D1_LAB_DIR/go takes the Guardian there, `1 1` in
// $D1_LAB_DIR/god keeps enemies from hurting them and makes one hit kill (`0 0`: as in the game), and $D1_LAB_DIR/pos says about twice a second
// where they stand and which way they look (degrees; 0 along x, 90 along y), for scripts around the game.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "d1lab.h"

static const D1LabApi* api;
static const char* file(const char* name) {
    static char path[512];
    const char* dir = getenv("D1_LAB_DIR");
    snprintf(path, sizeof path, "%s/%s", dir && *dir ? dir : "/tmp", name);
    return path;
}

void lab_start(const D1LabApi* a) { api = a; }

void lab_tick(void) {
    static int n;
    float p[3], to[3], f[2];
    u64 player, unit;
    if (!(n % 15)) {  // `width height` in $D1_LAB_DIR/scene: the size the scene is drawn at from now on (d1scene.c)
        int w, h;
        FILE* z = fopen(file("scene"), "r");
        if (z) {
            if (fscanf(z, "%d %d", &w, &h) == 2) {
                *(u16*)(D1_EBOOT + 0x18DCC58) = (u16)w;
                *(u16*)(D1_EBOOT + 0x18DCC5C) = (u16)h;
                api->log("[lab] scene %dx%d", w, h);
            }
            fclose(z);
            remove(file("scene"));
        }
    }
    if (++n % 15 || !api->unit(&player, &unit) || !api->pos(p)) return;
    FILE* q = fopen(file("go"), "r");
    if (q) {
        int k = fscanf(q, "%f %f %f", to, to + 1, to + 2);
        fclose(q);
        remove(file("go"));
        if (k == 3) api->move(to);
    }
    int unhurt, one_hit;
    if ((q = fopen(file("god"), "r"))) {
        if (fscanf(q, "%d %d", &unhurt, &one_hit) == 2) api->damage(unhurt, one_hit);
        fclose(q);
        remove(file("god"));
    }
    if (!api->valid(unit + 0x230, sizeof f) || !(q = fopen(file("pos.new"), "w"))) return;
    memcpy(f, (void*)(unit + 0x230), sizeof f);
    fprintf(q, "%.2f %.2f %.2f yaw %.0f\n", p[0], p[1], p[2], atan2f(f[1], f[0]) * 57.29578f);
    fclose(q);
    char from[512];
    snprintf(from, sizeof from, "%s", file("pos.new"));
    rename(from, file("pos"));
}
