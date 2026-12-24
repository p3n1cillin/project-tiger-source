// SPDX-License-Identifier: GPL-2.0-or-later
#include <assert.h>
#include <stdio.h>

#include "../src/d1rules.h"

int main(void) {
    assert(d1_teleport_allowed("1"));
    assert(!d1_teleport_allowed(NULL) && !d1_teleport_allowed("") && !d1_teleport_allowed("0"));
    assert(d1_language("0") == 0 && d1_language("2") == 2 && d1_language("5") == 5 && d1_language("17") == 17);
    assert(d1_language(NULL) == 1 && d1_language("") == 1 && d1_language("6") == 1 && d1_language("17x") == 1);
    puts("rules_test: ok");
    return 0;
}
