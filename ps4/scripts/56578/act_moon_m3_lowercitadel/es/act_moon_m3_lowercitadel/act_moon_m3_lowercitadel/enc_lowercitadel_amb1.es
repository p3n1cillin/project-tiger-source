# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m3_lowercitadel\act_moon_m3_lowercitadel\enc_lowercitadel_amb1.es
#
# The Lower Citadel: the bundle enc_lowercitadel_amb1 (slice set 40). Written: the eight steps one
# run of the live capture shows activate, in order: the Wisdom drop's cutter
# (sq_drop_wisdom_cutter, with its pilot), the Strength transport, the Wisdom drop, the Strength
# drop, the arena with its minions, the Wisdom transport, the second arena minions and the second
# Strength wave. Not written: the wormway, the halls, the first waves, the Strength cutter's drop,
# the loot, the triggers and monitors, the dynamic objects, the control point paths of the
# dropships (so the cutter and the two transports are placed but the clear does not wait on them:
# a stand-in of ours until the paths are written) and the kill volumes: one run of the live
# capture does not show them change and what places them is not in the rows.

@activity_bundle("enc_lowercitadel_amb1")
bool citadel_done = false
squad sq_drop_wisdom_cutter
objective obj_lowercitadel_amb1
squad sq_strength_trans
squad sq_drop_wisdom
squad sq_drop_strength
squad sq_arena
squad sq_arena_minions
squad sq_wisdom_trans
squad sq_arena_minions_2
squad sq_strength_wave2
act_moon_m3_lowercitadel_squadwait cw_0
act_moon_m3_lowercitadel_squadwait cw_1
act_moon_m3_lowercitadel_squadwait cw_2
act_moon_m3_lowercitadel_squadwait cw_3
act_moon_m3_lowercitadel_squadwait cw_4
act_moon_m3_lowercitadel_squadwait cw_5

def arm_squad(sq):
    sq.set_objective(obj_lowercitadel_amb1)

# The wait on a squad (ours, see act_moon_m3_lowercitadel_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_drop_wisdom:
        cw_0.mark()
    if sq == sq_drop_strength:
        cw_1.mark()
    if sq == sq_arena:
        cw_2.mark()
    if sq == sq_arena_minions:
        cw_3.mark()
    if sq == sq_arena_minions_2:
        cw_4.mark()
    if sq == sq_strength_wave2:
        cw_5.mark()
    pass

def squad_gone(sq):
    if sq == sq_drop_wisdom:
        return cw_0.gone(sq_drop_wisdom, "sq_drop_wisdom", true, "in the last fight of this world, before its end")
    if sq == sq_drop_strength:
        return cw_1.gone(sq_drop_strength, "sq_drop_strength", true, "in the last fight of this world, before its end")
    if sq == sq_arena:
        return cw_2.gone(sq_arena, "sq_arena", true, "in the last fight of this world, before its end")
    if sq == sq_arena_minions:
        return cw_3.gone(sq_arena_minions, "sq_arena_minions", true, "in the last fight of this world, before its end")
    if sq == sq_arena_minions_2:
        return cw_4.gone(sq_arena_minions_2, "sq_arena_minions_2", true, "in the last fight of this world, before its end")
    if sq == sq_strength_wave2:
        return cw_5.gone(sq_strength_wave2, "sq_strength_wave2", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_drop_wisdom, "sq_drop_wisdom", true, "in the last fight of this world, before its end") or held
        held = cw_1.observe(sq_drop_strength, "sq_drop_strength", true, "in the last fight of this world, before its end") or held
        held = cw_2.observe(sq_arena, "sq_arena", true, "in the last fight of this world, before its end") or held
        held = cw_3.observe(sq_arena_minions, "sq_arena_minions", true, "in the last fight of this world, before its end") or held
        held = cw_4.observe(sq_arena_minions_2, "sq_arena_minions_2", true, "in the last fight of this world, before its end") or held
        held = cw_5.observe(sq_strength_wave2, "sq_strength_wave2", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_moon_m3_lowercitadel: no squad report from the game yet in this world: waits hold")

def place_group(squads):
    for sq in squads:
        arm_squad(sq)
        carry_mark(sq)
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
            arm_squad(sq)
            carry_mark(sq)
            sq.place()

def place_squads(squads, groups):
    place_group(squads)
    place_arrays(groups)

def group_dead(squads):
    ok = true
    for sq in squads:
        if not squad_gone(sq):
            ok = false
    return ok

def arrays_dead(groups):
    ok = true
    for group in groups:
        for sq in group:
            if not squad_gone(sq):
                ok = false
    return ok

def squads_dead(squads, groups):
    a = group_dead(squads)
    b = arrays_dead(groups)
    return a and b

# Place a group (single squads and arrays of squads) and wait for it to be dead.
def fight(squads, groups):
    place_squads(squads, groups)
    sleep_until(squads_dead(squads, groups))

# A boss killed before it is seen standing must not hang the phase: wait
# briefly for it to stand, then for it to fall.
def wait_fall(boss):
    sleep_until_timeout(boss.is_alive(), 30)  # open value: ours
    sleep_until(not boss.is_alive())

def begin_citadel():
    sc_citadel.wake()

# The squads in the order one run of the live capture shows them activate; the placement is ours, the order is capture.
script sc_citadel():
    place_squads([sq_drop_wisdom_cutter], [])
    arm_squad(sq_strength_trans)
    sq_strength_trans.set_task("0xE60B0F71")  # ours (name match)
    sq_strength_trans.place()
    place_squads([sq_drop_wisdom], [])
    place_squads([sq_drop_strength], [])
    arm_squad(sq_arena)
    sq_arena.set_task("0x288BE48A")  # ours (name match)
    carry_mark(sq_arena)
    sq_arena.place()
    arm_squad(sq_arena_minions)
    sq_arena_minions.set_task("0x91D0E73E")  # ours (name match)
    carry_mark(sq_arena_minions)
    sq_arena_minions.place()
    arm_squad(sq_wisdom_trans)
    sq_wisdom_trans.set_task("0xDE76F79F")  # ours (name match)
    sq_wisdom_trans.place()
    place_squads([sq_arena_minions_2], [])
    place_squads([sq_strength_wave2], [])
    # Stand-in (ours): the cutter and the two transports (sq_drop_wisdom_cutter, sq_strength_trans, sq_wisdom_trans) are placed but not waited on, as
    # they leave on dropship control-point paths that are not scripted and would never reach 0 live members.
    sleep_until(squads_dead([sq_drop_wisdom, sq_drop_strength, sq_arena, sq_arena_minions, sq_arena_minions_2, sq_strength_wave2], []))
    citadel_done = true

def citadel_cleared():
    return citadel_done
