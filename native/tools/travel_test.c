// SPDX-License-Identifier: GPL-2.0-or-later
// From a social space or a patrol straight to a destination (d1travel.c), on a small stand-in for the game: a fireteam's
// goal, the record of the activity to come, what the way out and orbit do with it (56578: 0x7A5506 and 0x7ACA89), and the
// loader of the interface's packages (0xAC4CA0) under the Director. With D1_EBOOT, every address and code check against the executable. No game, no window. Run from native/.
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
#include "../src/d1travel.h"
#undef clock_gettime
#define clock_gettime(id, t) test_time(t)
#include "../src/d1travel.c"

static int again_on, cut_off;
int d1_again_on(void) { return again_on; }
int d1_again_cut_off(void) { int was = cut_off; cut_off = 0; return was; }

static u8 image[0x11C4000];
int d1_mem_valid(u64 at, u64 n) { return at >= (u64)(uintptr_t)image && at + n <= (u64)(uintptr_t)image + sizeof image; }
static char said[1024];
void d1_log(const char* fmt, ...) {
    va_list ap;
    va_start(ap, fmt);
    vsnprintf(said, sizeof said, fmt, ap);
    va_end(ap);
}

// ---- the stand-in ----
static struct { u32 mode, state, goal, reason, stage; int leads, goal_taken; u16 playing; Launch record; int launched, tier, calls, looks; } w;
static int no_guardian, tiers;
static u32 activity_type;  // its name's hash
static struct {
    Packages p;
    u8 heap[0x60], screens[0x200], *heap_at;
    Launch chosen;
    int data, menu, load_frames, load_fails, no_screen, opened, closed, never_shows;
    char did[256];
} ui;
#define OPEN_NOW (*(u64*)(ui.screens + OPEN_CLASSES))

static u8 PS4_SYSV_ABI g_mode_is(u32 m) { w.calls++; return w.mode == m; }
static u32 PS4_SYSV_ABI g_state(void) { return w.state; }
static u32 PS4_SYSV_ABI g_goal(u32 f) { assert(!f); return w.goal; }
static u32 PS4_SYSV_ABI g_stage(void) { return w.stage; }
static u8 PS4_SYSV_ABI g_leads(u32 f) { assert(!f); return (u8)w.leads; }
static u16 PS4_SYSV_ABI g_playing(void) { return w.playing; }
static void* PS4_SYSV_ABI g_player(u32 what) { assert(what == 4); return no_guardian ? NULL : &w; }
static void* PS4_SYSV_ABI g_activity(u32 a) {
    static u8 definition[0xC0];
    w.looks += a != w.playing;
    definition[ACTIVITY_TYPE] = 21;
    return a < 653 ? definition : NULL;
}
static u8 PS4_SYSV_ABI g_needs_addon(u32 a) { return a == 94; }
static u8 PS4_SYSV_ABI g_let_in(void* p, u32 a) { assert(p == &w); return a != 160; }
static void PS4_SYSV_ABI g_size_fits(u32 a, Start* s) { s->activity = (u16)a; s->status = a == 12 ? 8 : 0; s->who = 0; }
static u8 PS4_SYSV_ABI g_has_tiers(void* p, u32 a) { assert(p == &w && a); return (u8)tiers; }
static u8 PS4_SYSV_ABI g_tier(void* p, u32 a) { assert(p == &w && a); return 1; }
static Launch* PS4_SYSV_ABI g_record(void) { return &w.record; }
static void PS4_SYSV_ABI g_clear(Launch* l) { memset(l, 0, sizeof *l); l->activity = l->variant = 0xFFFF; l->tier = 0xFF; }
static void PS4_SYSV_ABI g_note(Launch* r, const Launch* l) { *r = *l; }
static u8 PS4_SYSV_ABI g_set_goal(u32 f, u32 state, u32 reason) {
    assert(!f);
    if (!w.goal_taken) return 0;
    w.goal = state;
    w.reason = reason;
    return 1;
}

static u8 session[0xC00];
static const u8* PS4_SYSV_ABI g_session(u32 f) { assert(!f); return session; }
static void* PS4_SYSV_ABI g_content(void) { return &ui; }
static const u32* PS4_SYSV_ABI g_type(void* content, u32 type) { assert(content == &ui && type == 21); return &activity_type; }
static void PS4_SYSV_ABI g_director_data(u32 on) { ui.data = (int)on; }
static const Launch* PS4_SYSV_ABI g_chosen(void) { return &ui.chosen; }
static u8 PS4_SYSV_ABI g_choose_nothing(void) { g_clear(&ui.chosen); return 1; }
static u8 PS4_SYSV_ABI g_menu_is_up(u32 player) { assert(!player); return (u8)ui.menu; }
static u8* PS4_SYSV_ABI g_screens(void) { return ui.screens; }
static void* PS4_SYSV_ABI g_open(const u32* screen, u8* screens, u32 on_top, u32 player, void* before, s32 stage, u32 needs_pad) {
    assert(*screen == 0x6E0C7823 && screens == ui.screens && on_top == 1 && player == 4 && before == screens + 0x108 && stage == -1 && !needs_pad);
    assert(ui.p.loaded >> 7 & 1 && ui.data);  // never without its pages
    if (ui.no_screen) return NULL;
    ui.opened++;
    return ui.screens;
}
static void PS4_SYSV_ABI g_close(u8* screens, u32 class) { assert(screens == ui.screens && class == 0x20); ui.closed++; OPEN_NOW &= ~(1ull << 32); }

// the loader, as it runs once a frame after d1_travel_frame (0xAC4CA0 with 0xAC4EF0, 0xAC5130 and 0xAC5470)
static void did(const char* what, u32 package) { snprintf(ui.did + strlen(ui.did), sizeof ui.did - strlen(ui.did), "%s%u ", what, package); }
static void loader(void) {
    Packages* p = &ui.p;
    if (p->busy == 1 && p->step == 0) {
        while (p->lives > p->keep) {
            u32 gone = p->live[--p->lives].package;
            did("-", gone);
            p->loaded &= (u16)~(1 << gone);
        }
        for (; p->lives < p->wants; p->lives++) {
            assert(p->lives < 5);
            did("+", p->live[p->lives].package = p->wanted[p->lives]);
        }
        p->step = 1;
        ui.load_frames = 3;
        return;
    }
    if (p->busy == 1 && p->step == 1) {
        if (p->keep < p->lives && (ui.load_fails || --ui.load_frames > 0)) return;
        for (u64 i = p->keep; i < p->lives; i++) p->loaded |= 1 << p->live[i].package;
        p->step = 2;
        return;
    }
    if (p->busy == 1) p->busy = 0, p->step = ~0u;
    u16 set = p->of_stage[w.stage];
    if (set == p->loaded) return;
    p->wants = 0;
    for (u32 i = 0; i < 11; i++)
        if (set >> i & 1) p->wanted[p->wants++] = i;
    p->keep = p->lives < p->wants ? p->lives : p->wants;
    while (p->keep && p->live[p->keep - 1].package != p->wanted[p->keep - 1]) p->keep--;
    if (p->lives > p->keep) OPEN_NOW &= ~(1ull << 32);  // the screens of what goes
    p->busy = 1;
    p->step = 0;
}

static void tower(void) {
    memset(&w, 0, sizeof w);
    memset(&ui, 0, sizeof ui);
    memset(&g_dir, 0, sizeof g_dir);
    now_is(D1_TRAVEL_NOTHING);
    ui.p.of_stage[5] = 0xAA, ui.p.of_stage[7] = 0x12A, ui.p.of_stage[8] = 0x22A, ui.p.of_stage[9] = 0x42A;
    *(s64*)(ui.heap + HEAP_SIZE) = 256 << 20, *(s64*)(ui.heap + HEAP_USED) = 200 << 20;
    ui.heap_at = ui.heap;
    g_packages = &ui.p, g_tag_heap = &ui.heap_at;
    g_clear(&ui.chosen);
    activity_type = 0x648999F4;  // "story"
    w.mode = 3, w.state = w.goal = 36, w.stage = 9, w.leads = 1, w.goal_taken = 1, w.playing = 1, w.launched = -1;
    g_clear(&w.record);
    no_guardian = tiers = 0;
    said[0] = 0;
    for (int i = 0; i < 20; i++) loader();
    ui.did[0] = 0;
}
static void patrol(void) {
    tower();
    w.stage = 7, w.playing = 93, activity_type = 0xD07BB2D7;
    for (int i = 0; i < 20; i++) loader();
    ui.did[0] = 0;
}
// what the game does next: the way out keeps the record for a few reasons only, and orbit launches what it finds
static void leave(void) {
    if (w.goal != 27) return;
    w.state = 23;
    if (w.reason != 0 && w.reason != 5 && w.reason != 6 && w.reason != 0x119) g_clear(&w.record);
    w.state = 27;
    if (w.leads && (w.record.type == 1 || w.record.type == 2) && w.record.activity != 0xFFFF) {
        w.launched = w.record.activity;
        w.tier = w.record.tier;
        w.goal = 36;
    }
}
static void frame(void) {
    clock_now += 16;
    if (ui.opened > ui.closed && !ui.never_shows && g_dir.step == SHOWN && !g_dir.seen) OPEN_NOW |= 1ull << 32;
    d1_travel_frame();
    loader();
}
static void frames(int n) {
    while (n-- > 0) {
        d1_travel_here();
        frame();
    }
}
static void arrive(void) {  // the last place is left behind, and the mod looks around
    w.state = 31;
    d1_travel_here();
    frame();
    assert(!d1_travel_here());
    w.state = 36;
    frame();
}

static void nobody_asks(void) {
    tower();
    for (int i = 0; i < 100; i++) frame();
    assert(!w.calls);  // with the mod off the game is left alone
    assert(d1_travel_may(93) == -1 && !d1_travel_go(93));
    assert(!d1_travel_here());
    frame();
    assert(w.calls == 1 && d1_travel_here());
    clock_now += 5000;  // the mod was switched off
    int before = w.calls;
    frame();
    frame();
    assert(w.calls == before);
}

static void only_from_the_tower(void) {
    static const struct { const char* what; size_t at; u32 value; } not_here[] = {
        {"offline", offsetof(__typeof__(w), mode), 1},          {"loading", offsetof(__typeof__(w), state), 31},
        {"orbit", offsetof(__typeof__(w), state), 27},          {"already leaving", offsetof(__typeof__(w), goal), 27},
        {"a mission", offsetof(__typeof__(w), stage), 7},       {"the Crucible", offsetof(__typeof__(w), stage), 8},
        {"another leads", offsetof(__typeof__(w), leads), 0},
    };
    for (size_t i = 0; i < sizeof not_here / sizeof *not_here; i++) {
        tower();
        arrive();
        assert(d1_travel_here() && d1_travel_go(93));  // asked for just before
        memcpy((char*)&w + not_here[i].at, &not_here[i].value, 4);
        u32 goal = w.goal;
        frame();
        if (d1_travel_here() || w.goal != goal || w.record.type) { fprintf(stderr, "%s: it went off\n", not_here[i].what); abort(); }
        assert(!d1_travel_go(93) && d1_travel_may(93) == -1);
    }
    // and a pick that came too late isn't made up for in the next place
    tower();
    arrive();
    frame();
    assert(w.goal == 36 && !w.record.type);
}

static void from_a_patrol(void) {
    patrol();
    arrive();
    assert(d1_travel_here() && d1_travel_go(96));
    frame();
    assert(d1_travel_state() == D1_TRAVEL_TO + 96);
    leave();
    assert(w.launched == 96);
}

static void there_at_once(void) {
    tower();
    arrive();
    assert(d1_travel_go(93) && !d1_travel_go(96));  // one at a time
    frame();
    assert(w.goal == 27 && w.record.type == 1 && w.record.activity == 93 && w.record.tier == 0xFF && w.record.variant == 0xFFFF && !w.record.pairs);
    assert(!d1_travel_here() && !d1_travel_go(96));
    assert(strstr(said, "activity 93"));
    leave();
    assert(w.launched == 93 && w.goal == 36);
    // an activity with tiers starts at the one the Director would take
    tower();
    tiers = 1;
    arrive();
    assert(d1_travel_go(15));
    frame();
    leave();
    assert(w.launched == 15 && w.tier == 1);
}

static void refused(void) {
    static const struct { int activity; const char* why; } no[] = {{94, "add-on"}, {160, "requirements"}, {12, "size"}, {700, "no such"}, {1, "where you are"}};
    for (size_t i = 0; i < sizeof no / sizeof *no; i++) {
        tower();
        arrive();
        assert(d1_travel_may(no[i].activity) == -1);
        frame();
        assert(d1_travel_may(no[i].activity) == 0);
        assert(d1_travel_go(no[i].activity));
        frame();
        assert(w.goal == 36 && !w.record.type && strstr(said, no[i].why));
        assert(d1_travel_here());  // still there, and another can be picked
    }
    assert(d1_travel_may(-1) == 0 && d1_travel_may(ACTIVITIES) == 0 && !d1_travel_go(-1) && !d1_travel_go(ACTIVITIES));
    tower();
    no_guardian = 1;
    arrive();
    assert(d1_travel_go(93));
    frame();
    assert(w.goal == 36 && !w.record.type);
    // the goal isn't taken: nothing may be left for the next return to orbit
    tower();
    w.goal_taken = 0;
    arrive();
    assert(d1_travel_go(93));
    frame();
    assert(w.goal == 36 && !w.record.type && w.record.activity == 0xFFFF);
}

static void the_director(void) {
    static const struct { void (*place)(void); const char *on, *off; u16 set; } from[] = {{tower, "+7 ", "-7 ", 0x42A}, {patrol, "+7 ", "-7 ", 0x12A}};
    for (size_t i = 0; i < sizeof from / sizeof *from; i++) {
        from[i].place();
        arrive();
        ui.chosen.activity = 12;  // a choice from orbit that was never launched is none made here
        assert(d1_travel_director() && d1_travel_state() == D1_TRAVEL_LOADING);
        frame();
        assert(!strcmp(ui.did, from[i].on) && !ui.opened);  // on top, and nothing of the HUD's goes
        frames(20);
        assert(ui.opened == 1 && ui.data && d1_travel_state() == D1_TRAVEL_DIRECTOR && !strcmp(ui.did, from[i].on));
        frames(600);
        assert(ui.opened == 1 && w.goal == 36 && !w.record.type);
        // a click on a strike of a difficulty of its own
        ui.did[0] = 0;
        ui.chosen.activity = 302, ui.chosen.tier = 3, ui.chosen.pairs = 1, ui.chosen.pair[0][1] = 5;
        frames(1);
        assert(d1_travel_state() == D1_TRAVEL_TO + 302 && !ui.data && ui.chosen.activity == 0xFFFF && ui.p.of_stage[w.stage] == from[i].set);
        assert(w.record.pairs == 1 && w.record.pair[0][1] == 5);
        leave();
        assert(w.launched == 302 && w.tier == 3 && w.reason == REASON_NORMAL);
        for (int k = 0; k < 20; k++) frame();
        assert(!strcmp(ui.did, from[i].off) && ui.p.loaded == from[i].set && ui.p.lives == 4);
    }
    // closed again: by the player, by the same key, and by the character screen
    for (int how = 0; how < 3; how++) {
        patrol();
        arrive();
        d1_travel_director();
        frames(20);
        assert(d1_travel_state() == D1_TRAVEL_DIRECTOR);
        if (how == 0) OPEN_NOW = 0;
        if (how == 1) d1_travel_director();
        if (how == 2) OPEN_NOW |= 1;
        frames(1);
        assert(ui.closed == (how > 0));
        frames(5);
        assert(ui.p.loaded == 0x1AA);  // it may only be changing its page
        frames(30);
        assert(d1_travel_state() == D1_TRAVEL_NOTHING && ui.p.loaded == 0x12A && ui.p.of_stage[7] == 0x12A && !ui.data && w.goal == 36);
        OPEN_NOW = 0;
        ui.closed = ui.opened = 0;
        d1_travel_director();  // and once more
        frames(20);
        assert(d1_travel_state() == D1_TRAVEL_DIRECTOR);
    }
    // where the game wouldn't let them in, they stay
    tower();
    arrive();
    d1_travel_director();
    frames(20);
    ui.chosen.activity = 160;
    frames(30);
    assert(d1_travel_state() == D1_TRAVEL_REFUSED && w.goal == 36 && !w.record.type && ui.p.loaded == 0x42A);
}

static void no_director(void) {
    static const struct { const char* why; int* what; } no[] = {{"another menu", &ui.menu}, {"doesn't open", &ui.no_screen}, {"doesn't show", &ui.never_shows}, {"didn't load", &ui.load_fails}};
    for (size_t i = 0; i < sizeof no / sizeof *no; i++) {
        tower();
        *no[i].what = 1;
        arrive();
        d1_travel_director();
        frames(1000);
        if (d1_travel_state() != D1_TRAVEL_FAILED || !strstr(said, no[i].why)) { fprintf(stderr, "%s: %s\n", no[i].why, said); abort(); }
        assert(ui.p.loaded == 0x42A && ui.p.busy != 1 && ui.p.lives == 4 && !ui.data);
        *no[i].what = 0;
        ui.opened = ui.closed = 0;
        d1_travel_director();
        frames(20);
        assert(d1_travel_state() == D1_TRAVEL_DIRECTOR);  // it isn't stuck
    }
    tower();
    *(s64*)(ui.heap + HEAP_USED) = 254 << 20;
    arrive();
    d1_travel_director();
    frames(20);
    assert(d1_travel_state() == D1_TRAVEL_FAILED && strstr(said, "memory") && !ui.did[0] && ui.p.of_stage[9] == 0x42A);
    tower();
    ui.p.busy = 1, ui.p.step = 1, ui.p.keep = 3, ui.load_fails = 1;  // the place's own packages still load
    arrive();
    d1_travel_director();
    frames(1);
    assert(d1_travel_state() == D1_TRAVEL_FAILED && ui.p.keep == 3 && ui.p.of_stage[9] == 0x42A);
    // not in a mission; and a question from before isn't made up for there
    tower();
    arrive();
    assert(d1_travel_director());
    w.stage = 7;
    frame();
    assert(d1_travel_state() == D1_TRAVEL_NOTHING && !d1_travel_director() && !(ui.p.of_stage[7] & 0x80));
}

// whatever ends it, the pages go, and the set of the stage is the game's own again
static void left_behind(void) {
    for (int step = 0; step < 2; step++)
        for (int how = 0; how < 3; how++) {
            patrol();
            arrive();
            d1_travel_director();
            frames(step ? 20 : 2);
            assert(g_dir.step == (step ? SHOWN : LOADING));
            if (how == 0) w.leads = 0;                 // the lead was given away
            if (how == 1) w.goal = 27;                 // back to orbit, the usual way
            if (how == 2) w.stage = 5, w.state = 27;   // there already: ui_orbit is that stage's own
            if (how == 1) clock_now += 5000;           // and the mod was switched off
            for (int i = 0; i < 30; i++) frame();
            assert(g_dir.step == SHUT && !ui.data && ui.p.of_stage[7] == 0x12A && ui.p.of_stage[5] == 0xAA && ui.p.busy != 1);
            assert(ui.p.loaded == ui.p.of_stage[w.stage] && ui.p.lives == 4 && !w.record.type);
        }
}

// orbit's own load of the same package, begun the moment the Director's was done, isn't taken for that one
static void orbits_own_load(void) {
    patrol();
    arrive();
    d1_travel_director();
    for (int i = 0; ui.p.step != 2; i++) {
        assert(i < 20);
        frames(1);
    }
    assert(g_dir.step == LOADING);
    w.stage = 5, w.state = w.goal = 27;
    loader();
    loader();
    assert(ui.p.busy == 1 && !strcmp(ui.did, "+7 -7 -8 +7 "));
    for (int i = 0; i < 30; i++) frame();
    assert(!strcmp(ui.did, "+7 -7 -8 +7 ") && ui.p.loaded == 0xAA && g_dir.step == SHUT && ui.p.of_stage[7] == 0x12A);
}

static void answers(void) {
    tower();
    arrive();
    for (int a = 100; a < 120; a++) assert(d1_travel_may(a) == -1);
    w.looks = 0;
    frame();
    assert(w.looks == 8);  // a few a frame
    frame();
    frame();
    for (int a = 100; a < 120; a++) assert(d1_travel_may(a) == 1);
    assert(w.looks == 20);
    for (int i = 0; i < 100; i++) frame();
    assert(w.looks == 20);  // and not every frame
    // looked at again after a while (a quest was handed in), with the old answer until then
    no_guardian = 1;
    clock_now += 9000;
    d1_travel_here();
    frame();
    assert(d1_travel_may(100) == 0 || d1_travel_may(110) == 1);
    frame();
    frame();
    for (int a = 100; a < 120; a++) assert(d1_travel_may(a) == 0);
    // forgotten in the next place
    arrive();
    assert(d1_travel_may(100) == -1);
}

static void other_build(void) {
    g_bound = 0;
    g_image = (u64)(uintptr_t)image;
    tower();
    d1_travel_here();
    frame();
    assert(g_bound == -1 && strstr(said, "unexpected code") && !d1_travel_here() && !w.calls);
    said[0] = 0;
    frame();
    assert(!said[0]);  // said once
}

static void eboot_sites(const char* path) {
    FILE* f = fopen(path, "rb");
    assert(f);
    assert(!fseek(f, 0x4000, SEEK_SET) && fread(image, 1, sizeof image, f) == sizeof image);
    fclose(f);
    assert(!other_code());
    for (size_t i = 0; i < sizeof k_code / sizeof *k_code; i++)
        for (int b = 0; b < SUM_BYTES; b++) {
            image[k_code[i].va + b] ^= 1;
            assert(other_code());
            image[k_code[i].va + b] ^= 1;
        }
    g_bound = 0;
    take_code();
    assert(g_bound == 1 && (u64)(uintptr_t)g_game.set_goal == g_image + 0x783E90 && (u64)(uintptr_t)g_game.mode_is == g_image + 0x752150);
    assert((u64)(uintptr_t)g_game.close_screens == g_image + 0x980A20 && (u64)(uintptr_t)g_packages == g_image + 0x279D158);
}

// The servers changed in the middle of a mission: from orbit into it again, once, as it was launched
static void after_an_outage(void) {
    tower();
    again_on = 1;
    Launch l = {.type = 2, .activity = 90, .tier = 2, .variant = 7, .pairs = 1, .pair = {{3, 4}}};
    memcpy(session + LAUNCHED, &l, sizeof l);
    session[IS_LAUNCHED] = 1;
    for (int lost = 0; lost < 2; lost++) {
        w.state = w.goal = STATE_IN_WORLD;
        clock_now += 1000;
        d1_travel_frame();
        cut_off = lost;
        w.state = w.goal = STATE_ORBIT;
        no_guardian = 1;
        clock_now += 1000;
        d1_travel_frame();
        assert(w.record.activity == NO_ACTIVITY);  // not before the Guardian is there
        no_guardian = 0;
        clock_now += 1000;
        d1_travel_frame();
        l.type = LAUNCH_AT_ONCE;
        assert(lost ? !memcmp(&w.record, &l, sizeof l) : w.record.activity == NO_ACTIVITY);
    }
    g_clear(&w.record);
    clock_now += 1000;
    d1_travel_frame();
    assert(w.record.activity == NO_ACTIVITY);
    again_on = 0;
}

int main(void) {
    g_game = (Game){g_mode_is, g_state, g_goal, g_stage, g_leads, g_playing, g_player, g_activity, g_needs_addon,
                    g_let_in, g_size_fits, g_has_tiers, g_tier, g_record, g_clear, g_note, g_set_goal,
                    g_content, g_type, g_director_data, g_chosen, g_choose_nothing, g_menu_is_up, g_screens, g_open, g_close, g_session};
    g_bound = 1;
    nobody_asks();
    only_from_the_tower();
    from_a_patrol();
    there_at_once();
    refused();
    the_director();
    no_director();
    left_behind();
    orbits_own_load();
    answers();
    after_an_outage();
    other_build();
    const char* eboot = getenv("D1_EBOOT");
    if (eboot && *eboot) eboot_sites(eboot);
    else puts("travel_test: D1_EBOOT not set, addresses not checked against the executable");
    puts("travel_test: PASS");
    return 0;
}
