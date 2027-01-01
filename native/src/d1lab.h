// SPDX-License-Identifier: GPL-2.0-or-later
// d1native, lab builds only (`make clean; make LAB=1`, Linux): a library of your own that the running game loads again whenever its
// file changes, so an experiment needs no new start. A released game has none of this.
//
//   cc -shared -fPIC -O2 -Isrc -o /tmp/lab.so my_experiment.c      with D1_LAB_PLUGIN=/tmp/lab.so set for the game
#pragma once
#include "d1.h"

typedef struct {
    void (*log)(const char* fmt, ...);
    int (*valid)(u64 address, u64 length);
    // d1_detour's hook, but yours to change: the next version of the library may hook the same place again.
    int (*hook)(u64 image_offset, const u8* span, u32 len, void (*cb)(u64* regs, float* xmm));
    int (*unit)(u64* player, u64* unit);  // our Guardian's; 0 while there is none
    int (*pos)(float pos[3]);
    void (*move)(const float pos[3]);     // on the next tick; needs D1_TELEPORT=1
    void (*damage)(int unhurt, int one_hit);
} D1LabApi;

// What the library has: both on Game:Main. `lab_tick` runs once a simulation tick; `lab_start` once per load.
void lab_start(const D1LabApi* api);
void lab_tick(void);

void d1_lab_tick(void);  // d1lab.c, from d1_tele_tick
