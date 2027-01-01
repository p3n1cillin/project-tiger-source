// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: the player's Sparrow comes as soon as its button is pressed, for the mods (d1mods.c, ../../mods/instant-sparrow). Build 56578.
//
// THE GAME'S WAY. The Sparrow is the sixth of the Guardian's abilities (content 0x80B1A01F and 0x80B1A08E). With Nav Mode open and the action
// ghost_summon begun, a press of its button (the binding summon_vehicle_or_interact) starts it at once, and its tick (0x617090) counts how
// long the button is held. Once that is more than the ability allows, the Sparrow is made (0x616BB0), its first seat takes the Guardian on
// (0x6C1C50) and Nav Mode is closed (0xABAC60).
//
// How long, is a small program in the ability's content (0x315E80 runs it): 1.0 minus an input. The input must be what the perk Fast Enter of
// some racing helmets gives ("Reduces time needed to summon Sparrow"; inferred, the name of the input isn't known). The 1.0 is a constant beside
// the program. While a mod wants no wait it is 0, and the first tick that counts makes the Sparrow. That constant and a quick press (below) are
// all that is changed. So everything else is the game's: its prompt, the controller and the keys, where a Sparrow may come, the Ghost, the end
// of Nav Mode. And as the layout of the buttons changes then (0x746C60), the game itself takes a button that is still held for nothing until it
// is let go: no reload, no getting off.
//
// The Ghost costs no wait: the ability only asks whether ghost_summon has begun (0x37BDB0), which is asked for in every tick of Nav Mode
// (0x740D00), and not whether the Ghost is there to see.
//
// A QUICK PRESS. The press asks for an action, which starts the ability some ticks later, and the first tick that counts gives the call up if the
// button isn't down any more (0x6172C6). A press before ghost_summon has begun asks for nothing unless it lasts until then. So a tap could be
// lost. While a mod wants no wait, a press in Nav Mode counts as held until the Sparrow is made, for KEEP_MS at most: before each tick of
// that ability its button is set in the player's controls, as the game's own code does for other abilities (0x5F7550). Any reason not to come
// but the Ghost's ends it (no room, a place without Sparrows), and so does the end of Nav Mode.
//
// Only while the interface is that of missions, patrols, strikes and raids: never in the Crucible, in a social space or in orbit. And only
// the PC that decides for a Guardian counts how long his button is held (0x6170CE), so other players' Guardians stay as they are.
//
// The way to the ability is the game's own (0x3F3230): the player, what holds the abilities, the ability in a slot. The servers aren't told.
#include <stdatomic.h>
#include <string.h>
#include <time.h>

#include "d1content.h"
#include "d1sparrow.h"

enum {
    DECIDED_HERE = 0x267FE58,                                 // a bit for each entity: this PC decides what it does
    STAGE_PVE = 7,                                            // the interface's stage with ui_pve (0xAC4A9B); 8 is ui_pvp, 9 ui_social
    UNIT_ENTITY = 0x2C, PLAYER_RECORD = 0x2708, PLAYER_ABILITIES = 0x2828,  // the Guardian's own record, and what holds its abilities
    HELD = 0x450, HELD_SIZE = 0x30, HELD_CONTENT = 0x18, HELD_AT = 0x20, SLOTS = 6,
    ABILITY_ENTITY = 0x2C, ABILITY_SLOT = 0x244, ABILITY_RECORD = 0xBF8, ABILITY_WAIT = 0xC00, ABILITY_WAIT_AT = 0xC08, ABILITY_SIZE = 0xC60,
    PROGRAM = 0x18,                                           // in what the ability names: how to work out a value
    EVERY_MS = 100,
    TICK = 0x617090,                                          // the ability's tick: the ability, the player's controls, those of the tick before
    CONTROLS_PRESSED = 4, PRESSED_BIT = 7, CONTROLS_DOWN = 0x34, CONTROLS_NAV = 0x3A,  // a bit and a byte for each ability's button; Nav Mode is open
    ABILITY_USED = 0x248, ABILITY_STEP = 0x5E1, ABILITY_SAYS = 0xC30,  // this press has done its work; 1 started, 2 made; why no Sparrow can come
    MADE = 2, SAYS_YES = 0, SAYS_NO_GHOST = 6, SAYS_NO_NAV = 7,
    KEEP_MS = 1000,                                           // ours: as long as the button has to be held without a mod
};

// How a value is worked out (0x237710): steps and constants, each a count and how far on from here they lie, behind a header of 16 bytes
typedef struct { u64 steps; s64 steps_at; u64 constants; s64 constants_at; u32 unused[3], other_kind; } Program;
_Static_assert(sizeof(Program) == 0x30 && offsetof(Program, constants) == 0x10 && offsetof(Program, other_kind) == 0x2C, "the game's layout");
static const u8 k_steps[7] = {0x34, 0, 0x3C, 1, 0x02, 0x3E, 0};  // constant 0, input 1, the first minus the second, that is the value
typedef struct { float v[4]; } Four;                             // the game reckons with four at a time
static const Four k_second = {{1, 1, 1, 1}}, k_nothing = {{0, 0, 0, 0}};

typedef u32 (PS4_SYSV_ABI *stage_fn)(void);

// The function that is called, then the places this relies on without calling them. sum: FNV-1a over the 48 bytes there
// (tools/sparrow_test.c holds them against the executable).
#define SUM_BYTES 48
static const struct { u32 va, sum; } k_code[] = {
    {0x788DD0, 0xDBFCF8A0},  // the interface's stage
    {0x3F3271, 0x80B2506A},  // from the player to the ability in a slot
    {0x5A82E0, 0x307D74A5},
    {0x616AA0, 0x324E04C0},  // the ability takes the record
    {0x617090, 0xC2E55719},  // its tick
    {0x6172C6, 0x68E6404D},  // the button let go
    {0x6173FA, 0x5B299931},  // the time held against the time to hold
    {0x5AB3D8, 0x7A8F48BA},  // when a button that is down is a press
    {0x73D650, 0xECCCCBA3},  // the bit of a press
    {0x315CC5, 0x454689D3},  // from the ability to the program
    {0x237749, 0x3B0D3DC2},  // the program's layout
    {0x238AAD, 0x65249556},  // a constant
};

static u64 g_image = D1_EBOOT;  // the tests have their own
static stage_fn g_stage;
static int g_bound;             // 1: g_stage can be called, 0: this isn't the code it is made for (set before the game runs)
static u32 g_other;             // where the code is another
static atomic_int g_wait = 1;
static _Atomic u64 g_quick;     // the ability for which a press is kept, or 0

void d1_sparrow_wait(int on) { atomic_store_explicit(&g_wait, !!on, memory_order_relaxed); }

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

static u64 now_ms(void) {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return (u64)t.tv_sec * 1000 + (u64)t.tv_nsec / 1000000;
}

// Before the tick of anybody's Sparrow ability
static void on_tick(u64* regs, float* xmm) {
    static u64 pressed;  // when the button was last down; 0, long ago, once that press is over
    (void)xmm;
    u64 quick = atomic_load_explicit(&g_quick, memory_order_relaxed);
    if (!quick || regs[9] != quick) return;  // rdi
    u8 *ability = (u8*)(uintptr_t)quick, *now = (u8*)(uintptr_t)regs[10], *before = (u8*)(uintptr_t)regs[13];  // rsi, rdx
    u32 slot, bits;
    memcpy(&slot, ability + ABILITY_SLOT, sizeof slot);
    if (slot >= SLOTS) return;
    u64 ms = now_ms();
    if (now[CONTROLS_DOWN + slot]) {
        pressed = ms;
        return;
    }
    u8 step = ability[ABILITY_STEP], says = ability[ABILITY_SAYS];
    if (!now[CONTROLS_NAV] || step == MADE || (says != SAYS_YES && says != SAYS_NO_GHOST && says != SAYS_NO_NAV) || ms - pressed >= KEEP_MS) {
        pressed = 0;
        return;
    }
    now[CONTROLS_DOWN + slot] = before[CONTROLS_DOWN + slot] = 1;
    if (ability[ABILITY_USED]) return;  // 0x5AB1A0 has it so, and has set the bit already once the ability is started
    memcpy(&bits, now + CONTROLS_PRESSED, sizeof bits);
    bits |= 1u << (slot + PRESSED_BIT);
    memcpy(now + CONTROLS_PRESSED, &bits, sizeof bits);
}

void d1_sparrow_install(void) {
    static const u8 k_tick[6] = {0x55, 0x48, 0x89, 0xE5, 0x41, 0x57};  // push rbp; mov rbp, rsp; push r15
    g_other = other_code();
    if (!g_other && !d1_detour(TICK, k_tick, sizeof k_tick, on_tick)) g_other = TICK;
    g_bound = !g_other;
    g_stage = (stage_fn)(uintptr_t)(g_image + k_code[0].va);
}

#define READ(at, v) d1_read((at), &(v), sizeof(v))

// The Guardian's Sparrow ability: among the six, the one that has the Guardian's record
static int find(u32* entity, u64* ability) {
    u64 player, unit, all, base, at;
    u32 record, handle, of, slot, its;
    if (!d1_local_unit(&player, &unit) || !READ(unit + UNIT_ENTITY, *entity) || !READ(player + PLAYER_RECORD, record) || record == 0xFFFFFFFF ||
        !READ(player + PLAYER_ABILITIES, handle) || !d1_object(handle, &all))
        return 0;
    for (u32 i = 0; i < SLOTS; i++) {
        u64 held = all + HELD + i * HELD_SIZE;
        if (READ(held + HELD_CONTENT, handle) && READ(held + HELD_AT, at) && d1_content(g_image, handle, &base) && d1_mem_valid(*ability = base + at, ABILITY_SIZE) &&
            READ(*ability + ABILITY_ENTITY, of) && of == *entity && READ(*ability + ABILITY_SLOT, slot) && slot == i && READ(*ability + ABILITY_RECORD, its) && its == record)
            return 1;
    }
    return 0;
}

static int decided_here(u32 entity) {
    u32 bits;
    return READ(g_image + DECIDED_HERE + (entity >> 5 & 0xFF) * 4, bits) && bits >> (entity & 31) & 1;
}

// Where the constant of the program there lies, or 0: it isn't the one this knows
static u64 constant_of(u64 program) {
    Program p;
    u8 steps[sizeof k_steps];
    if (!READ(program, p) || p.steps != sizeof k_steps || p.constants != 1 || p.other_kind ||
        !READ(program + offsetof(Program, steps_at) + (u64)p.steps_at + 16, steps) || memcmp(steps, k_steps, sizeof steps)) return 0;
    u64 at = program + offsetof(Program, constants_at) + (u64)p.constants_at + 16;
    return d1_mem_valid(at, sizeof(Four)) ? at : 0;
}

static int change(u64 program, const Four* from, const Four* to) {
    u64 at = constant_of(program);
    if (!at || memcmp((const void*)(uintptr_t)at, from, sizeof *from)) return 0;
    memcpy((void*)(uintptr_t)at, to, sizeof *to);
    return 1;
}

void d1_sparrow_frame(void) {
    static u64 changed;      // the program whose constant is 0 now
    static u64 look;
    static int unknown;      // said already
    int wait = atomic_load_explicit(&g_wait, memory_order_relaxed);
    if (wait && !changed) return;
    u64 now = now_ms();
    if (now < look && !wait) return;
    look = now + EVERY_MS;
    if (!g_bound) {
        if (g_other) d1_log("[sparrow] unexpected code at eboot+0x%x: its button has to be held for a second", g_other);
        g_other = 0;  // said once
        return;
    }
    if (!wait) {
        u64 ability, base, at, quick = 0;
        u32 entity, handle;
        int there = find(&entity, &ability);
        int may = there && decided_here(entity) && D1_GAME(u32, g_stage) == STAGE_PVE;
        if (may) {
            u64 program = READ(ability + ABILITY_WAIT, handle) && READ(ability + ABILITY_WAIT_AT, at) && d1_content(g_image, handle, &base) ? base + at + PROGRAM : 0;
            if (program && change(program, &k_second, &k_nothing)) {
                changed = program;
                d1_log("[sparrow] it comes when its button is pressed in Nav Mode");
            } else if ((!program || program != changed) && !unknown) {
                unknown = 1;
                d1_log("[sparrow] the time to hold its button isn't what build 56578 has, and stays");
            }
            if (program && program == changed) quick = ability;
        }
        atomic_store_explicit(&g_quick, quick, memory_order_relaxed);
        if (may || !there || !changed) return;  // not there: dead, or on the way to another place
    }
    atomic_store_explicit(&g_quick, 0, memory_order_relaxed);
    // back to the game's own, if it is still there: content can be unloaded
    change(changed, &k_nothing, &k_second);
    changed = 0;
    d1_log("[sparrow] its button has to be held for a second again");
}
