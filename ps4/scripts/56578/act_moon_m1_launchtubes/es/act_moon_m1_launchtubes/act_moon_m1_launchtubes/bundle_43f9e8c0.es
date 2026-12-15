# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m1_launchtubes\act_moon_m1_launchtubes\bundle_43f9e8c0.es
#
# The launch tubes: in the bundle 0x43f9e8c0 (no name found for it), woken on entering slice 25 in
# the capture. Written: the helipad squads (sq_hp_*), the gate squads (sq_gate_knights,
# thrall_intro, a to d) with the gate's intro, blocker and three lock objects, the court squads
# (sq_court_*), the tube squads (sq_tube_*) and the end squads (sq_end_*). The gate squads come
# around the kill-all objective and the court squads later (capture); which objective the others
# belong to is ours. Not written: the exit gates (o_gate_exit, o_gate_exit_ketch), the knight and
# trooper spawn performance and prefabs (ps_*, sq_court_high_b_major_spawn_performance), the
# friendly objective, the triggers and volumes (pt_*, tv_*, kill volumes) and what places any of
# them (trigger firing is never on the wire). Authored from the row names.

@activity_bundle(0x43f9e8c0)
bool helipad_done = false
bool gate_done = false
bool court_done = false
object o_gate_intro
object o_gate_blocker
object o_gate_lock01
object o_gate_lock02
object o_gate_lock03
squad sq_hp_1_troopers_l
squad sq_hp_1_troopers_r
squad sq_hp_2_thrall
squad sq_hp_3_thrall
squad sq_hp_2_troopers
squad sq_hp_2_troopers_tower
objective obj_launchtubes_ch01_m03_friendly
squad sq_gate_knights
squad sq_gate_thrall_intro
squad sq_gate_thrall_a
squad sq_gate_thrall_b
squad sq_gate_thrall_c
squad sq_gate_thrall_d
squad sq_court_low_a
squad sq_court_low_b
squad sq_court_high_a
squad sq_court_high_a_b
squad sq_court_high_b
squad sq_court_high_b_melee
squad sq_tube_front
squad sq_tube_shuttle
squad sq_tube_rear
squad sq_tube_rear_upper
squad sq_tube_thrall_a
squad sq_tube_thrall_b
squad sq_tube_thrall_c
squad sq_end_right_a
squad sq_end_right_b
squad sq_end_right_thrall
squad sq_end_center_a
squad sq_end_center_b
squad sq_end_center_thrall
squad sq_end_exit_a
squad sq_end_exit_b
squad sq_end_exit_thrall
object o_gate_exit_ketch
object o_gate_exit
act_moon_m1_launchtubes_squadwait cw_0
act_moon_m1_launchtubes_squadwait cw_1
act_moon_m1_launchtubes_squadwait cw_2
act_moon_m1_launchtubes_squadwait cw_3
act_moon_m1_launchtubes_squadwait cw_4
act_moon_m1_launchtubes_squadwait cw_5
act_moon_m1_launchtubes_squadwait cw_6
act_moon_m1_launchtubes_squadwait cw_7
act_moon_m1_launchtubes_squadwait cw_8
act_moon_m1_launchtubes_squadwait cw_9
act_moon_m1_launchtubes_squadwait cw_10
act_moon_m1_launchtubes_squadwait cw_11
act_moon_m1_launchtubes_squadwait cw_12
act_moon_m1_launchtubes_squadwait cw_13
act_moon_m1_launchtubes_squadwait cw_14
act_moon_m1_launchtubes_squadwait cw_15
act_moon_m1_launchtubes_squadwait cw_16
act_moon_m1_launchtubes_squadwait cw_17
act_moon_m1_launchtubes_squadwait cw_18
act_moon_m1_launchtubes_squadwait cw_19
act_moon_m1_launchtubes_squadwait cw_20
act_moon_m1_launchtubes_squadwait cw_21
act_moon_m1_launchtubes_squadwait cw_22
act_moon_m1_launchtubes_squadwait cw_23
act_moon_m1_launchtubes_squadwait cw_24
act_moon_m1_launchtubes_squadwait cw_25
act_moon_m1_launchtubes_squadwait cw_26
act_moon_m1_launchtubes_squadwait cw_27
act_moon_m1_launchtubes_squadwait cw_28
act_moon_m1_launchtubes_squadwait cw_29
act_moon_m1_launchtubes_squadwait cw_30
act_moon_m1_launchtubes_squadwait cw_31
act_moon_m1_launchtubes_squadwait cw_32
act_moon_m1_launchtubes_squadwait cw_33

def arm_squad(sq):
    sq.set_objective(obj_launchtubes_ch01_m03_friendly)

# The wait on a squad (ours, see act_moon_m1_launchtubes_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_hp_1_troopers_l:
        cw_0.mark()
    if sq == sq_hp_1_troopers_r:
        cw_1.mark()
    if sq == sq_hp_2_thrall:
        cw_2.mark()
    if sq == sq_hp_3_thrall:
        cw_3.mark()
    if sq == sq_hp_2_troopers:
        cw_4.mark()
    if sq == sq_hp_2_troopers_tower:
        cw_5.mark()
    if sq == sq_gate_knights:
        cw_6.mark()
    if sq == sq_gate_thrall_intro:
        cw_7.mark()
    if sq == sq_gate_thrall_a:
        cw_8.mark()
    if sq == sq_gate_thrall_b:
        cw_9.mark()
    if sq == sq_gate_thrall_c:
        cw_10.mark()
    if sq == sq_gate_thrall_d:
        cw_11.mark()
    if sq == sq_court_low_a:
        cw_12.mark()
    if sq == sq_court_low_b:
        cw_13.mark()
    if sq == sq_court_high_a:
        cw_14.mark()
    if sq == sq_court_high_a_b:
        cw_15.mark()
    if sq == sq_court_high_b:
        cw_16.mark()
    if sq == sq_court_high_b_melee:
        cw_17.mark()
    if sq == sq_tube_front:
        cw_18.mark()
    if sq == sq_tube_shuttle:
        cw_19.mark()
    if sq == sq_tube_rear:
        cw_20.mark()
    if sq == sq_tube_rear_upper:
        cw_21.mark()
    if sq == sq_tube_thrall_a:
        cw_22.mark()
    if sq == sq_tube_thrall_b:
        cw_23.mark()
    if sq == sq_tube_thrall_c:
        cw_24.mark()
    if sq == sq_end_right_a:
        cw_25.mark()
    if sq == sq_end_right_b:
        cw_26.mark()
    if sq == sq_end_right_thrall:
        cw_27.mark()
    if sq == sq_end_center_a:
        cw_28.mark()
    if sq == sq_end_center_b:
        cw_29.mark()
    if sq == sq_end_center_thrall:
        cw_30.mark()
    if sq == sq_end_exit_a:
        cw_31.mark()
    if sq == sq_end_exit_b:
        cw_32.mark()
    if sq == sq_end_exit_thrall:
        cw_33.mark()
    pass

def squad_gone(sq):
    if sq == sq_hp_1_troopers_l:
        return cw_0.gone(sq_hp_1_troopers_l, "sq_hp_1_troopers_l", false, "")
    if sq == sq_hp_1_troopers_r:
        return cw_1.gone(sq_hp_1_troopers_r, "sq_hp_1_troopers_r", false, "")
    if sq == sq_hp_2_thrall:
        return cw_2.gone(sq_hp_2_thrall, "sq_hp_2_thrall", false, "")
    if sq == sq_hp_3_thrall:
        return cw_3.gone(sq_hp_3_thrall, "sq_hp_3_thrall", false, "")
    if sq == sq_hp_2_troopers:
        return cw_4.gone(sq_hp_2_troopers, "sq_hp_2_troopers", false, "")
    if sq == sq_hp_2_troopers_tower:
        return cw_5.gone(sq_hp_2_troopers_tower, "sq_hp_2_troopers_tower", false, "")
    if sq == sq_gate_knights:
        return cw_6.gone(sq_gate_knights, "sq_gate_knights", false, "")
    if sq == sq_gate_thrall_intro:
        return cw_7.gone(sq_gate_thrall_intro, "sq_gate_thrall_intro", false, "")
    if sq == sq_gate_thrall_a:
        return cw_8.gone(sq_gate_thrall_a, "sq_gate_thrall_a", false, "")
    if sq == sq_gate_thrall_b:
        return cw_9.gone(sq_gate_thrall_b, "sq_gate_thrall_b", false, "")
    if sq == sq_gate_thrall_c:
        return cw_10.gone(sq_gate_thrall_c, "sq_gate_thrall_c", false, "")
    if sq == sq_gate_thrall_d:
        return cw_11.gone(sq_gate_thrall_d, "sq_gate_thrall_d", false, "")
    if sq == sq_court_low_a:
        return cw_12.gone(sq_court_low_a, "sq_court_low_a", true, "in the last fight of this world, before its end")
    if sq == sq_court_low_b:
        return cw_13.gone(sq_court_low_b, "sq_court_low_b", true, "in the last fight of this world, before its end")
    if sq == sq_court_high_a:
        return cw_14.gone(sq_court_high_a, "sq_court_high_a", true, "in the last fight of this world, before its end")
    if sq == sq_court_high_a_b:
        return cw_15.gone(sq_court_high_a_b, "sq_court_high_a_b", true, "in the last fight of this world, before its end")
    if sq == sq_court_high_b:
        return cw_16.gone(sq_court_high_b, "sq_court_high_b", true, "in the last fight of this world, before its end")
    if sq == sq_court_high_b_melee:
        return cw_17.gone(sq_court_high_b_melee, "sq_court_high_b_melee", true, "in the last fight of this world, before its end")
    if sq == sq_tube_front:
        return cw_18.gone(sq_tube_front, "sq_tube_front", true, "in the last fight of this world, before its end")
    if sq == sq_tube_shuttle:
        return cw_19.gone(sq_tube_shuttle, "sq_tube_shuttle", true, "in the last fight of this world, before its end")
    if sq == sq_tube_rear:
        return cw_20.gone(sq_tube_rear, "sq_tube_rear", true, "in the last fight of this world, before its end")
    if sq == sq_tube_rear_upper:
        return cw_21.gone(sq_tube_rear_upper, "sq_tube_rear_upper", true, "in the last fight of this world, before its end")
    if sq == sq_tube_thrall_a:
        return cw_22.gone(sq_tube_thrall_a, "sq_tube_thrall_a", true, "in the last fight of this world, before its end")
    if sq == sq_tube_thrall_b:
        return cw_23.gone(sq_tube_thrall_b, "sq_tube_thrall_b", true, "in the last fight of this world, before its end")
    if sq == sq_tube_thrall_c:
        return cw_24.gone(sq_tube_thrall_c, "sq_tube_thrall_c", true, "in the last fight of this world, before its end")
    if sq == sq_end_right_a:
        return cw_25.gone(sq_end_right_a, "sq_end_right_a", true, "in the last fight of this world, before its end")
    if sq == sq_end_right_b:
        return cw_26.gone(sq_end_right_b, "sq_end_right_b", true, "in the last fight of this world, before its end")
    if sq == sq_end_right_thrall:
        return cw_27.gone(sq_end_right_thrall, "sq_end_right_thrall", true, "in the last fight of this world, before its end")
    if sq == sq_end_center_a:
        return cw_28.gone(sq_end_center_a, "sq_end_center_a", true, "in the last fight of this world, before its end")
    if sq == sq_end_center_b:
        return cw_29.gone(sq_end_center_b, "sq_end_center_b", true, "in the last fight of this world, before its end")
    if sq == sq_end_center_thrall:
        return cw_30.gone(sq_end_center_thrall, "sq_end_center_thrall", true, "in the last fight of this world, before its end")
    if sq == sq_end_exit_a:
        return cw_31.gone(sq_end_exit_a, "sq_end_exit_a", true, "in the last fight of this world, before its end")
    if sq == sq_end_exit_b:
        return cw_32.gone(sq_end_exit_b, "sq_end_exit_b", true, "in the last fight of this world, before its end")
    if sq == sq_end_exit_thrall:
        return cw_33.gone(sq_end_exit_thrall, "sq_end_exit_thrall", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_hp_1_troopers_l, "sq_hp_1_troopers_l", false, "") or held
        held = cw_1.observe(sq_hp_1_troopers_r, "sq_hp_1_troopers_r", false, "") or held
        held = cw_2.observe(sq_hp_2_thrall, "sq_hp_2_thrall", false, "") or held
        held = cw_3.observe(sq_hp_3_thrall, "sq_hp_3_thrall", false, "") or held
        held = cw_4.observe(sq_hp_2_troopers, "sq_hp_2_troopers", false, "") or held
        held = cw_5.observe(sq_hp_2_troopers_tower, "sq_hp_2_troopers_tower", false, "") or held
        held = cw_6.observe(sq_gate_knights, "sq_gate_knights", false, "") or held
        held = cw_7.observe(sq_gate_thrall_intro, "sq_gate_thrall_intro", false, "") or held
        held = cw_8.observe(sq_gate_thrall_a, "sq_gate_thrall_a", false, "") or held
        held = cw_9.observe(sq_gate_thrall_b, "sq_gate_thrall_b", false, "") or held
        held = cw_10.observe(sq_gate_thrall_c, "sq_gate_thrall_c", false, "") or held
        held = cw_11.observe(sq_gate_thrall_d, "sq_gate_thrall_d", false, "") or held
        held = cw_12.observe(sq_court_low_a, "sq_court_low_a", true, "in the last fight of this world, before its end") or held
        held = cw_13.observe(sq_court_low_b, "sq_court_low_b", true, "in the last fight of this world, before its end") or held
        held = cw_14.observe(sq_court_high_a, "sq_court_high_a", true, "in the last fight of this world, before its end") or held
        held = cw_15.observe(sq_court_high_a_b, "sq_court_high_a_b", true, "in the last fight of this world, before its end") or held
        held = cw_16.observe(sq_court_high_b, "sq_court_high_b", true, "in the last fight of this world, before its end") or held
        held = cw_17.observe(sq_court_high_b_melee, "sq_court_high_b_melee", true, "in the last fight of this world, before its end") or held
        held = cw_18.observe(sq_tube_front, "sq_tube_front", true, "in the last fight of this world, before its end") or held
        held = cw_19.observe(sq_tube_shuttle, "sq_tube_shuttle", true, "in the last fight of this world, before its end") or held
        held = cw_20.observe(sq_tube_rear, "sq_tube_rear", true, "in the last fight of this world, before its end") or held
        held = cw_21.observe(sq_tube_rear_upper, "sq_tube_rear_upper", true, "in the last fight of this world, before its end") or held
        held = cw_22.observe(sq_tube_thrall_a, "sq_tube_thrall_a", true, "in the last fight of this world, before its end") or held
        held = cw_23.observe(sq_tube_thrall_b, "sq_tube_thrall_b", true, "in the last fight of this world, before its end") or held
        held = cw_24.observe(sq_tube_thrall_c, "sq_tube_thrall_c", true, "in the last fight of this world, before its end") or held
        held = cw_25.observe(sq_end_right_a, "sq_end_right_a", true, "in the last fight of this world, before its end") or held
        held = cw_26.observe(sq_end_right_b, "sq_end_right_b", true, "in the last fight of this world, before its end") or held
        held = cw_27.observe(sq_end_right_thrall, "sq_end_right_thrall", true, "in the last fight of this world, before its end") or held
        held = cw_28.observe(sq_end_center_a, "sq_end_center_a", true, "in the last fight of this world, before its end") or held
        held = cw_29.observe(sq_end_center_b, "sq_end_center_b", true, "in the last fight of this world, before its end") or held
        held = cw_30.observe(sq_end_center_thrall, "sq_end_center_thrall", true, "in the last fight of this world, before its end") or held
        held = cw_31.observe(sq_end_exit_a, "sq_end_exit_a", true, "in the last fight of this world, before its end") or held
        held = cw_32.observe(sq_end_exit_b, "sq_end_exit_b", true, "in the last fight of this world, before its end") or held
        held = cw_33.observe(sq_end_exit_thrall, "sq_end_exit_thrall", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_moon_m1_launchtubes: no squad report from the game yet in this world: waits hold")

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
    o_gate_exit_ketch.create()
    o_gate_exit_ketch.set_device_position(1)
    o_gate_exit.create()
    o_gate_exit.set_device_position(1)

def begin_helipad():
    sc_helipad.wake()

script sc_helipad():
    place_squads([sq_hp_1_troopers_l, sq_hp_1_troopers_r, sq_hp_2_thrall, sq_hp_3_thrall, sq_hp_2_troopers_tower], [])
    arm_squad(sq_hp_2_troopers)
    sq_hp_2_troopers.set_task("0xFD01CE49")  # ours (name match)
    carry_mark(sq_hp_2_troopers)
    sq_hp_2_troopers.place()
    sleep_until(squads_dead([sq_hp_1_troopers_l, sq_hp_1_troopers_r, sq_hp_2_thrall, sq_hp_3_thrall, sq_hp_2_troopers, sq_hp_2_troopers_tower], []))
    helipad_done = true

def begin_gate():
    o_gate_intro.create()
    o_gate_blocker.create()
    o_gate_lock01.create()
    o_gate_lock02.create()
    o_gate_lock03.create()
    sc_gate.wake()

script sc_gate():
    place_squads([sq_gate_thrall_intro, sq_gate_thrall_a, sq_gate_thrall_b, sq_gate_thrall_c, sq_gate_thrall_d], [])
    arm_squad(sq_gate_knights)
    sq_gate_knights.set_task("0x6DE6506F")  # ours (name match)
    carry_mark(sq_gate_knights)
    sq_gate_knights.place()
    sleep_until(squads_dead([sq_gate_knights, sq_gate_thrall_intro, sq_gate_thrall_a, sq_gate_thrall_b, sq_gate_thrall_c, sq_gate_thrall_d], []))
    gate_done = true

def gate_cleared():
    return gate_done

def begin_court():
    sc_court.wake()

script sc_court():
    fight([sq_court_low_a, sq_court_low_b, sq_court_high_a, sq_court_high_a_b, sq_court_high_b, sq_court_high_b_melee], [])
    fight([sq_tube_front, sq_tube_shuttle, sq_tube_rear, sq_tube_rear_upper, sq_tube_thrall_a, sq_tube_thrall_b, sq_tube_thrall_c], [])
    fight([sq_end_right_a, sq_end_right_b, sq_end_right_thrall, sq_end_center_a, sq_end_center_b, sq_end_center_thrall, sq_end_exit_a, sq_end_exit_b, sq_end_exit_thrall], [])
    court_done = true

def court_cleared():
    return court_done
