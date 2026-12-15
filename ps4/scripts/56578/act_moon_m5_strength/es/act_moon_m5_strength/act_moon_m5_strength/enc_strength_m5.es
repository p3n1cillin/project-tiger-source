# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m5_strength\act_moon_m5_strength\enc_strength_m5.es
#
# Strength: the bundle enc_strength_m5 (slice set 88). Written: sq_cave_ledge and sq_hall (served
# on the entry to 88), then the squads one run of the live capture shows later (sq_m5_thrall_a and
# sq_m5_thrall_b, sq_annex_troopers, sq_cave_floor, sq_tower and sq_bridge). Not written: the cave
# thrall, the annex ogre, the cutter, the triggers and the squad groups: one run of the live
# capture does not show them change and what places them is not in the rows. Its gate objects
# (o_gate_rush, o_gate_intro, o_gate_selection, o_gate_selection_b) are opened by the generic
# stand-in; o_m3_doors is left closed (nothing in the rows or the script says what it is).

@activity_bundle("enc_strength_m5")
bool later_done = false
squad sq_cave_ledge
objective obj_strength_m5
squad sq_hall
squad sq_m5_thrall_a
squad sq_m5_thrall_b
squad sq_annex_troopers
squad sq_cave_floor
squad sq_tower
squad sq_bridge
object o_gate_rush
object o_gate_intro
object o_gate_selection
object o_gate_selection_b
act_moon_m5_strength_squadwait cw_0
act_moon_m5_strength_squadwait cw_1
act_moon_m5_strength_squadwait cw_2
act_moon_m5_strength_squadwait cw_3
act_moon_m5_strength_squadwait cw_4
act_moon_m5_strength_squadwait cw_5

def arm_squad(sq):
    sq.set_objective(obj_strength_m5)

# The wait on a squad (ours, see act_moon_m5_strength_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_m5_thrall_a:
        cw_0.mark()
    if sq == sq_m5_thrall_b:
        cw_1.mark()
    if sq == sq_annex_troopers:
        cw_2.mark()
    if sq == sq_cave_floor:
        cw_3.mark()
    if sq == sq_tower:
        cw_4.mark()
    if sq == sq_bridge:
        cw_5.mark()
    pass

def squad_gone(sq):
    if sq == sq_m5_thrall_a:
        return cw_0.gone(sq_m5_thrall_a, "sq_m5_thrall_a", false, "")
    if sq == sq_m5_thrall_b:
        return cw_1.gone(sq_m5_thrall_b, "sq_m5_thrall_b", false, "")
    if sq == sq_annex_troopers:
        return cw_2.gone(sq_annex_troopers, "sq_annex_troopers", false, "")
    if sq == sq_cave_floor:
        return cw_3.gone(sq_cave_floor, "sq_cave_floor", false, "")
    if sq == sq_tower:
        return cw_4.gone(sq_tower, "sq_tower", false, "")
    if sq == sq_bridge:
        return cw_5.gone(sq_bridge, "sq_bridge", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_m5_thrall_a, "sq_m5_thrall_a", false, "") or held
        held = cw_1.observe(sq_m5_thrall_b, "sq_m5_thrall_b", false, "") or held
        held = cw_2.observe(sq_annex_troopers, "sq_annex_troopers", false, "") or held
        held = cw_3.observe(sq_cave_floor, "sq_cave_floor", false, "") or held
        held = cw_4.observe(sq_tower, "sq_tower", false, "") or held
        held = cw_5.observe(sq_bridge, "sq_bridge", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_moon_m5_strength: no squad report from the game yet in this world: waits hold")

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

# stand-in (ours): opened when the area's objective starts; the trigger is not in the rows
def open_doors():
    o_gate_rush.create()
    o_gate_rush.set_device_position(1)
    o_gate_intro.create()
    o_gate_intro.set_device_position(1)
    o_gate_selection.create()
    o_gate_selection.set_device_position(1)
    o_gate_selection_b.create()
    o_gate_selection_b.set_device_position(1)

def place_entry():
    place_squads([sq_cave_ledge], [])
    place_squads([sq_hall], [])

def begin_later():
    sc_later.wake()

script sc_later():
    place_squads([sq_m5_thrall_a], [])
    place_squads([sq_m5_thrall_b], [])
    place_squads([sq_annex_troopers], [])
    place_squads([sq_cave_floor], [])
    place_squads([sq_tower], [])
    place_squads([sq_bridge], [])
    sleep_until(squads_dead([sq_m5_thrall_a, sq_m5_thrall_b, sq_annex_troopers, sq_cave_floor, sq_tower, sq_bridge], []))
    later_done = true

def later_cleared():
    return later_done
