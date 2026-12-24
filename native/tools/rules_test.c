// SPDX-License-Identifier: GPL-2.0-or-later
#include <assert.h>
#include <stdio.h>

#include "../src/d1rules.h"

int main(void) {
    assert(d1_teleport_allowed("1"));
    assert(!d1_teleport_allowed(NULL) && !d1_teleport_allowed("") && !d1_teleport_allowed("0"));
    assert(d1_language("0") == 0 && d1_language("2") == 2 && d1_language("5") == 5 && d1_language("17") == 17);
    assert(d1_language(NULL) == 1 && d1_language("") == 1 && d1_language("6") == 1 && d1_language("17x") == 1);
    // cloth: the tick above 30, the game's own step at 30 and below (or with no clock yet)
    float stock = 1.0f / 30.0f;
    assert(d1_cloth_step(stock, 1.0f / 60.0f) == 1.0f / 60.0f);
    assert(d1_cloth_step(stock, 1.0f / 20.0f) == stock && d1_cloth_step(stock, 0.0f) == stock);
    assert(d1_spinner_phase(2.0) == 60.0f);
    // two frames at 60 decay as far as one at 30
    float k = 0.2f, a = d1_cursor_alpha(k, 1.0f / 60.0f);
    assert(fabsf((1 - a) * (1 - a) - (1 - k)) < 1e-5f && fabsf(d1_cursor_alpha(k, 1.0f / 30.0f) - k) < 1e-5f);
    assert(d1_cursor_alpha(k, 0.0f) == k && d1_cursor_alpha(1.0f, 0.02f) == 1.0f);
    assert(d1_rumble_scale(0) == 0 && d1_rumble_scale(128) == 0x8080 && d1_rumble_scale(255) == 0xFFFF);
    assert(d1_is_link_read((const unsigned char[]){0x48, 0x8B, 0x00, 0x90}) && d1_is_link_read((const unsigned char[]){0x48, 0x8B, 0x40, 0x08}));
    assert(!d1_is_link_read((const unsigned char[]){0x48, 0x8B, 0x40, 0x10}) && !d1_is_link_read((const unsigned char[]){0x8B, 0x00, 0x90, 0x90}));
    assert(d1_ammo_kind(716) == 0 && d1_ammo_kind(718) == 1 && d1_ammo_kind(714) == 2 && d1_ammo_kind(715) == -1);

    // launcher 60, F10 120, launcher 90, launcher 60: each new value wins, an unchanged one keeps F10's
    assert(d1_env_value("60", "", 0, -1, -1, 60, 0) == 60);             // a fresh settings.ini
    assert(d1_env_value("60", "60", 1, 120, -1, 60, 60) == 120);        // F10's stays
    assert(d1_env_value("90", "60", 1, 120, -1, 90, 60) == 90);
    assert(d1_env_value("60", "90", 1, 90, -1, 60, 90) == 60);
    assert(d1_env_value("60", "", 1, 144, -1, 60, 0) == 144);           // an earlier build's file: kept
    assert(d1_env_value("-", "1", 1, 2, 0, 0, 2) == 0);                 // switched off in the launcher
    assert(d1_env_value("-", "1", 1, 1, 0, 0, 2) == 1);                 // unless F10 chose something else
    puts("rules_test: ok");
    return 0;
}
