# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_cosmo_m2_dome_c\act_cosmo_m2_dome_c\enc_dome_c_m2.es
#
# The dome's Fallen: the bundle enc_dome_c_m2 (slice set 72), served by one run of the live
# capture once slice 72 is entered. Written, in the order that run serves them: the first
# placement (obj_placement_m2_o3a), the pipe room squads (sq_fallen_piperoom01a and b, then the
# basement door o_basement_door01, created 1.3 s after both 01a and 01b are dead (the reference
# waits for 01b alone; ours is the pair) with device position 1, 3 s before the next pair (the
# 56578 reference script's value and timings); sq_fallen_piperoom02a and b, then the reinforcement
# sq_fallen_piperoom_reinf01), the guards (sq_fallen_guards01 with the early wave 2 squads
# sq_t2_fallen_wave02a, sq_t2_fallen_wave02b and sq_fallen_wave02c to e and wave 3 squad
# sq_fallen_wave03c, then sq_fallen_guards02a to d), the waves (sq_fallen_wave01a to c;
# sq_fallen_wave02a and b; sq_fallen_wave03a and b) and the second placement
# (obj_placement_m2_o4b). Which objective each belongs to is ours; the group order is capture. How
# the early wave 2 squads of the capture map to the rows is read from the row names (the tier-2
# rows are only a and b). The first placement's console (obj_placement_m2_o3a) goes to device
# position 1 13.3 s after the last wave's squads (sq_fallen_wave03a and b) are dead (the 56578
# reference script's value and timing; the squads it tracks are ours to match). Not written: the
# other tier-2 squads, the stairs ambush squad, the spawn monitors and triggers (pm_*, pt_*), the
# wave announce sequence and action points, the squad groups, the firing areas and what places any
# of them (trigger firing is never on the wire).

@activity_bundle("enc_dome_c_m2")
bool pipe_done = false
bool waves_done = false
object o_basement_door01
squad sq_fallen_piperoom01a
squad sq_fallen_piperoom01b
squad sq_fallen_piperoom02a
squad sq_fallen_piperoom02b
squad sq_fallen_piperoom_reinf01
squad sq_fallen_guards01
squad sq_t2_fallen_wave02a
squad sq_t2_fallen_wave02b
squad sq_fallen_wave02c
squad sq_fallen_wave02d
squad sq_fallen_wave02e
squad sq_fallen_wave03c
squad sq_fallen_guards02a
squad sq_fallen_guards02b
squad sq_fallen_guards02c
squad sq_fallen_guards02d
squad sq_fallen_wave01a
squad sq_fallen_wave01b
squad sq_fallen_wave01c
squad sq_fallen_wave02a
squad sq_fallen_wave02b
squad sq_fallen_wave03a
squad sq_fallen_wave03b
act_cosmo_m2_dome_c_interact obj_placement_m2_o3a
act_cosmo_m2_dome_c_interact_plain obj_placement_m2_o4b
act_cosmo_m2_dome_c_squadwait cw_0
act_cosmo_m2_dome_c_squadwait cw_1
act_cosmo_m2_dome_c_squadwait cw_2
act_cosmo_m2_dome_c_squadwait cw_3
act_cosmo_m2_dome_c_squadwait cw_4
act_cosmo_m2_dome_c_squadwait cw_5
act_cosmo_m2_dome_c_squadwait cw_6
act_cosmo_m2_dome_c_squadwait cw_7
act_cosmo_m2_dome_c_squadwait cw_8
act_cosmo_m2_dome_c_squadwait cw_9
act_cosmo_m2_dome_c_squadwait cw_10
act_cosmo_m2_dome_c_squadwait cw_11
act_cosmo_m2_dome_c_squadwait cw_12
act_cosmo_m2_dome_c_squadwait cw_13
act_cosmo_m2_dome_c_squadwait cw_14
act_cosmo_m2_dome_c_squadwait cw_15
act_cosmo_m2_dome_c_squadwait cw_16
act_cosmo_m2_dome_c_squadwait cw_17
act_cosmo_m2_dome_c_squadwait cw_18
act_cosmo_m2_dome_c_squadwait cw_19
act_cosmo_m2_dome_c_squadwait cw_20
act_cosmo_m2_dome_c_squadwait cw_21
act_cosmo_m2_dome_c_squadwait cw_22

# The wait on a squad (ours, see act_cosmo_m2_dome_c_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_fallen_piperoom01a:
        cw_0.mark()
    if sq == sq_fallen_piperoom01b:
        cw_1.mark()
    if sq == sq_fallen_piperoom02a:
        cw_2.mark()
    if sq == sq_fallen_piperoom02b:
        cw_3.mark()
    if sq == sq_fallen_piperoom_reinf01:
        cw_4.mark()
    if sq == sq_fallen_guards01:
        cw_5.mark()
    if sq == sq_t2_fallen_wave02a:
        cw_6.mark()
    if sq == sq_t2_fallen_wave02b:
        cw_7.mark()
    if sq == sq_fallen_wave02c:
        cw_8.mark()
    if sq == sq_fallen_wave02d:
        cw_9.mark()
    if sq == sq_fallen_wave02e:
        cw_10.mark()
    if sq == sq_fallen_wave03c:
        cw_11.mark()
    if sq == sq_fallen_guards02a:
        cw_12.mark()
    if sq == sq_fallen_guards02b:
        cw_13.mark()
    if sq == sq_fallen_guards02c:
        cw_14.mark()
    if sq == sq_fallen_guards02d:
        cw_15.mark()
    if sq == sq_fallen_wave01a:
        cw_16.mark()
    if sq == sq_fallen_wave01b:
        cw_17.mark()
    if sq == sq_fallen_wave01c:
        cw_18.mark()
    if sq == sq_fallen_wave02a:
        cw_19.mark()
    if sq == sq_fallen_wave02b:
        cw_20.mark()
    if sq == sq_fallen_wave03a:
        cw_21.mark()
    if sq == sq_fallen_wave03b:
        cw_22.mark()
    pass

def squad_gone(sq):
    if sq == sq_fallen_piperoom01a:
        return cw_0.gone(sq_fallen_piperoom01a, "sq_fallen_piperoom01a", false, "")
    if sq == sq_fallen_piperoom01b:
        return cw_1.gone(sq_fallen_piperoom01b, "sq_fallen_piperoom01b", false, "")
    if sq == sq_fallen_piperoom02a:
        return cw_2.gone(sq_fallen_piperoom02a, "sq_fallen_piperoom02a", false, "")
    if sq == sq_fallen_piperoom02b:
        return cw_3.gone(sq_fallen_piperoom02b, "sq_fallen_piperoom02b", false, "")
    if sq == sq_fallen_piperoom_reinf01:
        return cw_4.gone(sq_fallen_piperoom_reinf01, "sq_fallen_piperoom_reinf01", false, "")
    if sq == sq_fallen_guards01:
        return cw_5.gone(sq_fallen_guards01, "sq_fallen_guards01", false, "")
    if sq == sq_t2_fallen_wave02a:
        return cw_6.gone(sq_t2_fallen_wave02a, "sq_t2_fallen_wave02a", false, "")
    if sq == sq_t2_fallen_wave02b:
        return cw_7.gone(sq_t2_fallen_wave02b, "sq_t2_fallen_wave02b", false, "")
    if sq == sq_fallen_wave02c:
        return cw_8.gone(sq_fallen_wave02c, "sq_fallen_wave02c", false, "")
    if sq == sq_fallen_wave02d:
        return cw_9.gone(sq_fallen_wave02d, "sq_fallen_wave02d", false, "")
    if sq == sq_fallen_wave02e:
        return cw_10.gone(sq_fallen_wave02e, "sq_fallen_wave02e", false, "")
    if sq == sq_fallen_wave03c:
        return cw_11.gone(sq_fallen_wave03c, "sq_fallen_wave03c", false, "")
    if sq == sq_fallen_guards02a:
        return cw_12.gone(sq_fallen_guards02a, "sq_fallen_guards02a", false, "")
    if sq == sq_fallen_guards02b:
        return cw_13.gone(sq_fallen_guards02b, "sq_fallen_guards02b", false, "")
    if sq == sq_fallen_guards02c:
        return cw_14.gone(sq_fallen_guards02c, "sq_fallen_guards02c", false, "")
    if sq == sq_fallen_guards02d:
        return cw_15.gone(sq_fallen_guards02d, "sq_fallen_guards02d", false, "")
    if sq == sq_fallen_wave01a:
        return cw_16.gone(sq_fallen_wave01a, "sq_fallen_wave01a", true, "in the last fight of this world, before its end")
    if sq == sq_fallen_wave01b:
        return cw_17.gone(sq_fallen_wave01b, "sq_fallen_wave01b", true, "in the last fight of this world, before its end")
    if sq == sq_fallen_wave01c:
        return cw_18.gone(sq_fallen_wave01c, "sq_fallen_wave01c", true, "in the last fight of this world, before its end")
    if sq == sq_fallen_wave02a:
        return cw_19.gone(sq_fallen_wave02a, "sq_fallen_wave02a", true, "in the last fight of this world, before its end")
    if sq == sq_fallen_wave02b:
        return cw_20.gone(sq_fallen_wave02b, "sq_fallen_wave02b", true, "in the last fight of this world, before its end")
    if sq == sq_fallen_wave03a:
        return cw_21.gone(sq_fallen_wave03a, "sq_fallen_wave03a", true, "in the last fight of this world, before its end")
    if sq == sq_fallen_wave03b:
        return cw_22.gone(sq_fallen_wave03b, "sq_fallen_wave03b", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_fallen_piperoom01a, "sq_fallen_piperoom01a", false, "") or held
        held = cw_1.observe(sq_fallen_piperoom01b, "sq_fallen_piperoom01b", false, "") or held
        held = cw_2.observe(sq_fallen_piperoom02a, "sq_fallen_piperoom02a", false, "") or held
        held = cw_3.observe(sq_fallen_piperoom02b, "sq_fallen_piperoom02b", false, "") or held
        held = cw_4.observe(sq_fallen_piperoom_reinf01, "sq_fallen_piperoom_reinf01", false, "") or held
        held = cw_5.observe(sq_fallen_guards01, "sq_fallen_guards01", false, "") or held
        held = cw_6.observe(sq_t2_fallen_wave02a, "sq_t2_fallen_wave02a", false, "") or held
        held = cw_7.observe(sq_t2_fallen_wave02b, "sq_t2_fallen_wave02b", false, "") or held
        held = cw_8.observe(sq_fallen_wave02c, "sq_fallen_wave02c", false, "") or held
        held = cw_9.observe(sq_fallen_wave02d, "sq_fallen_wave02d", false, "") or held
        held = cw_10.observe(sq_fallen_wave02e, "sq_fallen_wave02e", false, "") or held
        held = cw_11.observe(sq_fallen_wave03c, "sq_fallen_wave03c", false, "") or held
        held = cw_12.observe(sq_fallen_guards02a, "sq_fallen_guards02a", false, "") or held
        held = cw_13.observe(sq_fallen_guards02b, "sq_fallen_guards02b", false, "") or held
        held = cw_14.observe(sq_fallen_guards02c, "sq_fallen_guards02c", false, "") or held
        held = cw_15.observe(sq_fallen_guards02d, "sq_fallen_guards02d", false, "") or held
        held = cw_16.observe(sq_fallen_wave01a, "sq_fallen_wave01a", true, "in the last fight of this world, before its end") or held
        held = cw_17.observe(sq_fallen_wave01b, "sq_fallen_wave01b", true, "in the last fight of this world, before its end") or held
        held = cw_18.observe(sq_fallen_wave01c, "sq_fallen_wave01c", true, "in the last fight of this world, before its end") or held
        held = cw_19.observe(sq_fallen_wave02a, "sq_fallen_wave02a", true, "in the last fight of this world, before its end") or held
        held = cw_20.observe(sq_fallen_wave02b, "sq_fallen_wave02b", true, "in the last fight of this world, before its end") or held
        held = cw_21.observe(sq_fallen_wave03a, "sq_fallen_wave03a", true, "in the last fight of this world, before its end") or held
        held = cw_22.observe(sq_fallen_wave03b, "sq_fallen_wave03b", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_cosmo_m2_dome_c: no squad report from the game yet in this world: waits hold")

def place_group(squads):
    for sq in squads:
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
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

def begin_pipe_room():
    obj_placement_m2_o3a.arm()
    sc_pipe_room.wake()

def o3a_used():
    return obj_placement_m2_o3a.used()

def disarm_o3a():
    obj_placement_m2_o3a.disarm()

script sc_pipe_room():
    fight([sq_fallen_piperoom01a, sq_fallen_piperoom01b], [])
    sleep(1.3)  # the 56578 reference script's timing
    o_basement_door01.create()
    o_basement_door01.set_device_position(1)
    sleep(3)  # the 56578 reference script's timing
    fight([sq_fallen_piperoom02a, sq_fallen_piperoom02b], [])
    fight([sq_fallen_piperoom_reinf01], [])
    fight([sq_fallen_guards01, sq_t2_fallen_wave02a, sq_t2_fallen_wave02b, sq_fallen_wave02c, sq_fallen_wave02d, sq_fallen_wave02e, sq_fallen_wave03c], [])
    fight([sq_fallen_guards02a, sq_fallen_guards02b, sq_fallen_guards02c, sq_fallen_guards02d], [])
    pipe_done = true

def begin_waves():
    sc_fallen_waves_run.wake()

script sc_fallen_waves_run():
    fight([sq_fallen_wave01a, sq_fallen_wave01b, sq_fallen_wave01c], [])
    fight([sq_fallen_wave02a, sq_fallen_wave02b], [])
    fight([sq_fallen_wave03a, sq_fallen_wave03b], [])
    waves_done = true
    sleep(13.3)  # the 56578 reference script's timing, from the last wave's death; objectives do not wait for it
    obj_placement_m2_o3a._object.set_device_position(1)

def waves_cleared():
    return waves_done

def arm_o4b():
    obj_placement_m2_o4b.arm()

def o4b_used():
    return obj_placement_m2_o4b.used()
