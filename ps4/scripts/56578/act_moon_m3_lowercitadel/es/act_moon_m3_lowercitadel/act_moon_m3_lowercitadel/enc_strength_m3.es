# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m3_lowercitadel\act_moon_m3_lowercitadel\enc_strength_m3.es
#
# Strength: the bundle enc_strength_m3 (slice set 88). Written: the squads one run of the live
# capture lists on the entry to slice 88, in that order (the cave, the guards, the stairs, the
# pushes, the two first exploders and sq_m3_rear), and the objective trigger pt_obj (the stand-in
# that ends the kill when a player reaches its volume), and the objects it shows during the
# interaction and the defence (o_m3_console_scan, o_m3_console_cage, o_m3_spec_ops; o_m3_doors is
# a route door, opened with the four gates). Not written: the squads that run does not list
# (sq_cave_ledge, sq_hall, sq_annex_ogre, sq_annex_troopers, sq_tower, sq_bridge, sq_m3_push_b_c,
# the exploders 3 and 4 and the shrieker), the gate objects, the bubble, intro, guard-entry and
# rush triggers, the firing areas and squad groups: what places them is not in the rows.

@activity_bundle("enc_strength_m3")
bool kill_done = false
trigger_volume tv_obj
player_trigger pt_obj bind(tv_obj)
object o_m3_console_scan
object o_m3_console_cage
object o_m3_spec_ops
squad sq_cave_thrall
squad sq_cave_floor
squad sq_m3_guard_front
squad sq_m3_guard_rear
squad sq_m3_thrall_intro
squad sq_m3_guard_entry
squad sq_m3_thrall_stairs
squad sq_m3_trooper_stairs
squad sq_m3_thrall_a
squad sq_m3_push_a_a
squad sq_m3_push_a_b
squad sq_m3_push_a_c
squad sq_m3_exploder1
squad sq_m3_exploder2
squad sq_m3_push_b_a
squad sq_m3_push_b_b
squad sq_m3_rear
object o_gate_rush
object o_gate_intro
object o_gate_selection
object o_gate_selection_b
object o_m3_doors
act_moon_m3_lowercitadel_squadwait cw_0
act_moon_m3_lowercitadel_squadwait cw_1
act_moon_m3_lowercitadel_squadwait cw_2
act_moon_m3_lowercitadel_squadwait cw_3
act_moon_m3_lowercitadel_squadwait cw_4
act_moon_m3_lowercitadel_squadwait cw_5
act_moon_m3_lowercitadel_squadwait cw_6
act_moon_m3_lowercitadel_squadwait cw_7
act_moon_m3_lowercitadel_squadwait cw_8
act_moon_m3_lowercitadel_squadwait cw_9
act_moon_m3_lowercitadel_squadwait cw_10
act_moon_m3_lowercitadel_squadwait cw_11
act_moon_m3_lowercitadel_squadwait cw_12
act_moon_m3_lowercitadel_squadwait cw_13
act_moon_m3_lowercitadel_squadwait cw_14
act_moon_m3_lowercitadel_squadwait cw_15
act_moon_m3_lowercitadel_squadwait cw_16

def arm_squad(sq):
    pass

# The wait on a squad (ours, see act_moon_m3_lowercitadel_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_cave_thrall:
        cw_0.mark()
    if sq == sq_cave_floor:
        cw_1.mark()
    if sq == sq_m3_guard_front:
        cw_2.mark()
    if sq == sq_m3_guard_rear:
        cw_3.mark()
    if sq == sq_m3_thrall_intro:
        cw_4.mark()
    if sq == sq_m3_guard_entry:
        cw_5.mark()
    if sq == sq_m3_thrall_stairs:
        cw_6.mark()
    if sq == sq_m3_trooper_stairs:
        cw_7.mark()
    if sq == sq_m3_thrall_a:
        cw_8.mark()
    if sq == sq_m3_push_a_a:
        cw_9.mark()
    if sq == sq_m3_push_a_b:
        cw_10.mark()
    if sq == sq_m3_push_a_c:
        cw_11.mark()
    if sq == sq_m3_exploder1:
        cw_12.mark()
    if sq == sq_m3_exploder2:
        cw_13.mark()
    if sq == sq_m3_push_b_a:
        cw_14.mark()
    if sq == sq_m3_push_b_b:
        cw_15.mark()
    if sq == sq_m3_rear:
        cw_16.mark()
    pass

def squad_gone(sq):
    if sq == sq_cave_thrall:
        return cw_0.gone(sq_cave_thrall, "sq_cave_thrall", false, "")
    if sq == sq_cave_floor:
        return cw_1.gone(sq_cave_floor, "sq_cave_floor", false, "")
    if sq == sq_m3_guard_front:
        return cw_2.gone(sq_m3_guard_front, "sq_m3_guard_front", false, "")
    if sq == sq_m3_guard_rear:
        return cw_3.gone(sq_m3_guard_rear, "sq_m3_guard_rear", false, "")
    if sq == sq_m3_thrall_intro:
        return cw_4.gone(sq_m3_thrall_intro, "sq_m3_thrall_intro", false, "")
    if sq == sq_m3_guard_entry:
        return cw_5.gone(sq_m3_guard_entry, "sq_m3_guard_entry", false, "")
    if sq == sq_m3_thrall_stairs:
        return cw_6.gone(sq_m3_thrall_stairs, "sq_m3_thrall_stairs", false, "")
    if sq == sq_m3_trooper_stairs:
        return cw_7.gone(sq_m3_trooper_stairs, "sq_m3_trooper_stairs", false, "")
    if sq == sq_m3_thrall_a:
        return cw_8.gone(sq_m3_thrall_a, "sq_m3_thrall_a", false, "")
    if sq == sq_m3_push_a_a:
        return cw_9.gone(sq_m3_push_a_a, "sq_m3_push_a_a", false, "")
    if sq == sq_m3_push_a_b:
        return cw_10.gone(sq_m3_push_a_b, "sq_m3_push_a_b", false, "")
    if sq == sq_m3_push_a_c:
        return cw_11.gone(sq_m3_push_a_c, "sq_m3_push_a_c", false, "")
    if sq == sq_m3_exploder1:
        return cw_12.gone(sq_m3_exploder1, "sq_m3_exploder1", false, "")
    if sq == sq_m3_exploder2:
        return cw_13.gone(sq_m3_exploder2, "sq_m3_exploder2", false, "")
    if sq == sq_m3_push_b_a:
        return cw_14.gone(sq_m3_push_b_a, "sq_m3_push_b_a", false, "")
    if sq == sq_m3_push_b_b:
        return cw_15.gone(sq_m3_push_b_b, "sq_m3_push_b_b", false, "")
    if sq == sq_m3_rear:
        return cw_16.gone(sq_m3_rear, "sq_m3_rear", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_cave_thrall, "sq_cave_thrall", false, "") or held
        held = cw_1.observe(sq_cave_floor, "sq_cave_floor", false, "") or held
        held = cw_2.observe(sq_m3_guard_front, "sq_m3_guard_front", false, "") or held
        held = cw_3.observe(sq_m3_guard_rear, "sq_m3_guard_rear", false, "") or held
        held = cw_4.observe(sq_m3_thrall_intro, "sq_m3_thrall_intro", false, "") or held
        held = cw_5.observe(sq_m3_guard_entry, "sq_m3_guard_entry", false, "") or held
        held = cw_6.observe(sq_m3_thrall_stairs, "sq_m3_thrall_stairs", false, "") or held
        held = cw_7.observe(sq_m3_trooper_stairs, "sq_m3_trooper_stairs", false, "") or held
        held = cw_8.observe(sq_m3_thrall_a, "sq_m3_thrall_a", false, "") or held
        held = cw_9.observe(sq_m3_push_a_a, "sq_m3_push_a_a", false, "") or held
        held = cw_10.observe(sq_m3_push_a_b, "sq_m3_push_a_b", false, "") or held
        held = cw_11.observe(sq_m3_push_a_c, "sq_m3_push_a_c", false, "") or held
        held = cw_12.observe(sq_m3_exploder1, "sq_m3_exploder1", false, "") or held
        held = cw_13.observe(sq_m3_exploder2, "sq_m3_exploder2", false, "") or held
        held = cw_14.observe(sq_m3_push_b_a, "sq_m3_push_b_a", false, "") or held
        held = cw_15.observe(sq_m3_push_b_b, "sq_m3_push_b_b", false, "") or held
        held = cw_16.observe(sq_m3_rear, "sq_m3_rear", false, "") or held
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
    o_m3_doors.create()
    o_m3_doors.set_device_position(1)

def begin_kill():
    sc_kill.wake()

# The squads in the order one run of the live capture lists them; the placement is ours, the order is capture.
script sc_kill():
    place_squads([sq_cave_thrall], [])
    place_squads([sq_cave_floor], [])
    place_squads([sq_m3_guard_front], [])
    place_squads([sq_m3_guard_rear], [])
    place_squads([sq_m3_thrall_intro], [])
    place_squads([sq_m3_guard_entry], [])
    place_squads([sq_m3_thrall_stairs], [])
    place_squads([sq_m3_trooper_stairs], [])
    place_squads([sq_m3_thrall_a], [])
    place_squads([sq_m3_push_a_a], [])
    place_squads([sq_m3_push_a_b], [])
    place_squads([sq_m3_push_a_c], [])
    place_squads([sq_m3_exploder1], [])
    place_squads([sq_m3_exploder2], [])
    place_squads([sq_m3_push_b_a], [])
    place_squads([sq_m3_push_b_b], [])
    sleep_until(squads_dead([sq_cave_thrall, sq_cave_floor, sq_m3_guard_front, sq_m3_guard_rear, sq_m3_thrall_intro, sq_m3_guard_entry, sq_m3_thrall_stairs, sq_m3_trooper_stairs, sq_m3_thrall_a, sq_m3_push_a_a, sq_m3_push_a_b, sq_m3_push_a_c, sq_m3_exploder1, sq_m3_exploder2, sq_m3_push_b_a, sq_m3_push_b_b], []))
    kill_done = true

def kill_cleared():
    return kill_done

# Stand-in (ours): the kill is over when the load is dead or a player has reached the objective volume (pt_obj). The wait on the load
# alone held the scan back until every squad of it was dead, and a squad the host never hears of would hold it for ever.
def kill_gate_open():
    return kill_done or pt_obj.is_triggered()

# The scan console is a device: it is created and put at rest (position 0), the way the sibling Moon missions
# raise their scan devices, so the object goes out with a device state and not as a bare row; the scan itself (position 1) is
# sc_scan, woken by begin_defend() once a player has used the placement object (it moves the console over 90 s, ours). Stand-in (ours): which actor of the original is the
# object the Ghost scans is not in our data; o_m3_console_scan is the row named for it, and the position values are the sibling
# missions' (0 at rest, 1 once done).
def begin_interact():
    o_m3_console_scan.create()
    o_m3_console_scan.set_device_position(0)
    o_m3_console_cage.create()
    o_m3_spec_ops.create()
    sc_rear.wake()

# Placed only: nothing waits on it.
script sc_rear():
    fight([sq_m3_rear], [])

def begin_defend():
    sc_scan.wake()

# Ours: the scan's length (90 s) is not in our data; the original defence is a timed scan and this clock stands in for it.
script sc_scan():
    print("grave: scan started (90 s, ours)")
    sleep(5)
    o_m3_console_scan.set_device_position(0.056)
    sleep(5)
    o_m3_console_scan.set_device_position(0.111)
    sleep(5)
    o_m3_console_scan.set_device_position(0.167)
    sleep(5)
    o_m3_console_scan.set_device_position(0.222)
    sleep(5)
    o_m3_console_scan.set_device_position(0.278)
    sleep(5)
    o_m3_console_scan.set_device_position(0.333)
    print("grave: scan at position 0.333 (30 s of 90 s)")
    sleep(5)
    o_m3_console_scan.set_device_position(0.389)
    sleep(5)
    o_m3_console_scan.set_device_position(0.444)
    sleep(5)
    o_m3_console_scan.set_device_position(0.5)
    sleep(5)
    o_m3_console_scan.set_device_position(0.556)
    sleep(5)
    o_m3_console_scan.set_device_position(0.611)
    sleep(5)
    o_m3_console_scan.set_device_position(0.667)
    print("grave: scan at position 0.667 (60 s of 90 s)")
    sleep(5)
    o_m3_console_scan.set_device_position(0.722)
    sleep(5)
    o_m3_console_scan.set_device_position(0.778)
    sleep(5)
    o_m3_console_scan.set_device_position(0.833)
    sleep(5)
    o_m3_console_scan.set_device_position(0.889)
    sleep(5)
    o_m3_console_scan.set_device_position(0.944)
    sleep(5)
    o_m3_console_scan.set_device_position(1)
    print("grave: scan complete (position 1) after 90 s")

def scan_done():
    return o_m3_console_scan.get_device_position() >= 1
