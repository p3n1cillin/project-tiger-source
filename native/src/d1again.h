// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: back in after the servers changed, without the player's two presses (d1again.c).
#pragma once
#include "d1.h"

int d1_again_on(void);                       // the relay client can move this game to another PC
void d1_again_log(const char* s, size_t n);  // what the game prints
int d1_again_cut_off(void);                  // once: the servers changed while the player was in a mission that goes on
u32 d1_again_buttons(u64 now_ms);            // pad buttons to add to the player's
