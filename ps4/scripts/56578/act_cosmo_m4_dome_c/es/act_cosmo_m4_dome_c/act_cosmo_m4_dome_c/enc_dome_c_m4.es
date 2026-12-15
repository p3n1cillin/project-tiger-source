# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_cosmo_m4_dome_c\act_cosmo_m4_dome_c\enc_dome_c_m4.es
#
# The dome's control level: the bundle enc_dome_c_m4 (slice set 72), served by one run of the live
# capture once slice 72 is entered. Written, in the order that run serves them: the corridor
# squads (sq_fallen_corridor01a, 01c1, 01d, 02a, 02b), the landing, corridor 01b, flank and raised
# squads, the control entrance squads (sq_fallen_controlentrance01, controlentrance_shanks,
# controlentrance_guards), the control ambush (sq_fallen_ctrlambush01 to 03), the o2 placement
# (obj_placement_m4_o2), the satellite event objects and terminal device
# (o_hei_satellite_event_a01, a02, o_terminal_invis_device), the Hive assault in three groups (the
# first thrall squads with a heavy, then thrall[0] with troopers 02a and b and a heavy, then
# thrall[1] with troopers 03a to c and a heavy) and the finish placement
# (obj_placement_m4_finish). Which objective each belongs to is ours; the group order is capture.
# The auto door (o_auto_door02) is created open (device position 1) as the mission starts (the
# value is the reference's, the place ours), the two satellite objects go to 0 and then 1 (3 s
# apart) and the o2 console to 0.28 once used, all the 56578 reference script's values and order;
# the console's flicker is not written. Not written: the other thrall elements (thrall[2] to [4]),
# the other troopers and heavies, the second thrall and landing squads
# (sq_hive_assault_thrall_first3, sq_t2_*, sq_ds_*), the sniper squad, the spawn monitors (pm_*),
# the wave announce sequence and action points, the squad groups and what places any of them
# (trigger firing is never on the wire).

@activity_bundle("enc_dome_c_m4")
bool corridors_done = false
bool assault_done = false
object o_auto_door02
object o_hei_satellite_event_a01
object o_hei_satellite_event_a02
object o_terminal_invis_device
squad sq_fallen_corridor01a
squad sq_fallen_corridor01c1
squad sq_fallen_corridor01d
squad sq_fallen_corridor02a
squad sq_fallen_corridor02b
squad sq_fallen_landing01
squad sq_fallen_corridor01b
squad sq_fallen_flank01
squad sq_fallen_raised01
squad sq_fallen_controlentrance01
squad sq_fallen_controlentrance_shanks
squad sq_fallen_controlentrance_guards
squad sq_fallen_ctrlambush01
squad sq_fallen_ctrlambush02
squad sq_fallen_ctrlambush03
squad sq_hive_assault_thrall_first1
squad sq_hive_assault_thrall_first2
squad sq_hive_assault_heavy01a
squad sq_hive_assault_trooper02a
squad sq_hive_assault_trooper02b
squad sq_hive_assault_heavy02a
static_array<squad, 5> sq_hive_assault_thrall
squad sq_hive_assault_trooper03a
squad sq_hive_assault_trooper03b
squad sq_hive_assault_trooper03c
squad sq_hive_assault_heavy03a
act_cosmo_m4_dome_c_interact obj_placement_m4_o2
act_cosmo_m4_dome_c_interact obj_placement_m4_finish
act_cosmo_m4_dome_c_squadwait cw_0
act_cosmo_m4_dome_c_squadwait cw_1
act_cosmo_m4_dome_c_squadwait cw_2
act_cosmo_m4_dome_c_squadwait cw_3
act_cosmo_m4_dome_c_squadwait cw_4
act_cosmo_m4_dome_c_squadwait cw_5
act_cosmo_m4_dome_c_squadwait cw_6
act_cosmo_m4_dome_c_squadwait cw_7
act_cosmo_m4_dome_c_squadwait cw_8
act_cosmo_m4_dome_c_squadwait cw_9
act_cosmo_m4_dome_c_squadwait cw_10
act_cosmo_m4_dome_c_squadwait cw_11
act_cosmo_m4_dome_c_squadwait cw_12
act_cosmo_m4_dome_c_squadwait cw_13
act_cosmo_m4_dome_c_squadwait cw_14
act_cosmo_m4_dome_c_squadwait cw_15
act_cosmo_m4_dome_c_squadwait cw_16
act_cosmo_m4_dome_c_squadwait cw_17
act_cosmo_m4_dome_c_squadwait cw_18
act_cosmo_m4_dome_c_squadwait cw_19
act_cosmo_m4_dome_c_squadwait cw_20
act_cosmo_m4_dome_c_squadwait cw_21
act_cosmo_m4_dome_c_squadwait cw_22
act_cosmo_m4_dome_c_squadwait cw_23
act_cosmo_m4_dome_c_squadwait cw_24
act_cosmo_m4_dome_c_squadwait cw_25
act_cosmo_m4_dome_c_squadwait cw_26

# The wait on a squad (ours, see act_cosmo_m4_dome_c_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_fallen_corridor01a:
        cw_0.mark()
    if sq == sq_fallen_corridor01c1:
        cw_1.mark()
    if sq == sq_fallen_corridor01d:
        cw_2.mark()
    if sq == sq_fallen_corridor02a:
        cw_3.mark()
    if sq == sq_fallen_corridor02b:
        cw_4.mark()
    if sq == sq_fallen_landing01:
        cw_5.mark()
    if sq == sq_fallen_corridor01b:
        cw_6.mark()
    if sq == sq_fallen_flank01:
        cw_7.mark()
    if sq == sq_fallen_raised01:
        cw_8.mark()
    if sq == sq_fallen_controlentrance01:
        cw_9.mark()
    if sq == sq_fallen_controlentrance_shanks:
        cw_10.mark()
    if sq == sq_fallen_controlentrance_guards:
        cw_11.mark()
    if sq == sq_fallen_ctrlambush01:
        cw_12.mark()
    if sq == sq_fallen_ctrlambush02:
        cw_13.mark()
    if sq == sq_fallen_ctrlambush03:
        cw_14.mark()
    if sq == sq_hive_assault_thrall_first1:
        cw_15.mark()
    if sq == sq_hive_assault_thrall_first2:
        cw_16.mark()
    if sq == sq_hive_assault_heavy01a:
        cw_17.mark()
    if sq == sq_hive_assault_thrall[0]:
        cw_18.mark()
    if sq == sq_hive_assault_trooper02a:
        cw_19.mark()
    if sq == sq_hive_assault_trooper02b:
        cw_20.mark()
    if sq == sq_hive_assault_heavy02a:
        cw_21.mark()
    if sq == sq_hive_assault_thrall[1]:
        cw_22.mark()
    if sq == sq_hive_assault_trooper03a:
        cw_23.mark()
    if sq == sq_hive_assault_trooper03b:
        cw_24.mark()
    if sq == sq_hive_assault_trooper03c:
        cw_25.mark()
    if sq == sq_hive_assault_heavy03a:
        cw_26.mark()
    pass

def squad_gone(sq):
    if sq == sq_fallen_corridor01a:
        return cw_0.gone(sq_fallen_corridor01a, "sq_fallen_corridor01a", false, "")
    if sq == sq_fallen_corridor01c1:
        return cw_1.gone(sq_fallen_corridor01c1, "sq_fallen_corridor01c1", false, "")
    if sq == sq_fallen_corridor01d:
        return cw_2.gone(sq_fallen_corridor01d, "sq_fallen_corridor01d", false, "")
    if sq == sq_fallen_corridor02a:
        return cw_3.gone(sq_fallen_corridor02a, "sq_fallen_corridor02a", false, "")
    if sq == sq_fallen_corridor02b:
        return cw_4.gone(sq_fallen_corridor02b, "sq_fallen_corridor02b", false, "")
    if sq == sq_fallen_landing01:
        return cw_5.gone(sq_fallen_landing01, "sq_fallen_landing01", false, "")
    if sq == sq_fallen_corridor01b:
        return cw_6.gone(sq_fallen_corridor01b, "sq_fallen_corridor01b", false, "")
    if sq == sq_fallen_flank01:
        return cw_7.gone(sq_fallen_flank01, "sq_fallen_flank01", false, "")
    if sq == sq_fallen_raised01:
        return cw_8.gone(sq_fallen_raised01, "sq_fallen_raised01", false, "")
    if sq == sq_fallen_controlentrance01:
        return cw_9.gone(sq_fallen_controlentrance01, "sq_fallen_controlentrance01", false, "")
    if sq == sq_fallen_controlentrance_shanks:
        return cw_10.gone(sq_fallen_controlentrance_shanks, "sq_fallen_controlentrance_shanks", false, "")
    if sq == sq_fallen_controlentrance_guards:
        return cw_11.gone(sq_fallen_controlentrance_guards, "sq_fallen_controlentrance_guards", false, "")
    if sq == sq_fallen_ctrlambush01:
        return cw_12.gone(sq_fallen_ctrlambush01, "sq_fallen_ctrlambush01", false, "")
    if sq == sq_fallen_ctrlambush02:
        return cw_13.gone(sq_fallen_ctrlambush02, "sq_fallen_ctrlambush02", false, "")
    if sq == sq_fallen_ctrlambush03:
        return cw_14.gone(sq_fallen_ctrlambush03, "sq_fallen_ctrlambush03", false, "")
    if sq == sq_hive_assault_thrall_first1:
        return cw_15.gone(sq_hive_assault_thrall_first1, "sq_hive_assault_thrall_first1", true, "in the last fight of this world, before its end")
    if sq == sq_hive_assault_thrall_first2:
        return cw_16.gone(sq_hive_assault_thrall_first2, "sq_hive_assault_thrall_first2", true, "in the last fight of this world, before its end")
    if sq == sq_hive_assault_heavy01a:
        return cw_17.gone(sq_hive_assault_heavy01a, "sq_hive_assault_heavy01a", true, "in the last fight of this world, before its end")
    if sq == sq_hive_assault_thrall[0]:
        return cw_18.gone(sq_hive_assault_thrall[0], "sq_hive_assault_thrall[0]", true, "in the last fight of this world, before its end")
    if sq == sq_hive_assault_trooper02a:
        return cw_19.gone(sq_hive_assault_trooper02a, "sq_hive_assault_trooper02a", true, "in the last fight of this world, before its end")
    if sq == sq_hive_assault_trooper02b:
        return cw_20.gone(sq_hive_assault_trooper02b, "sq_hive_assault_trooper02b", true, "in the last fight of this world, before its end")
    if sq == sq_hive_assault_heavy02a:
        return cw_21.gone(sq_hive_assault_heavy02a, "sq_hive_assault_heavy02a", true, "in the last fight of this world, before its end")
    if sq == sq_hive_assault_thrall[1]:
        return cw_22.gone(sq_hive_assault_thrall[1], "sq_hive_assault_thrall[1]", true, "in the last fight of this world, before its end")
    if sq == sq_hive_assault_trooper03a:
        return cw_23.gone(sq_hive_assault_trooper03a, "sq_hive_assault_trooper03a", true, "in the last fight of this world, before its end")
    if sq == sq_hive_assault_trooper03b:
        return cw_24.gone(sq_hive_assault_trooper03b, "sq_hive_assault_trooper03b", true, "in the last fight of this world, before its end")
    if sq == sq_hive_assault_trooper03c:
        return cw_25.gone(sq_hive_assault_trooper03c, "sq_hive_assault_trooper03c", true, "in the last fight of this world, before its end")
    if sq == sq_hive_assault_heavy03a:
        return cw_26.gone(sq_hive_assault_heavy03a, "sq_hive_assault_heavy03a", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_fallen_corridor01a, "sq_fallen_corridor01a", false, "") or held
        held = cw_1.observe(sq_fallen_corridor01c1, "sq_fallen_corridor01c1", false, "") or held
        held = cw_2.observe(sq_fallen_corridor01d, "sq_fallen_corridor01d", false, "") or held
        held = cw_3.observe(sq_fallen_corridor02a, "sq_fallen_corridor02a", false, "") or held
        held = cw_4.observe(sq_fallen_corridor02b, "sq_fallen_corridor02b", false, "") or held
        held = cw_5.observe(sq_fallen_landing01, "sq_fallen_landing01", false, "") or held
        held = cw_6.observe(sq_fallen_corridor01b, "sq_fallen_corridor01b", false, "") or held
        held = cw_7.observe(sq_fallen_flank01, "sq_fallen_flank01", false, "") or held
        held = cw_8.observe(sq_fallen_raised01, "sq_fallen_raised01", false, "") or held
        held = cw_9.observe(sq_fallen_controlentrance01, "sq_fallen_controlentrance01", false, "") or held
        held = cw_10.observe(sq_fallen_controlentrance_shanks, "sq_fallen_controlentrance_shanks", false, "") or held
        held = cw_11.observe(sq_fallen_controlentrance_guards, "sq_fallen_controlentrance_guards", false, "") or held
        held = cw_12.observe(sq_fallen_ctrlambush01, "sq_fallen_ctrlambush01", false, "") or held
        held = cw_13.observe(sq_fallen_ctrlambush02, "sq_fallen_ctrlambush02", false, "") or held
        held = cw_14.observe(sq_fallen_ctrlambush03, "sq_fallen_ctrlambush03", false, "") or held
        held = cw_15.observe(sq_hive_assault_thrall_first1, "sq_hive_assault_thrall_first1", true, "in the last fight of this world, before its end") or held
        held = cw_16.observe(sq_hive_assault_thrall_first2, "sq_hive_assault_thrall_first2", true, "in the last fight of this world, before its end") or held
        held = cw_17.observe(sq_hive_assault_heavy01a, "sq_hive_assault_heavy01a", true, "in the last fight of this world, before its end") or held
        held = cw_18.observe(sq_hive_assault_thrall[0], "sq_hive_assault_thrall[0]", true, "in the last fight of this world, before its end") or held
        held = cw_19.observe(sq_hive_assault_trooper02a, "sq_hive_assault_trooper02a", true, "in the last fight of this world, before its end") or held
        held = cw_20.observe(sq_hive_assault_trooper02b, "sq_hive_assault_trooper02b", true, "in the last fight of this world, before its end") or held
        held = cw_21.observe(sq_hive_assault_heavy02a, "sq_hive_assault_heavy02a", true, "in the last fight of this world, before its end") or held
        held = cw_22.observe(sq_hive_assault_thrall[1], "sq_hive_assault_thrall[1]", true, "in the last fight of this world, before its end") or held
        held = cw_23.observe(sq_hive_assault_trooper03a, "sq_hive_assault_trooper03a", true, "in the last fight of this world, before its end") or held
        held = cw_24.observe(sq_hive_assault_trooper03b, "sq_hive_assault_trooper03b", true, "in the last fight of this world, before its end") or held
        held = cw_25.observe(sq_hive_assault_trooper03c, "sq_hive_assault_trooper03c", true, "in the last fight of this world, before its end") or held
        held = cw_26.observe(sq_hive_assault_heavy03a, "sq_hive_assault_heavy03a", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_cosmo_m4_dome_c: no squad report from the game yet in this world: waits hold")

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

# the auto door opens as the mission starts, with nothing to wait for: the value 1 is the 56578 reference script's, the place is
# ours (the reference does it at the bundle's startup, and the party meets this door before the control level's phase)
def open_auto_door():
    o_auto_door02.create()
    o_auto_door02.set_device_position(1)

def begin_corridors():
    sc_control_fights.wake()

script sc_control_fights():
    fight([sq_fallen_corridor01a, sq_fallen_corridor01c1, sq_fallen_corridor01d, sq_fallen_corridor02a, sq_fallen_corridor02b], [])
    fight([sq_fallen_landing01, sq_fallen_corridor01b, sq_fallen_flank01, sq_fallen_raised01], [])
    fight([sq_fallen_controlentrance01, sq_fallen_controlentrance_shanks, sq_fallen_controlentrance_guards], [])
    fight([sq_fallen_ctrlambush01, sq_fallen_ctrlambush02, sq_fallen_ctrlambush03], [])
    corridors_done = true

def corridors_cleared():
    return corridors_done

def arm_o2():
    obj_placement_m4_o2.arm()

def o2_used():
    return obj_placement_m4_o2.used()

def o2_disarm():
    obj_placement_m4_o2.disarm()

# the console: device position 0.28 once it is used (the 56578 reference script's value; its flicker afterwards is not written)
def begin_console():
    sc_o2_console_state.wake()

script sc_o2_console_state():
    sleep_until(obj_placement_m4_o2.used())  # ours: the console shows its state once a player has used it
    obj_placement_m4_o2._object.set_device_position(0.28)

def begin_assault():
    o_hei_satellite_event_a01.create()
    o_hei_satellite_event_a02.create()
    o_terminal_invis_device.create()
    sc_satellites.wake()
    sc_hive_assault_run.wake()

# the two satellite objects: device position 0 as they appear, then 1 and, 3 s later, 1 (the 56578 reference script's values and
# 3 s; the reference writes the first 1 once the terminal device exists, which is here)
script sc_satellites():
    o_hei_satellite_event_a01.set_device_position(0)
    o_hei_satellite_event_a02.set_device_position(0)
    o_hei_satellite_event_a01.set_device_position(1)
    sleep(3)  # the 56578 reference script's timing
    o_hei_satellite_event_a02.set_device_position(1)

script sc_hive_assault_run():
    fight([sq_hive_assault_thrall_first1, sq_hive_assault_thrall_first2, sq_hive_assault_heavy01a], [])
    fight([sq_hive_assault_thrall[0], sq_hive_assault_trooper02a, sq_hive_assault_trooper02b, sq_hive_assault_heavy02a], [])
    fight([sq_hive_assault_thrall[1], sq_hive_assault_trooper03a, sq_hive_assault_trooper03b, sq_hive_assault_trooper03c, sq_hive_assault_heavy03a], [])
    assault_done = true

def assault_cleared():
    return assault_done

def arm_finish():
    obj_placement_m4_finish.arm()

# the finish is done by the area, not by a use: its flag goes with the objective
def disarm_finish():
    obj_placement_m4_finish.disarm()
