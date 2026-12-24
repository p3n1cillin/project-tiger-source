// SPDX-License-Identifier: GPL-2.0-or-later
#include <assert.h>
#include <stdio.h>

#include "../src/d1rules.h"

int main(void) {
    assert(d1_teleport_allowed("1"));
    assert(!d1_teleport_allowed(NULL) && !d1_teleport_allowed("") && !d1_teleport_allowed("0"));
    puts("rules_test: ok");
    return 0;
}
