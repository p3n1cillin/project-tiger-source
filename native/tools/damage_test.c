// SPDX-License-Identifier: GPL-2.0-or-later
// How hard hits are (d1damage.c): only a player's on an enemy and an enemy's on a player change. No game, no window. Run from native/.
#include <assert.h>
#ifdef NDEBUG
#error assertions required
#endif
#include <stdio.h>
#include "../src/d1damage.c"

void d1_log(const char* fmt, ...) { (void)fmt; }
Module* d1_module_by_addr(u64 addr) { (void)addr; return NULL; }
int d1_detour(u64 va, const u8* span, u32 len, void (*cb)(u64* regs, float* xmm)) { (void)va, (void)span, (void)len, (void)cb; return 1; }

static float hit(int value, int by, int on) {
    u8 who[2][0x30] = {{0}};
    who[0][SIDE] = (u8)by, who[1][SIDE] = (u8)on;
    u64 regs[16] = {0};
    regs[1] = (u64)(uintptr_t)who[1], regs[2] = (u64)value, regs[12] = (u64)(uintptr_t)who[0];
    float xmm[128] = {0.8f, 7};
    on_factor(regs, xmm);
    assert(xmm[1] == 7);
    return xmm[0];
}

int main(void) {
    d1_damage_install();
    assert(hit(0, PLAYER, ENEMY) == 0.8f && hit(0, ENEMY, PLAYER) == 0.8f);
    d1_damage(200, 25);
    assert(hit(0, PLAYER, ENEMY) == 1.6f && hit(0, ENEMY, PLAYER) == 0.2f);
    assert(hit(0, PLAYER, PLAYER) == 0.8f && hit(0, ENEMY, ENEMY) == 0.8f && hit(0, 3, PLAYER) == 0.8f);  // the Crucible, enemies' own fights
    assert(hit(1, PLAYER, ENEMY) == 0.8f && hit(2, ENEMY, PLAYER) == 0.8f);                               // not the damage
    d1_damage(100, 100);
    assert(hit(0, PLAYER, ENEMY) == 0.8f);
    d1_damage_testing(1, 1);
    assert(hit(0, PLAYER, ENEMY) > 500 && hit(0, ENEMY, PLAYER) == 0 && hit(0, PLAYER, PLAYER) == 0.8f);
    d1_damage_testing(0, 0);
    assert(hit(0, PLAYER, ENEMY) == 0.8f && hit(0, ENEMY, PLAYER) == 0.8f);
    puts("damage: ok");
    return 0;
}
