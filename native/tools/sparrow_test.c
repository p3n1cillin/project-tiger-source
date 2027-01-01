// SPDX-License-Identifier: GPL-2.0-or-later
// The Sparrow without the second its button is held (d1sparrow.c), on a small stand-in for the game: a Guardian, his record, his six abilities
// and the program that says how long, laid out as 56578 has them, and what the ability does with its button in a tick. With D1_EBOOT, every code
// check against the executable. No game, no window.
// Run from native/.
#include <assert.h>
#ifdef NDEBUG
#error assertions required
#endif
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

static long clock_now = 1000;
static int test_time(struct timespec* t) { t->tv_sec = clock_now / 1000; t->tv_nsec = clock_now % 1000 * 1000000; return 0; }
#include "../src/d1sparrow.h"
#undef clock_gettime
#define clock_gettime(id, t) test_time(t)
#include "../src/d1sparrow.c"

#define CODE 0x1019000
static u8 image[0x2680000], pages[0x4000 * 0x40];
// what may change: all in one, so that a test can hold it against what it was
static struct { u8 player[0x2AF0], unit[0x100], held[0x700], ability[6][0xD00], content[2][0x700]; } game, before;
static u8 entries[9][0x40];
static int within(u64 at, u64 n, const void* p, size_t size) { return at >= (u64)(uintptr_t)p && at + n <= (u64)(uintptr_t)p + size; }
static int checked, gone = -1;  // gone: which of the two contents isn't there any more
int d1_mem_valid(u64 at, u64 n) {
    checked++;
    if (gone >= 0 && within(at, 1, game.content[gone], sizeof game.content[gone])) return 0;
    return within(at, n, image, sizeof image) || within(at, n, pages, sizeof pages) || within(at, n, &game, sizeof game) || within(at, n, entries, sizeof entries);
}
static char said[1024];
static int lines;
void d1_log(const char* fmt, ...) {
    va_list ap;
    va_start(ap, fmt);
    vsnprintf(said, sizeof said, fmt, ap);
    va_end(ap);
    lines++;
}
static u64 at(const void* p) { return (u64)(uintptr_t)p; }
static void put4(void* p, u32 v) { memcpy(p, &v, 4); }
static void put8(void* p, u64 v) { memcpy(p, &v, 8); }

// ---- the stand-in ----
enum { ENTITY = 0x4C21, HOLDER = 0x4321, SPARROW_SLOT = 5, RECORD = 0x80A6A007, CONTENT = 0x80B1A08E, CURVE = 0x360, CONSTANT = 0x5E0 };
static int alive, stage, asked_stage;

int d1_local_unit(u64* p, u64* u) { *p = at(game.player); *u = at(game.unit); return alive; }
int d1_object(u32 handle, u64* o) { *o = at(game.held); return handle == HOLDER; }
static u32 PS4_SYSV_ABI stage_now(void) { asked_stage++; return (u32)stage; }

static void (*before_tick)(u64* regs, float* xmm);
static int detours, no_room;
int d1_detour(u64 va, const u8* span, u32 len, void (*cb)(u64* regs, float* xmm)) {
    assert(va == 0x617090 && len == 6 && !memcmp(image + va, span, len));
    detours++;
    before_tick = cb;
    return !no_room;
}

static void content_at(int i, u32 handle, const void* thing) {
    u8 *p = pages + (handle >> 13 & (handle >> 31 ? 0x3FFF : 0x3FF)) * 0x40, *e = entries[i] + 16;
    put8(p + 0x10, at(e) - (u64)(handle & 0x1FFF) * 24);
    put4(p + 0x30, 24);
    put4(p + 0x34, 0xFFFFFFFF);
    put8(e + 8, at(e) - at(thing));  // the entry says how far away it lies
}
// The time to hold, as 0x80B1A08E has it from 0x1360 on (here 0x1000 nearer)
static void time_to_hold(u8* c) {
    static const u8 steps[8] = {0x34, 0, 0x3C, 1, 0x02, 0x3E, 0, 0};
    put8(c + CURVE + 0x18, 7);
    put8(c + CURVE + 0x20, 0x230);
    put8(c + CURVE + 0x28, 1);
    put8(c + CURVE + 0x30, 0x240);
    put4(c + CURVE + 0x40, 1);
    memcpy(c + CURVE + 0x20 + 0x230 + 16, steps, 8);
    for (int i = 0; i < 4; i++) put4(c + CONSTANT + 4 * i, 0x3F800000);
}
static float second(int c) {
    float v[4];
    memcpy(v, game.content[c] + CONSTANT, sizeof v);
    assert(v[0] == v[1] && v[0] == v[2] && v[0] == v[3]);
    return v[0];
}
static void frame(void) { clock_now += 16; d1_sparrow_frame(); }
static void soon(void) { for (int i = 0; i < 8; i++) frame(); }  // it looks ten times a second

static void begin(void) {
    gone = -1;
    alive = 1;
    d1_sparrow_wait(1);
    clock_now += 1000;
    soon();
    memset(&game, 0, sizeof game);
    put8(image + 0x1A238A0, at(image + 0x100));
    put8(image + 0x100, at(pages));
    put4(image + 0x267FE58 + (ENTITY >> 5 & 0xFF) * 4, 1u << (ENTITY & 31));
    put4(game.unit + 0x2C, ENTITY);
    put4(game.player + 0x2708, RECORD);
    put4(game.player + 0x2828, HOLDER);
    for (int i = 0; i < 6; i++) {
        u32 handle = 0x80A6C000u + (u32)i * 0x2000 + 3;
        content_at(i, handle, game.ability[i] - 0x40);
        put4(game.held + 0x450 + i * 0x30 + 0x18, handle);
        put8(game.held + 0x450 + i * 0x30 + 0x20, 0x40);
        put4(game.ability[i] + 0x2C, ENTITY);
        put4(game.ability[i] + 0x244, (u32)i);
    }
    u8* s = game.ability[SPARROW_SLOT];
    put4(s + 0xBF8, RECORD);
    put4(s + 0xC00, CONTENT);
    put8(s + 0xC08, CURVE);
    for (int i = 0; i < 2; i++) time_to_hold(game.content[i]);
    content_at(6, CONTENT, game.content[0]);
    stage = 7;
    memcpy(&before, &game, sizeof game);
    lines = checked = asked_stage = 0;
    said[0] = 0;
}
static int same(void) { return !memcmp(&before, &game, sizeof game); }

// ---- a tick of the ability, as 0x5AB1A0, 0x5AB5D0 and 0x617090 have it for an ability of its kind (2: as long as the button is held) ----
enum { DOWN = 0x34 + SPARROW_SLOT, NAV = 0x3A, BIT = 1 << (SPARROW_SLOT + 7) };
static struct { u8 now[0xDC], last[0xDC]; int hooked, nav, ghost, no, later, start, made, let_go; float held; } t;
static u32 pressed_bits(void) { u32 v; memcpy(&v, t.now + 4, 4); return v; }
static void call_hook(void* ability, void* now, void* last) {
    u64 regs[16] = {0};
    float xmm[128];
    regs[9] = at(ability);
    regs[10] = at(now);
    regs[13] = at(last);
    before_tick(regs, xmm);
}
static void tick(int down, int ms) {
    u8* a = game.ability[SPARROW_SLOT];
    memset(t.now, 0, sizeof t.now);
    t.now[DOWN] = (u8)down;
    t.now[NAV] = (u8)t.nav;
    if ((down || a[0x5E1] == 1) && (!a[0x248] || a[0x5E1])) put4(t.now + 4, BIT);
    if (t.hooked) {
        u8 now[0xDC], last[0xDC];
        memcpy(now, t.now, sizeof now);
        memcpy(last, t.last, sizeof last);
        call_hook(a, t.now, t.last);
        assert(!down || (!memcmp(now, t.now, sizeof now) && !memcmp(last, t.last, sizeof last)));  // a button that is down is the game's
    }
    if (!a[0x5E1] && pressed_bits() & BIT && !a[0xC30] && !t.start) t.start = 1 + t.later;  // an action is asked for
    a[0xC30] = (u8)(!t.nav || !t.last[NAV] ? 7 : t.no ? t.no : t.ghost ? 0 : 6);
    if (a[0x5E1] == 1) {
        if (!t.now[DOWN]) t.let_go = 1;
        t.held += (float)ms / 1000;
        if (!t.let_go && t.nav && !a[0xC30]) {
            if (t.held > second(0)) a[0x5E1] = 2, t.made++;
        } else if (t.held > 0.05f) a[0x5E1] = 0;
    } else if (a[0x5E1] == 2 && !(pressed_bits() & BIT)) a[0x5E1] = 0;
    if (t.start && !--t.start && !a[0x5E1]) a[0x5E1] = 1, t.held = 0, t.let_go = 0;  // the action starts it
    memcpy(t.last, t.now, sizeof t.last);
    clock_now += ms;
    d1_sparrow_frame();
}
static void nav_mode(int hooked, int ms) {  // open, with the Ghost's action begun
    memset(&t, 0, sizeof t);
    t.hooked = hooked;
    t.nav = t.ghost = 1;
    d1_sparrow_wait(0);
    soon();
    tick(0, ms);
    tick(0, ms);
}

// The mod off: a frame costs one look at a flag. It reads nothing of the game and writes nothing
static void nobody_asks(void) {
    static u8 was[sizeof image];
    begin();
    memcpy(was, image, sizeof image);
    for (int i = 0; i < 1000; i++) frame();
    assert(!checked && !asked_stage && !lines && same() && !memcmp(was, image, sizeof image));
}

static void pressed_and_not_held(void) {
    begin();
    d1_sparrow_wait(0);
    soon();
    assert(second(0) == 0 && second(1) == 1 && lines == 1 && strstr(said, "when its button is pressed"));
    for (int i = 0; i < 4; i++) put4(before.content[0] + CONSTANT + 4 * i, 0);
    assert(same());  // that constant and nothing else
    checked = 0;
    for (int i = 0; i < 625; i++) frame();  // ten seconds
    assert(lines == 1 && same() && asked_stage <= 102);
    d1_sparrow_wait(1);
    frame();  // at once
    assert(second(0) == 1 && lines == 2 && strstr(said, "for a second again"));
    for (int i = 0; i < 4; i++) put4(before.content[0] + CONSTANT + 4 * i, 0x3F800000);
    assert(same());
    checked = asked_stage = 0;
    for (int i = 0; i < 1000; i++) frame();
    assert(!checked && !asked_stage && lines == 2);
}

// The Crucible's interface is stage 8, the Tower's 9, orbit's 5
static void only_in_missions_and_patrols(void) {
    for (int i = 0; i < 12; i++) {
        begin();
        stage = i;
        d1_sparrow_wait(0);
        soon();
        assert(second(0) == (i == 7 ? 0 : 1) && lines == (i == 7));
    }
    stage = 7;
    soon();
    assert(second(0) == 0);
    stage = 8;  // a match right after a patrol
    soon();
    assert(second(0) == 1 && strstr(said, "again"));
    stage = 7;
    soon();
    assert(second(0) == 0 && lines == 3);
}

static void who_decides(void) {
    u8* bits = image + 0x267FE58 + (ENTITY >> 5 & 0xFF) * 4;
    begin();
    put4(bits, ~(1u << (ENTITY & 31)));
    d1_sparrow_wait(0);
    soon();
    assert(second(0) == 1 && !lines);
    put4(bits, 1u << (ENTITY & 31));
    soon();
    assert(second(0) == 0);
    put4(bits, 0);
    soon();
    assert(second(0) == 1);
}

// Presses of 1 to 16 ticks. The action that starts the ability comes about a tenth of a second after the press
static const int k_ms[] = {33, 16, 8}, k_ticks[] = {1, 2, 4, 8, 16};
static void quick_presses(void) {
    for (int hooked = 0; hooked < 2; hooked++)
        for (int m = 0; m < 3; m++)
            for (int k = 0; k < 5; k++)
                for (int later = 0; later * k_ms[m] <= 100; later++) {
                    begin();
                    nav_mode(hooked, k_ms[m]);
                    t.later = later;
                    int came = 0;
                    for (int n = 1; n <= 40; n++) {
                        tick(n <= k_ticks[k], k_ms[m]);
                        if (t.made && !came) came = n;
                        else if (came) assert(t.now[DOWN] == (n <= k_ticks[k]));  // nothing is kept any more
                        if (came && n == came + 2) t.nav = 0;                     // the game closes it
                    }
                    // without the hook the button must be down in the first tick that counts
                    int want = hooked || k_ticks[k] >= later + 2 ? later + 2 : 0;
                    if (came != want || t.made > 1) {
                        fprintf(stderr, "a press of %d ticks of %d ms, start after %d: tick %d, not %d\n", k_ticks[k], k_ms[m], later, came, want);
                        abort();
                    }
                    assert(!t.now[DOWN] && !pressed_bits());
                }
}

// Pressed before the Ghost's action has begun: kept until it has, for a second at most
static void pressed_too_early(void) {
    for (int ms = 8; ms <= 33; ms += 25)
        for (int wait = 100; wait <= 1500; wait += 100) {
            begin();
            nav_mode(1, ms);
            t.ghost = 0;
            tick(0, ms);
            tick(1, ms);
            for (int passed = ms; passed < 2000; passed += ms) {
                t.ghost = passed >= wait;
                tick(0, ms);
                assert(passed < 1000 || !t.now[DOWN]);
            }
            assert(t.made == (wait < 1000));
        }
}

// In the very first tick of Nav Mode the game says there is none yet
static void pressed_with_nav_mode(void) {
    begin();
    nav_mode(1, 33);
    t.nav = 0;
    tick(0, 33);
    tick(0, 33);
    t.nav = 1;
    tick(1, 33);
    for (int n = 0; n < 5; n++) tick(0, 33);
    assert(t.made == 1);
}

static void what_ends_a_press(void) {
    static const u8 k_no[] = {1, 2, 3, 4, 5, 8};
    for (size_t i = 0; i < sizeof k_no; i++) {  // the game's reasons why no Sparrow can come: it doesn't come later either
        begin();
        nav_mode(1, 33);
        t.no = k_no[i];
        tick(0, 33);
        tick(1, 33);
        for (int n = 0; n < 5; n++) { tick(0, 33); assert(!t.now[DOWN] && !pressed_bits()); }
        t.no = 0;
        for (int n = 0; n < 9; n++) { tick(0, 33); assert(!t.now[DOWN]); }
        assert(!t.made);
    }
    begin();  // Nav Mode closed by the player, and open again
    nav_mode(1, 33);
    t.ghost = 0;
    tick(0, 33);
    tick(1, 33);
    tick(0, 33);
    assert(t.now[DOWN]);
    t.nav = 0;
    tick(0, 33);
    assert(!t.now[DOWN] && !pressed_bits());
    t.nav = t.ghost = 1;
    for (int n = 0; n < 9; n++) { tick(0, 33); assert(!t.now[DOWN]); }
    assert(!t.made);
    begin();  // nobody pressed it
    nav_mode(1, 33);
    for (int n = 0; n < 40; n++) { tick(0, 33); assert(!t.now[DOWN] && !pressed_bits()); }
    begin();  // a press that has done its work is held, and no new one
    nav_mode(1, 33);
    t.ghost = 0;
    tick(0, 33);
    tick(1, 33);
    game.ability[SPARROW_SLOT][0x248] = 1;
    tick(0, 33);
    assert(t.now[DOWN] && !pressed_bits());
    begin();  // and to the game it was down all along: the tick before says so too
    nav_mode(1, 33);
    t.ghost = 0;
    tick(0, 33);
    tick(1, 33);
    memset(t.now, 0, sizeof t.now);
    memset(t.last, 0, sizeof t.last);
    t.now[NAV] = 1;
    put4(t.now + 4, 0x81000001);  // other buttons
    call_hook(game.ability[SPARROW_SLOT], t.now, t.last);
    assert(pressed_bits() == (0x81000001 | BIT));
    put4(t.now + 4, 0);
    for (int i = 0; i < 0xDC; i++) assert(t.now[i] == (i == DOWN || i == NAV) && t.last[i] == (i == DOWN));
}

// With the mod off, and wherever it does nothing, the hook doesn't even look: these addresses can't be read
static void not_a_look(void) {
    void* nowhere = (void*)(uintptr_t)16;
    begin();
    soon();
    call_hook(game.ability[SPARROW_SLOT], nowhere, nowhere);
    call_hook(nowhere, nowhere, nowhere);
    for (int i = 0; i < 5; i++) {
        begin();
        nav_mode(1, 33);
        tick(1, 33);
        call_hook(game.ability[4], nowhere, nowhere);  // another Guardian's
        if (i == 0) stage = 8;
        if (i == 1) stage = 9;
        if (i == 2) alive = 0;
        if (i == 3) put4(image + 0x267FE58 + (ENTITY >> 5 & 0xFF) * 4, 0);
        if (i == 4) d1_sparrow_wait(1);
        soon();
        call_hook(game.ability[SPARROW_SLOT], nowhere, nowhere);
    }
    begin();  // the time to hold stays, so a press isn't kept
    put4(game.content[0] + CURVE + 0x18, 8);
    d1_sparrow_wait(0);
    soon();
    call_hook(game.ability[SPARROW_SLOT], nowhere, nowhere);
    begin();
    nav_mode(1, 33);
    put4(game.ability[SPARROW_SLOT] + 0x244, 6);  // no slot
    call_hook(game.ability[SPARROW_SLOT], nowhere, nowhere);
}

static void death_and_other_places(void) {
    begin();
    d1_sparrow_wait(0);
    soon();
    alive = 0;
    soon();
    alive = 1;
    soon();
    assert(second(0) == 0 && lines == 1);  // nothing said at every death
    // off without a Guardian: the second is back all the same
    alive = 0;
    d1_sparrow_wait(1);
    frame();
    assert(second(0) == 1 && lines == 2);
    // the content came to lie somewhere else
    begin();
    d1_sparrow_wait(0);
    soon();
    content_at(6, CONTENT, game.content[1]);
    soon();
    assert(second(1) == 0);
    d1_sparrow_wait(1);
    frame();
    assert(second(1) == 1);
    // or isn't there any more, or something else is in its place
    begin();
    d1_sparrow_wait(0);
    soon();
    gone = 0;
    d1_sparrow_wait(1);
    frame();
    gone = -1;
    assert(second(0) == 0);
    begin();
    d1_sparrow_wait(0);
    soon();
    memset(game.content[0], 0x55, sizeof game.content[0]);
    d1_sparrow_wait(1);
    frame();
    for (size_t i = 0; i < sizeof game.content[0]; i++) assert(game.content[0][i] == 0x55);
}

static void nothing_it_is_not_sure_of(void) {
    u8 *s = game.ability[SPARROW_SLOT], *held = game.held + 0x450 + SPARROW_SLOT * 0x30, *c = game.content[0] + CURVE;
    const struct { const char* what; u8* where; u32 value; int said; } broken[] = {
        {"another's ability", s + 0x2C, ENTITY + 1, 0}, {"another slot", s + 0x244, 4, 0},          {"another record", s + 0xBF8, RECORD + 1, 0},
        {"no ability", held + 0x18, 0xFFFFFFFF, 0},     {"ability 0", held + 0x18, 0, 0},           {"far away", held + 0x24, 0x7FFF, 0},
        {"no abilities", game.player + 0x2828, 0xFFFFFFFF, 0}, {"no record", game.player + 0x2708, 0xFFFFFFFF, 0},
        {"no program", s + 0xC00, 0xFFFFFFFF, 1},       {"a program far away", s + 0xC0C, 0x7FFF, 1}, {"more steps", c + 0x18, 8, 1},
        {"other steps", c + 0x20 + 0x230 + 16, 0x01023C34, 1}, {"steps far away", c + 0x24, 0x7FFF, 1}, {"two constants", c + 0x28, 2, 1},
        {"constants far away", c + 0x34, 0x7FFF, 1},    {"another kind", c + 0x44, 1, 1},           {"half a second", c + 0x280 + 12, 0x3F000000, 1},
    };
    for (size_t i = 0; i < sizeof broken / sizeof *broken; i++) {
        begin();
        put4(broken[i].where, broken[i].value);
        memcpy(&before, &game, sizeof game);
        d1_sparrow_wait(0);
        soon();
        soon();
        if (!same()) { fprintf(stderr, "%s: it went ahead\n", broken[i].what); abort(); }
        assert(lines <= broken[i].said);
        d1_sparrow_wait(1);
        frame();
        assert(same());
    }
    begin();  // no record yet, for the player or for the ability
    put4(game.player + 0x2708, 0xFFFFFFFF);
    put4(s + 0xBF8, 0xFFFFFFFF);
    d1_sparrow_wait(0);
    soon();
    assert(second(0) == 1 && !lines);
    begin();  // two abilities with the record: the one in its own slot
    put4(game.ability[2] + 0xBF8, RECORD);
    put4(game.ability[2] + 0x244, 5);
    d1_sparrow_wait(0);
    soon();
    assert(second(0) == 0);
}

static void said_once(void) {
    // the first time it isn't sure of the program, and never again
    begin();
    put4(game.content[0] + CURVE + 0x18, 8);
    d1_sparrow_wait(0);
    soon();
    assert(lines == 1 && strstr(said, "isn't what build 56578 has"));
    for (int i = 0; i < 100; i++) frame();
    assert(lines == 1);
}

static void other_build(void) {
    begin();
    detours = 0;
    d1_sparrow_install();
    assert(!g_bound && !detours && !lines);  // nothing said while nobody asks
    g_stage = stage_now;
    soon();
    assert(!lines);
    d1_sparrow_wait(0);
    soon();
    assert(lines == 1 && strstr(said, "unexpected code at eboot+0x788dd0") && same() && !asked_stage);
    soon();
    assert(lines == 1);  // said once
}

static void eboot_sites(const char* path) {
    FILE* f = fopen(path, "rb");
    assert(f);
    assert(!fseek(f, 0x4000, SEEK_SET) && fread(image, 1, CODE, f) == CODE);
    fclose(f);
    assert(!other_code());
    for (size_t i = 0; i < sizeof k_code / sizeof *k_code; i++)
        for (int b = 0; b < SUM_BYTES; b++) {
            image[k_code[i].va + b] ^= 1;
            assert(other_code() == k_code[i].va);
            image[k_code[i].va + b] ^= 1;
        }
    g_bound = detours = 0;
    d1_sparrow_install();
    assert(g_bound == 1 && detours == 1 && at((void*)(uintptr_t)g_stage) == g_image + 0x788DD0);
    no_room = 1;
    d1_sparrow_install();
    assert(!g_bound && g_other == 0x617090);
}

int main(void) {
    g_image = at(image);
    g_stage = stage_now;
    g_bound = 1;
    before_tick = on_tick;
    nobody_asks();
    pressed_and_not_held();
    only_in_missions_and_patrols();
    who_decides();
    quick_presses();
    pressed_too_early();
    pressed_with_nav_mode();
    what_ends_a_press();
    death_and_other_places();
    said_once();
    not_a_look();
    nothing_it_is_not_sure_of();
    other_build();
    const char* eboot = getenv("D1_EBOOT");
    if (eboot && *eboot) eboot_sites(eboot);
    else puts("sparrow_test: D1_EBOOT not set, addresses not checked against the executable");
    puts("sparrow_test: PASS");
    return 0;
}
