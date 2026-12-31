// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: how hard the player hits enemies and enemies hit the player, for the mods (d1damage.c).
#pragma once
#include "d1.h"

void d1_damage(int dealt, int taken);  // any thread. In percent of the game's own; 100, 100 is the game's own
void d1_damage_testing(int unhurt, int one_hit);  // over it, for F10 > Tester: enemies' hits are worth nothing; ours kill
