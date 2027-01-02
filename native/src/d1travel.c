// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: from a social space or a patrol straight to a destination, for the mods (d1mods.c, ../../mods/tower-travel). Build 56578.
//
// The game has no launch from there. Its launch countdown (0x78BAC0) only starts in the state setup:orbit.
//
// But it goes from one activity to the next by itself. When a mission is followed by another, the one to come is noted in
// a record (0x574EF0, filled at 0x56F8BF), CONTINUE makes "orbit" the fireteam's goal (0x783E90), and the first step of
// orbit (0x7AC910) launches what the record names, at once and without the countdown. The same three steps are taken here
// with the activity the player picked. So orbit is still passed through, on the loading screen, and everything the servers and the rest
// of the fireteam see is the game's own way of doing it.
//
// The goal needs the reason 0, "normal flow", as CONTINUE gives it: the way out (0x7A5506) empties the record for
// every other reason but those of an activity that starts over, "return to orbit" among them.
//
// THE DIRECTOR is not even there to open: its pages are in the interface package ui_orbit, which is loaded in orbit alone.
// 0xAC4A40 has one set of packages for each stage of the interface, and the loader (0xAC4CA0) keeps the running set as a
// stack: of two sets it swaps what comes after their common start. So ui_orbit goes on top of the set that runs, only while
// the Director is wanted, and what lies below it (the HUD) isn't touched. Without it in the stage's set the loader closes
// its screens and unloads it by itself. The package is small; the pictures of a page are loaded by the page that shows them.
//
// Destiny's Director has no button for the launch, orbit's own screen has it. A click on an activity makes it the fireteam's
// choice (0x9DF020 to 0x78B4F0), and that works everywhere. The choice, with its difficulty, is what gets launched here.
//
// AFTER AN OUTAGE (d1again.c) the game signs in anew and stands in orbit. Orbit's step looks at the record all the time, so what was
// launched before is noted there once more. What was launched is in the fireteam's session.
//
// Nothing of the game's code is changed. The functions called are its own, and called only when all of them are the expected ones.
#include <stdatomic.h>
#include <string.h>
#include <time.h>

#include "d1again.h"
#include "d1travel.h"

enum {
    MODE_ONLINE = 3, STATE_ORBIT = 27, STATE_IN_WORLD = 36,  // the world controller's states (their names: 0x1945340)
    STAGE_PVE = 7, STAGE_SOCIAL = 9,                         // the interface's stages that have ui_pve and ui_social
    ACTIVITY_TYPE = 0xA2,                                    // the type's index in an activity's definition
    REASON_NORMAL = 0, FIRETEAM = 0, PLAYER_FULL = 4,
    LAUNCH_AT_ONCE = 1,                                      // the record's type: orbit takes 1 and 2
    ACTIVITIES = 1024, NO_ACTIVITY = 0xFFFF,
    // the Director: its package, its screen, and the class of it; the character screen's class
    PACKAGE_ORBIT = 7, SCREEN_DIRECTOR = 0x6E0C7823, CLASS_DIRECTOR = 0x20, CLASS_CHARACTER = 0,
    ON_TOP = 1, ANY_PLAYER = 4,                              // as the game opens orbit's own screen (0x94A2DF)
    LIST_ON_TOP = 0x108, OPEN_CLASSES = 0x118, CLOSING_CLASSES = 0x120,  // in the interface's screens (0x982110)
    VA_PACKAGES = 0x279D158, VA_TAG_HEAP = 0x254EDC0, HEAP_SIZE = 0x50, HEAP_USED = 0x58,
    ROOM = 5 << 19,                                          // the package takes 1.7 MB (on patrol on Venus 3.7 MB were free)
    LAUNCHED = 0x9B8 + 0xE8, IS_LAUNCHED = 0x9B8 + 0xE0,     // in the fireteam's session: 0x11C3F80
    LOAD_MS = 10000, SHOW_MS = 3000, GONE_MS = 300,
};

static const u32 k_patrol = 0xD07BB2D7;  // FNV-1 of "patrol", the first word of an activity type's record

// What a launch names: the game's 0x8C bytes. After these come up to 32 pairs, `pairs` of them in use.
typedef struct { u8 type, pad; u16 activity; u8 tier, pad2; u16 variant; s32 pairs; u16 pair[32][2]; } Launch;
_Static_assert(sizeof(Launch) == 0x8C && offsetof(Launch, activity) == 2 && offsetof(Launch, variant) == 6 && offsetof(Launch, pairs) == 8, "the game's layout");
typedef struct { u16 activity, pad; u32 status, who; } Start;  // status 0: it can start

// The interface's packages (0xAC4A40)
typedef struct {
    u16 of_stage[12];                                        // a bit for each package
    struct { u32 package, root; void *tag, *refs; u32 loaded; u8 closing, pad[3]; } live[5];
    u64 lives;
    u32 wanted[6];
    u64 wants;
    u32 busy, pad;
    u64 keep;                                                // so many of live[] stay
    u32 step;                                                // 0: the others go and the wanted ones are asked for, 1: they load, 2: the texts
    u32 until;                                               // how long step 0 waits for screens that are still open
    u8 again, pad2;
    u16 loaded;
} Packages;
_Static_assert(offsetof(Packages, live) == 0x18 && offsetof(Packages, lives) == 0xB8 && offsetof(Packages, wanted) == 0xC0 && offsetof(Packages, wants) == 0xD8 &&
               offsetof(Packages, busy) == 0xE0 && offsetof(Packages, keep) == 0xE8 && offsetof(Packages, step) == 0xF0 && offsetof(Packages, loaded) == 0xFA, "the game's layout");

typedef struct {
    u8 (PS4_SYSV_ABI *mode_is)(u32 mode);
    u32 (PS4_SYSV_ABI *state)(void);
    u32 (PS4_SYSV_ABI *goal)(u32 fireteam);
    u32 (PS4_SYSV_ABI *stage)(void);
    u8 (PS4_SYSV_ABI *leads)(u32 fireteam);
    u16 (PS4_SYSV_ABI *playing)(void);
    void* (PS4_SYSV_ABI *player)(u32 what);
    void* (PS4_SYSV_ABI *activity)(u32 activity);
    u8 (PS4_SYSV_ABI *needs_addon)(u32 activity);
    u8 (PS4_SYSV_ABI *let_in)(void* player, u32 activity);   // level, quests and bans; what the loading screen asks at the end
    void (PS4_SYSV_ABI *size_fits)(u32 activity, Start* out);  // the fireteam's size
    u8 (PS4_SYSV_ABI *has_tiers)(void* player, u32 activity);
    u8 (PS4_SYSV_ABI *tier)(void* player, u32 activity);
    Launch* (PS4_SYSV_ABI *record)(void);
    void (PS4_SYSV_ABI *clear)(Launch* l);
    void (PS4_SYSV_ABI *note)(Launch* record, const Launch* l);
    u8 (PS4_SYSV_ABI *set_goal)(u32 fireteam, u32 state, u32 reason);
    void* (PS4_SYSV_ABI *content)(void);
    const u32* (PS4_SYSV_ABI *type)(void* content, u32 type);
    void (PS4_SYSV_ABI *director_data)(u32 on);              // the state of its activities; outside orbit it stands still
    const Launch* (PS4_SYSV_ABI *chosen)(void);              // the fireteam's choice
    u8 (PS4_SYSV_ABI *choose_nothing)(void);
    u8 (PS4_SYSV_ABI *menu_is_up)(u32 player);               // what the player's controls ask
    u8* (PS4_SYSV_ABI *screens)(void);
    void* (PS4_SYSV_ABI *open_screen)(const u32* screen, u8* screens, u32 on_top, u32 player, void* before, s32 stage, u32 needs_pad);
    void (PS4_SYSV_ABI *close_screens)(u8* screens, u32 class);
    const u8* (PS4_SYSV_ABI *session)(u32 fireteam);
} Game;

// The functions in Game's order, then the places this relies on without calling them. sum: FNV-1a over the 48 bytes there
// (tools/travel_test.c holds them against the executable).
#define SUM_BYTES 48
static const struct { u32 va, sum; } k_code[] = {
    {0x752150, 0xCF2AF936}, {0x7850A0, 0x89D56C5C}, {0x785060, 0xF6204A90}, {0x788DD0, 0xDBFCF8A0}, {0x7754D0, 0x2B9F09FD},
    {0x78DF40, 0x27DAC36B}, {0x5753C0, 0xAC71A273}, {0x269050, 0x75CDFDE0}, {0x5505A0, 0x583ADA7E}, {0x547EF0, 0xF2A74840},
    {0x547460, 0x7A06F8F7}, {0x26B6D0, 0x1961CF51}, {0x26B7F0, 0xE28DDDCE}, {0x574EF0, 0x8039044B}, {0x1018280, 0x45EB2D12},
    {0x574DC0, 0x9430CA9D}, {0x783E90, 0x8EC6B4DC}, {0x25A550, 0x08A9BB1F}, {0x25A860, 0x583EEFD9}, {0x58EBB0, 0x942E88A4},
    {0x78B450, 0x84F739E9}, {0x78B720, 0xA94AA890}, {0x8DE9D0, 0x0D516B68}, {0x982110, 0x6E76222F}, {0x94AAA0, 0x08617A00},
    {0x980A20, 0xEEE33CB5}, {0x775770, 0x233CA3D1},
    {0x7A5506, 0x1E0D06CF},  // the way out: which reasons empty the record
    {0x7ACA89, 0x0896773C},  // orbit's step: a leader with a record of type 1 or 2 launches it
    {0xAC4A9B, 0x0646F772},  // the packages of each stage
    {0x11C3F80, 0x5B1CC1D1},  // what the session launched
    {0xAC4CA0, 0x4BE2FC8E}, {0xAC4EF0, 0x8AD58346}, {0xAC5130, 0x02A5F63B}, {0xAC5470, 0x9D78F6AC},  // the loader and its steps
};
enum { RELIED_ON = 8 };
_Static_assert(sizeof(Game) / sizeof(void*) == sizeof k_code / sizeof *k_code - RELIED_ON, "one address for each function");

static u64 g_image = D1_EBOOT;  // the tests have their own
static Game g_game;
static int g_bound;             // 1: g_game can be used, -1: this isn't the code it is made for (Game:Main)
static Packages* g_packages;
static u8** g_tag_heap;

static atomic_ullong g_asked_ms;  // when d1_travel_here was last asked
static atomic_int g_here, g_go = -1, g_director, g_outcome;
enum { KNOWN = 1, YES = 2, ASKED = 4 };
static atomic_uchar g_answer[ACTIVITIES];

static u64 clock_ms(void) {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return (u64)t.tv_sec * 1000 + (u64)t.tv_nsec / 1000000;
}

int d1_travel_here(void) {
    atomic_store_explicit(&g_asked_ms, clock_ms(), memory_order_relaxed);
    return atomic_load_explicit(&g_here, memory_order_acquire);
}

int d1_travel_may(int activity) {
    if (activity < 0 || activity >= ACTIVITIES) return 0;
    if (!atomic_load_explicit(&g_here, memory_order_acquire)) return -1;
    u8 a = atomic_load_explicit(&g_answer[activity], memory_order_relaxed);
    if (a & KNOWN) return !!(a & YES);
    atomic_fetch_or_explicit(&g_answer[activity], ASKED, memory_order_relaxed);
    return -1;
}

int d1_travel_state(void) { return atomic_load_explicit(&g_outcome, memory_order_acquire); }
static void now_is(int state) { atomic_store_explicit(&g_outcome, state, memory_order_release); }

int d1_travel_go(int activity) {
    int none = -1;
    if (activity < 0 || activity >= ACTIVITIES || !atomic_load_explicit(&g_here, memory_order_acquire) ||
        !atomic_compare_exchange_strong(&g_go, &none, activity)) return 0;
    now_is(D1_TRAVEL_NOTHING);  // not what came of the time before
    return 1;
}

int d1_travel_director(void) {
    if (!atomic_load_explicit(&g_here, memory_order_acquire)) return 0;
    if (d1_travel_state() != D1_TRAVEL_DIRECTOR) now_is(D1_TRAVEL_LOADING);
    atomic_store(&g_director, 1);
    return 1;
}

// The first address whose code isn't the expected one, or 0
static u32 other_code(void) {
    for (size_t i = 0; i < sizeof k_code / sizeof *k_code; i++) {
        const u8* code = (const u8*)(uintptr_t)(g_image + k_code[i].va);
        u32 sum = 0x811C9DC5;
        if (!d1_mem_valid((u64)(uintptr_t)code, SUM_BYTES)) return k_code[i].va;
        for (int b = 0; b < SUM_BYTES; b++) sum = (sum ^ code[b]) * 0x01000193;
        if (sum != k_code[i].sum) return k_code[i].va;
    }
    return 0;
}

static void take_code(void) {
    u32 other = other_code();
    g_bound = other ? -1 : 1;
    if (other) {
        d1_log("[travel] unexpected code at eboot+0x%x: destinations are only launched from orbit", other);
        return;
    }
    void* at[sizeof(Game) / sizeof(void*)];
    for (size_t i = 0; i < sizeof at / sizeof *at; i++) at[i] = (void*)(uintptr_t)(g_image + k_code[i].va);
    memcpy(&g_game, at, sizeof at);
    g_packages = (Packages*)(uintptr_t)(g_image + VA_PACKAGES);
    g_tag_heap = (u8**)(uintptr_t)(g_image + VA_TAG_HEAP);
}

// A mission, a strike and the like have the same stage of the interface as a patrol
static int on_patrol(void) {
    const u8* activity = D1_GAME(void*, g_game.activity, D1_GAME(u16, g_game.playing));
    const u32* type = activity ? D1_GAME(const u32*, g_game.type, D1_GAME(void*, g_game.content), activity[ACTIVITY_TYPE]) : NULL;
    return type && *type == k_patrol;
}

// In a social space or on patrol, with nothing under way, and the one the fireteam follows (alone, that is the player)
static int can_leave(void) {
    if (!D1_GAME(u8, g_game.mode_is, MODE_ONLINE) || D1_GAME(u32, g_game.state) != STATE_IN_WORLD || D1_GAME(u32, g_game.goal, FIRETEAM) != STATE_IN_WORLD || !D1_GAME(u8, g_game.leads, FIRETEAM)) return 0;
    u32 stage = D1_GAME(u32, g_game.stage);
    return stage == STAGE_SOCIAL || (stage == STAGE_PVE && on_patrol());
}

// Why the game would turn the player away, or NULL. It asks the same when the destination has loaded; then it's back to orbit.
static const char* refusal(int activity) {
    void* player = D1_GAME(void*, g_game.player, PLAYER_FULL);
    Start start = {0};
    if (!player) return "the Guardian isn't loaded";
    if (!D1_GAME(void*, g_game.activity, (u32)activity)) return "there is no such activity";
    if (D1_GAME(u16, g_game.playing) == activity) return "that is where you are";
    if (D1_GAME(u8, g_game.needs_addon, (u32)activity)) return "it belongs to an add-on that isn't there";
    if (!D1_GAME(u8, g_game.let_in, player, (u32)activity)) return "its requirements are not met";
    D1_GAMEV(g_game.size_fits, (u32)activity, &start);
    return start.status ? "it doesn't fit the fireteam's size" : NULL;
}

static void launch(const Launch* l) {
    int activity = l->activity;
    const char* why = refusal(activity);
    if (why) {
        now_is(D1_TRAVEL_REFUSED);
        d1_log("[travel] activity %d: not launched, %s", activity, why);
        return;
    }
    Launch* record = D1_GAME(Launch*, g_game.record);
    D1_GAMEV(g_game.note, record, l);
    if (!D1_GAME(u8, g_game.set_goal, FIRETEAM, STATE_ORBIT, REASON_NORMAL)) {
        D1_GAMEV(g_game.clear, record);  // or the next return to orbit would launch it
        now_is(D1_TRAVEL_FAILED);
        d1_log("[travel] activity %d: not launched, the fireteam's goal can't be changed now", activity);
        return;
    }
    atomic_store_explicit(&g_here, 0, memory_order_release);
    now_is(D1_TRAVEL_TO + activity);
    d1_log("[travel] to activity %d (tier %d), through orbit without a stop", activity, l->tier == 0xFF ? -1 : l->tier);
}

// as the Director fills it in when a destination is chosen (0x9DF1DB), and the end of a mission (0x56F7EF)
static void launch_plain(int activity) {
    void* player = D1_GAME(void*, g_game.player, PLAYER_FULL);
    _Alignas(16) Launch l = {0};
    D1_GAMEV(g_game.clear, &l);
    l.type = LAUNCH_AT_ONCE;
    l.activity = (u16)activity;
    l.tier = player && D1_GAME(u8, g_game.has_tiers, player, (u32)activity) ? D1_GAME(u8, g_game.tier, player, (u32)activity) : 0xFF;
    l.pairs = 0;
    launch(&l);
}

// ---- the Director ----
static struct {
    enum { SHUT, LOADING, SHOWN } step;
    u32 stage;
    u64 below;  // so many packages lie under the Director's
    int seen;
    u64 since;
} g_dir;

// ui_orbit on top of what is loaded. NULL, or why not
static const char* load_pages(void) {
    Packages* p = g_packages;
    const u8* heap = *g_tag_heap;
    u32 stage = D1_GAME(u32, g_game.stage);
    if (p->busy == 1 || p->again || p->loaded != p->of_stage[stage] || p->loaded >> PACKAGE_ORBIT & 1 || p->lives >= sizeof p->live / sizeof *p->live)
        return "the interface is still loading";
    s64 size = *(const s64*)(heap + HEAP_SIZE), used = *(const s64*)(heap + HEAP_USED);
    d1_log("[travel] the Director's pages: %lld of %lld KB of the game's data memory are in use", (long long)used >> 10, (long long)size >> 10);
    if (size - used < ROOM) return "there is no memory left for it";
    g_dir.stage = stage;
    p->of_stage[stage] |= 1 << PACKAGE_ORBIT;                // or the loader takes it away again at once
    for (u64 i = 0; i < p->lives; i++) p->wanted[i] = p->live[i].package;
    p->wanted[p->lives] = PACKAGE_ORBIT;
    p->wants = p->lives + 1;
    p->keep = g_dir.below = p->lives;
    p->until = p->step = 0;
    p->busy = 1;
    return NULL;
}

static void leave_pages(int state) {
    Packages* p = g_packages;
    p->of_stage[g_dir.stage] &= (u16)~(1 << PACKAGE_ORBIT);  // the loader does the rest
    if (g_dir.step == LOADING && p->busy == 1 && p->keep == g_dir.below) {  // but it would wait for ever for a load that fails
        p->wants = p->keep;
        p->until = p->step = 0;
    }
    D1_GAMEV(g_game.director_data, 0);
    g_dir.step = SHUT;
    now_is(state);
}

static void director(int here, u64 now) {
    int asked = atomic_exchange(&g_director, 0);
    if (g_dir.step == SHUT) {
        if (asked && !here) now_is(D1_TRAVEL_NOTHING);
        if (!asked || !here) return;
        const char* why = D1_GAME(u8, g_game.menu_is_up, 0) ? "another menu is open" : load_pages();
        if (why) {
            now_is(D1_TRAVEL_FAILED);
            d1_log("[travel] the Director stays shut: %s", why);
            return;
        }
        D1_GAMEV(g_game.director_data, 1);
        g_dir.step = LOADING;
        g_dir.since = now;
        now_is(D1_TRAVEL_LOADING);
        return;
    }
    if (!here) {  // on the way somewhere else, or the lead was given away
        leave_pages(D1_TRAVEL_NOTHING);
        return;
    }
    u8* screens = D1_GAME(u8*, g_game.screens);
    if (g_dir.step == LOADING) {
        if (asked) {
            leave_pages(D1_TRAVEL_NOTHING);
        } else if (!(g_packages->loaded >> PACKAGE_ORBIT & 1) || g_packages->busy == 1) {
            if (now - g_dir.since < LOAD_MS) return;
            d1_log("[travel] the Director's pages didn't load");
            leave_pages(D1_TRAVEL_FAILED);
        } else {
            const u32 screen = SCREEN_DIRECTOR;
            D1_GAME(u8, g_game.choose_nothing);
            void* shown = D1_GAME(void*, g_game.open_screen, &screen, screens, ON_TOP, ANY_PLAYER, screens + LIST_ON_TOP, -1, 0);
            d1_log("[travel] the Director's pages are loaded after %d ms%s", (int)(now - g_dir.since), shown ? "" : ", but the Director doesn't open");
            if (!shown) {
                leave_pages(D1_TRAVEL_FAILED);
                return;
            }
            g_dir.step = SHOWN;
            g_dir.since = now;
            g_dir.seen = 0;
            now_is(D1_TRAVEL_DIRECTOR);
        }
        return;
    }
    const Launch* chosen = D1_GAME(const Launch*, g_game.chosen);
    if (chosen && chosen->activity != NO_ACTIVITY) {
        _Alignas(16) Launch l = *chosen;
        l.type = LAUNCH_AT_ONCE;
        D1_GAME(u8, g_game.choose_nothing);
        leave_pages(D1_TRAVEL_NOTHING);
        launch(&l);
        return;
    }
    u64 open = *(u64*)(screens + OPEN_CLASSES), closing = *(u64*)(screens + CLOSING_CLASSES);
    if (asked || open >> CLASS_CHARACTER & 1) D1_GAMEV(g_game.close_screens, screens, CLASS_DIRECTOR);  // orbit does that too when the character screen opens
    if ((open | closing) >> CLASS_DIRECTOR & 1) {
        g_dir.seen = 1;
        g_dir.since = now;
    } else if (now - g_dir.since >= (g_dir.seen ? GONE_MS : SHOW_MS)) {
        if (!g_dir.seen) d1_log("[travel] the Director was opened, but it doesn't show");
        leave_pages(g_dir.seen ? D1_TRAVEL_NOTHING : D1_TRAVEL_FAILED);
    }
}

// Cut off from a mission whose record there is: back into it, as soon as the game is in orbit
static void back_again(u64 now) {
    static _Alignas(16) Launch last = {.activity = NO_ACTIVITY};
    static u64 looked;
    if (!d1_again_on() || g_bound < 0 || now - looked < 1000) return;
    looked = now;
    if (!g_bound) take_code();
    if (g_bound < 0 || !D1_GAME(u8, g_game.mode_is, MODE_ONLINE)) return;
    u32 state = D1_GAME(u32, g_game.state);
    if (state == STATE_IN_WORLD) {
        const u8* s = D1_GAME(const u8*, g_game.session, FIRETEAM);
        last.activity = NO_ACTIVITY;
        if (s && s[IS_LAUNCHED] & 1) memcpy(&last, s + LAUNCHED, sizeof last);
    } else if (state == STATE_ORBIT && D1_GAME(u32, g_game.goal, FIRETEAM) == STATE_ORBIT && D1_GAME(u8, g_game.leads, FIRETEAM) && D1_GAME(void*, g_game.player, PLAYER_FULL)) {
        int cut_off = d1_again_cut_off();
        if (!cut_off || last.activity == NO_ACTIVITY) return;
        const char* why = refusal(last.activity);
        d1_log("[travel] back to activity %d after the outage%s%s", last.activity, why ? ": no, " : "", why ? why : "");
        last.type = LAUNCH_AT_ONCE;
        if (!why) D1_GAMEV(g_game.note, D1_GAME(Launch*, g_game.record), &last);
        last.activity = NO_ACTIVITY;
    }
}

void d1_travel_frame(void) {
    static int was;
    static u64 looked;
    u64 asked = atomic_load_explicit(&g_asked_ms, memory_order_relaxed), now = clock_ms();
    int here = 0;
    back_again(now);
    if (asked && now - asked < 2000 && g_bound >= 0) {
        if (!g_bound) take_code();
        here = g_bound > 0 && can_leave();
    }
    if (here && (!was || now - looked >= 10000)) {  // a quest handed in here can open a mission: look again, the old answer counts meanwhile
        looked = now;
        for (int i = 0; i < ACTIVITIES; i++) {
            if (!was) atomic_store_explicit(&g_answer[i], 0, memory_order_relaxed);
            else if (atomic_load_explicit(&g_answer[i], memory_order_relaxed)) atomic_fetch_or_explicit(&g_answer[i], ASKED, memory_order_relaxed);
        }
    }
    was = here;
    atomic_store_explicit(&g_here, here, memory_order_release);
    int activity = atomic_exchange(&g_go, -1);
    if (g_bound > 0) director(here, now);  // also when nobody asks any more: the pages have to go
    if (!here || g_dir.step != SHUT) return;
    if (activity >= 0) {
        launch_plain(activity);
        return;
    }
    for (int i = 0, done = 0; i < ACTIVITIES && done < 8; i++) {
        if (!(atomic_load_explicit(&g_answer[i], memory_order_relaxed) & ASKED)) continue;
        atomic_store_explicit(&g_answer[i], refusal(i) ? KNOWN : KNOWN | YES, memory_order_relaxed);
        done++;
    }
}
