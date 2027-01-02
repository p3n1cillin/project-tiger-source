// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
enum { D1_BOTS_FIRST = 1, D1_BOTS_N = 6 };                          // g_set.bots: bit i stands for d1_bots_names[i] (matchbots.py BOT_BITS). The Crucible, bit 0, is no choice any more: the servers fill it
extern const char* const d1_bots_names[D1_BOTS_N];
int d1_bots_available(void);                     // this session can have bots
void d1_bots_poll(void);                         // starts their program with the game
