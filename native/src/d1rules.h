// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: the small rules that need no game to be tested (tools/rules_test.c).
#pragma once

#include <string.h>

// The test teleport is a Test server feature: the launchers leave D1_TELEPORT unset anywhere else.
static inline int d1_teleport_allowed(const char* env) { return env && !strcmp(env, "1"); }
