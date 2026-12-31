// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: how hard the player hits enemies and enemies hit the player, for the mods (d1mods.c,
// ../../mods/easier-enemies). Build 56578.
//
// 0x52A040 works out what a hit is worth from the power of both sides: which value is asked for (edi, 0 is the damage), who
// hits (rsi) and who is hit (rdx). Each of the two says at +0x22 what it is: 1 a player, 2 an enemy. The answer, a factor, is in
// xmm0 at 0x52A085, where all three are still at hand (r14d, rbx, r15). It is multiplied there, only for a player's hit on an
// enemy and an enemy's on a player. Hits between players, and all others, stay as they are.
#include <stdatomic.h>
#include <string.h>

#include "d1damage.h"

enum { SIDE = 0x22, PLAYER = 1, ENEMY = 2 };

static atomic_int g_dealt = 100, g_taken = 100;
static atomic_int g_unhurt, g_one_hit;
static int g_hooked;

void d1_damage(int dealt, int taken) {
    atomic_store_explicit(&g_dealt, dealt, memory_order_relaxed);
    atomic_store_explicit(&g_taken, taken, memory_order_relaxed);
    if (!g_hooked) d1_log("[damage] stays the game's own: the code isn't what build 56578 has");
    else d1_log("[damage] the player's hits on enemies: %d%%, enemies' hits on the player: %d%%", dealt, taken);
}

void d1_damage_testing(int unhurt, int one_hit) {
    atomic_store_explicit(&g_unhurt, unhurt, memory_order_relaxed);
    atomic_store_explicit(&g_one_hit, one_hit, memory_order_relaxed);
    d1_log("[damage] testing: %s, %s%s", unhurt ? "enemies can't hurt us" : "enemies hurt us", one_hit ? "one hit kills" : "our hits as set",
           g_hooked ? "" : " (no effect: the code isn't what build 56578 has)");
}

// regs: rflags, r15, r14, r13, r12, r11, r10, r9, r8, rdi, rsi, rbp, rbx, ...
static void on_factor(u64* regs, float* xmm) {
    int dealt = atomic_load_explicit(&g_dealt, memory_order_relaxed), taken = atomic_load_explicit(&g_taken, memory_order_relaxed);
    if (atomic_load_explicit(&g_one_hit, memory_order_relaxed)) dealt = 100000;
    if (atomic_load_explicit(&g_unhurt, memory_order_relaxed)) taken = 0;
    if ((dealt == 100 && taken == 100) || (u32)regs[2]) return;
    s8 by = *(const s8*)(uintptr_t)(regs[12] + SIDE), on = *(const s8*)(uintptr_t)(regs[1] + SIDE);
    if (by == PLAYER && on == ENEMY) xmm[0] *= (float)dealt / 100;
    else if (by == ENEMY && on == PLAYER) xmm[0] *= (float)taken / 100;
}

void d1_damage_install(void) {
    static const u8 call[] = {0xE8, 0xBB, 0xFB, 0xFF, 0xFF};                       // call 0x529C40, before it
    static const u8 span[] = {0x48, 0x83, 0xC4, 0x10, 0x5B, 0x41, 0x5C};           // add rsp, 0x10; pop rbx; pop r12
    g_hooked = d1_module_by_addr(D1_EBOOT + 0x52A080) && !memcmp((void*)(D1_EBOOT + 0x52A080), call, sizeof call) &&
               d1_detour(0x52A085, span, sizeof span, on_factor);
}
