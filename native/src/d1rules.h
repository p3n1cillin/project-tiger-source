// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: the small rules that need no game to be tested (tools/rules_test.c).
#pragma once

#include <string.h>

// The test teleport is a Test server feature: the launchers leave D1_TELEPORT unset anywhere else.
static inline int d1_teleport_allowed(const char* env) { return env && !strcmp(env, "1"); }

// The system language for sceSystemServiceParamGetInt: the launchers' D1_LAUNCHER_LANGUAGE, one of the ids
// Destiny 1 shipped (Japanese 0 ... Portuguese (Brazil) 17). Unset or anything else: 1, US English.
static inline int d1_language(const char* env) {
    static const char* const ids[] = {"0", "1", "2", "3", "4", "5", "17"};
    for (unsigned i = 0; env && i < sizeof ids / sizeof *ids; i++)
        if (!strcmp(env, ids[i])) return i < 6 ? (int)i : 17;
    return 1;
}
