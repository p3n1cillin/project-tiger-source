// SPDX-License-Identifier: GPL-2.0-or-later
// Windows: with something at the eboot's address, the program starts again with the room free, and its exit code comes back.
#ifdef NDEBUG
#undef NDEBUG
#endif
#include <assert.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "win32/room.h"

void d1_log(const char* f, ...) {
    va_list ap;
    va_start(ap, f);
    vprintf(f, ap);
    va_end(ap);
    puts("");
}

int main(int argc, char** argv) {
    const u64 size = 0x3000000;
    if (argc < 2) {  // the test: the same program, told to find its room taken
        char cmd[MAX_PATH + 16];
        snprintf(cmd, sizeof cmd, "\"%s\" game", argv[0]);
        int code = system(cmd);
        printf("low_room_test: exit code %d\n", code);
        assert(code == 7);
        return 0;
    }
    if (!GetEnvironmentVariableW(L"D1_ROOM_KEPT", NULL, 0)) VirtualAlloc((void*)(D1_EBOOT + 0x10000), 0x10000, MEM_RESERVE | MEM_COMMIT, PAGE_READWRITE);
    d1w_make_room(D1_EBOOT, size);
    assert(!GetEnvironmentVariableW(L"D1_ROOM_KEPT", NULL, 0));
    return VirtualAlloc((void*)D1_EBOOT, size, MEM_RESERVE | MEM_COMMIT, PAGE_READWRITE) == (void*)D1_EBOOT ? 7 : 1;
}
