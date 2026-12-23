// SPDX-License-Identifier: GPL-2.0-or-later
// The two parts of the Windows build that run anywhere: the game's printf formatter and the tick conversion.
#ifdef NDEBUG
#error This standalone regression requires assertions; compile with -UNDEBUG.
#endif
#include <assert.h>
#include <stdint.h>
#include <string.h>

#include "d1_ticks.h"
#include "guest_fmt.h"

static __attribute__((sysv_abi)) int fmt(char* b, size_t n, const char* f, ...) {
    __builtin_sysv_va_list ap;
    __builtin_sysv_va_start(ap, f);
    int r = d1_guest_vsnprintf(b, n, f, ap);
    __builtin_sysv_va_end(ap);
    return r;
}
#define IS(want, ...) do { int r = fmt(b, sizeof b, __VA_ARGS__); assert(!strcmp(b, want) && r == (int)strlen(want)); } while (0)

int main(void) {
    char b[256];
    IS("plain 100%", "plain 100%%");
    IS("-5 7 ff 0042|", "%d %u %x %04d|", -5, 7u, 255, 42);
    IS("-1234567890123 18446744073709551615 9", "%ld %lu %zu", -1234567890123LL, UINT64_MAX, (size_t)9);
    IS("44 -1", "%hhu %hd", 300, 65535);
    IS("[   ab][ab   ][abc][abcdef]", "[%*s][%*s][%.*s][%.*s]", 5, "ab", -5, "ab", 3, "abcdef", -1, "abcdef");
    IS("(null) x", "%s %c", (const char*)0, 'x');
    // eleven doubles: the last three come from the stack, the integers from the registers
    IS("1.50 2 3 4.5 5 6 7 8 9 10 11 12 end", "%.2f %g %g %g %d %g %g %g %g %g %g %g %s",
       1.5, 2.0, 3.0, 4.5, 5, 6.0, 7.0, 8.0, 9.0, 10.0, 11.0, 12.0, "end");
    IS("2.500000 7", "%Lf %d", 2.5L, 7);
    IS("w x 1234 z", "%S %C %'d %s", L"w", L'x', 1234, "z");
    IS("1 %k %s", "%d %k %s", 1, 2, "never read");
    int at = -1;
    IS("abcd", "ab%ncd", &at);
    assert(at == 2);
    // truncated: terminated inside the buffer, the full length returned, nothing written past it
    memset(b, '!', sizeof b);
    assert(fmt(b, 6, "%s-%d tail", "abc", 12345) == 14 && !strcmp(b, "abc-1") && b[6] == '!');
    assert(fmt(NULL, 0, "%d", 1234) == 4);

    struct timespec t;
    d1_ticks_to_ts(30ull * 86400 * 10000000 + 1234567, 10000000, &t);  // 30 days at 10 MHz
    assert(t.tv_sec == 30 * 86400 && t.tv_nsec == 123456700);
    d1_ticks_to_ts(400ull * 86400 * 3579545 + 3579544, 3579545, &t);
    assert(t.tv_sec == 400 * 86400 && t.tv_nsec == 999999720);
}
