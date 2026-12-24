// SPDX-License-Identifier: GPL-2.0-or-later
// The render pacer's redirect on a synthetic copy of the outer cadence code: the branch is redirected,
// and the block at 0x594a3b, which a second branch enters at 0x594a3f, stays as it was. Also the
// present pacer's sleep margin, with a mocked clock and a late timer.
#define _GNU_SOURCE
#ifdef NDEBUG
#error This standalone regression requires assertions; compile with -UNDEBUG.
#endif
#include <assert.h>
#include <stdio.h>
#include <sys/mman.h>
#include <time.h>
#include <x86intrin.h>

static unsigned long long now_ns, oversleep_ns;
static int test_now(int id, struct timespec* t) {
    (void)id;
    *t = (struct timespec){(time_t)(now_ns / 1000000000), (long)(now_ns % 1000000000)};
    return 0;
}
static int test_wait(int id, int flags, const struct timespec* t, struct timespec* rem) {
    (void)id; (void)flags; (void)rem;
    now_ns = (unsigned long long)t->tv_sec * 1000000000 + t->tv_nsec + oversleep_ns;
    return 0;
}
#undef clock_gettime
#define clock_gettime test_now
#undef clock_nanosleep
#define clock_nanosleep test_wait
#undef _mm_pause
#define _mm_pause() (now_ns += 1000)
#include "../src/d1rate.c"

void d1_log(const char* fmt, ...) { (void)fmt; }
Module* d1_module_by_addr(u64 a) { static Module m; (void)a; return &m; }

static u64 rel32_target(u64 next) { s32 d; memcpy(&d, (void*)(next - 4), 4); return next + (s64)d; }

int main(void) {
    u8* at = (u8*)(EB + 0x594000);
    assert(mmap(at, 0x1000, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS | MAP_FIXED_NOREPLACE, -1, 0) == at);
    u64 branch = EB + CADENCE_BRANCH, add = EB + CADENCE_ADD;

    memcpy((void*)add, cadence_add, sizeof cadence_add);
    assert(!prepare_render_pacer());  // unknown branch: nothing is installed
    memcpy((void*)branch, cadence_branch, sizeof cadence_branch);
    assert(rel32_target(branch + 6) == add);

    assert(prepare_render_pacer());
    g_sim_rate = 30;
    g_render_fps = 60;
    install_render_pacer();
    u64 stub = (u64)g_pacer_stub;
    assert(!memcmp((void*)branch, cadence_branch, 2) && rel32_target(branch + 6) == stub);
    assert(!memcmp((void*)add, cadence_add, sizeof cadence_add));
    // the stub reads the period from host data through r12, which the game's next instruction overwrites
    u64 slot = 0;
    memcpy(&slot, (void*)(stub + 2), 8);
    assert(!memcmp((void*)stub, "\x49\xbc", 2) && !memcmp((void*)(stub + 10), "\x49\x03\x0c\x24", 4));
    assert(slot == (u64)(uintptr_t)&g_render_period && g_render_period == 16667);
    assert(*(u8*)(stub + 14) == 0xE9 && rel32_target(stub + 19) == add + 4);

    // Windows' timer can take 1 ms for a 0.5 ms request: the margin before the final spin covers it.
#ifdef _WIN32
    oversleep_ns = 1000000;
#else
    oversleep_ns = 400000;
#endif
    g_decoupled = 1;
    g_present_mode = PRESENT_EARLY;
    publish_present_cadence(60);
    const u64 period = render_period_for(60) * 1000, t = 1000000000;
    PresentPacer p = {0};
    now_ns = t;
    assert(d1_present_wait(&p, t, t - 2000000, t - 50000) == t && p.result == PACE_RESET);
    p.returned = t + 100000;
    now_ns = t + period - 2000000;
    u64 end = d1_present_wait(&p, now_ns, t + period - 4000000, now_ns - 50000);
    assert(p.result == PACE_WAIT && end > t + period - 2000000 && end <= t + period);
    puts("rate_pacer_test: PASS");
    return 0;
}
