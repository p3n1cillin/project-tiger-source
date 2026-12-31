// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: how long the player holds the button that calls the Sparrow, for the mods (d1sparrow.c).
#pragma once
#include "d1.h"

void d1_sparrow_frame(void);          // Game:Main, once a frame
void d1_sparrow_wait(int on);         // any thread. 0: not at all, 1: the game's own second
