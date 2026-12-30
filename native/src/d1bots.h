// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
enum { D1_BOTS_N = 6 };                          // g_set.bots: bit i stands for d1_bots_names[i] (matchbots.py BOT_BITS)
extern const char* const d1_bots_names[D1_BOTS_N];
int d1_bots_available(void);                     // this session can have bots
void d1_bots_poll(void);                         // starts them once one is on
