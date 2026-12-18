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
object o_auto_door02
object o_hei_satellite_event_a01
object o_hei_satellite_event_a02
object o_terminal_invis_device
player_monitor pm_refresh_corridor01
player_monitor pm_corridor01c_spawn
player_monitor pm_corridor01d_spawn
player_monitor pm_refresh_corridor02
player_monitor pm_refresh_outdoor_enc01
player_monitor pm_outdoor_enc_start
player_monitor pm_outdoor_enc_wave02
player_monitor pm_refresh_guards01
objective obj_dome_c_m4_fallen
objective obj_dome_c_m4_hive
sequence seq_hive_wave_announce
squad sq_fallen_corridor01a
squad sq_fallen_corridor01b
squad sq_fallen_corridor01c1
squad sq_fallen_corridor01d
squad sq_fallen_corridor02a
squad sq_fallen_corridor02b
squad sq_fallen_flank01
squad sq_fallen_raised01
squad sq_fallen_landing01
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
squad sq_hive_assault_trooper03a
squad sq_hive_assault_trooper03b
squad sq_hive_assault_trooper03c
squad sq_hive_assault_heavy03a
static_array<squad, 5> sq_hive_assault_thrall
act_cosmo_m4_dome_c_interact obj_placement_m4_o2
act_cosmo_m4_dome_c_interact obj_placement_m4_finish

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
    for sq in squads:
        if sq.alive_count() > 0:
            return false
    return true

def arrays_dead(groups):
    for group in groups:
        for sq in group:
            if sq.alive_count() > 0:
                return false
    return true

def squads_dead(squads, groups):
    return group_dead(squads) and arrays_dead(groups)

# Place a group (single squads and arrays of squads) and wait for it to be dead.
def fight(squads, groups):
    place_squads(squads, groups)
    sleep_until(squads_dead(squads, groups))

# A boss killed before it is seen standing must not hang the phase: wait
# briefly for it to stand, then for it to fall.
def wait_fall(boss):
    sleep_until_timeout(boss.is_alive(), 30)  # open value: ours
    sleep_until(not boss.is_alive())

# The 56578 reference script points each side's squads at its own AI objective as the bundle starts and gives every squad a task before
# it is placed or moved on; without one a placed squad stands where it spawned (the patrols stood still and then ran at the player). The
# Fallen corridors, landing and control-room guards and the three Hive waves follow its order, waits and monitors. Not written: the
# Fallen skiff and the Hive ships (command scripts), so a squad the reference drops from a ship is placed at that moment instead.
# the auto door opens as the mission starts, with nothing to wait for: the value 1 is the 56578 reference script's, the place is
# ours (the reference does it at the bundle's startup, and the party meets this door before the control level's phase)
def open_auto_door():
    o_auto_door02.create()
    o_auto_door02.set_device_position(1)
    for sq in [sq_fallen_corridor01a, sq_fallen_corridor01b, sq_fallen_corridor01c1, sq_fallen_corridor01d, sq_fallen_corridor02a, sq_fallen_corridor02b, sq_fallen_flank01, sq_fallen_raised01, sq_fallen_landing01, sq_fallen_controlentrance01, sq_fallen_controlentrance_shanks, sq_fallen_controlentrance_guards, sq_fallen_ctrlambush01, sq_fallen_ctrlambush02, sq_fallen_ctrlambush03]:
        sq.set_objective(obj_dome_c_m4_fallen)
    for sq in [sq_hive_assault_thrall_first1, sq_hive_assault_thrall_first2, sq_hive_assault_heavy01a, sq_hive_assault_trooper02a, sq_hive_assault_trooper02b, sq_hive_assault_heavy02a, sq_hive_assault_trooper03a, sq_hive_assault_trooper03b, sq_hive_assault_trooper03c, sq_hive_assault_heavy03a, sq_hive_assault_thrall[0], sq_hive_assault_thrall[1]]:
        sq.set_objective(obj_dome_c_m4_hive)
    bring_in(sq_fallen_corridor01a, "0x3063824D")
    bring_in(sq_fallen_corridor01b, "0x2B7C851A")
    bring_in(sq_fallen_corridor02a, "0x2B7C8519")
    bring_in(sq_fallen_corridor02b, "0x3C7C73C1")

# a squad is given its task, then placed
def bring_in(sq, task):
    sq.set_task(task)
    sq.place()

# the party is outside, or past the first corridor
def outside():
    return pm_refresh_outdoor_enc01.test_any_inside() or pm_outdoor_enc_start.test_any_inside()

def past_corridor01():
    return pm_corridor01d_spawn.test_any_inside() or pm_refresh_corridor02.test_any_inside() or outside()

def begin_corridors():
    sc_control_fights.wake()

# The Fallen of the corridors, the landing, the guards and the ambush (the 56578 reference script's tasks, order and gaps; the skiff is not
# written, so the landing squad is placed where the skiff would set it down). A step that waits on the party also goes on once the party is past it.
script sc_control_fights():
    sleep(6)
    sq_fallen_corridor01a.set_task("0x2B7C851F")
    sleep_until_timeout(pm_refresh_corridor01.test_any_inside() or past_corridor01(), 300)  # open value (ours)
    sq_fallen_corridor01a.set_task("0x3063824D")
    sleep_until_timeout(pm_corridor01c_spawn.test_any_inside() or past_corridor01(), 300)  # open value (ours)
    bring_in(sq_fallen_corridor01c1, "0xE8837089")
    bring_in(sq_fallen_corridor01d, "0x79A61F55")
    sleep_until_timeout(sq_fallen_corridor02a.alive_count() == 0 or outside(), 300)  # open value (ours)
    for sq in [sq_fallen_corridor02a, sq_fallen_corridor02b]:
        sq.set_task("0x7AA620AB")
    sleep_until_timeout(outside(), 300)  # open value (ours)
    for sq in [sq_fallen_corridor01a, sq_fallen_corridor01b, sq_fallen_corridor01c1, sq_fallen_corridor01d, sq_fallen_corridor02a, sq_fallen_corridor02b]:
        sq.set_task("0x2B7C851E")
    bring_in(sq_fallen_flank01, "0x56D1F80B")
    bring_in(sq_fallen_raised01, "0x3FB06BC8")
    bring_in(sq_fallen_landing01, "0xA422EB12")
    sleep(5)
    sleep_until_timeout(sq_fallen_flank01.alive_count() <= 1, 300)  # open value (ours)
    for sq in [sq_fallen_landing01, sq_fallen_flank01]:
        sq.set_task("0xA37293E5")
    sleep_until_timeout(sq_fallen_flank01.alive_count() == 0, 300)  # open value (ours)
    sleep(6)
    for sq in [sq_fallen_landing01, sq_fallen_flank01, sq_fallen_raised01]:
        sq.set_task("0xF88C44FE")
    bring_in(sq_fallen_controlentrance01, "0x69B0C736")
    bring_in(sq_fallen_controlentrance_shanks, "0xAE2A5D00")
    bring_in(sq_fallen_controlentrance_guards, "0xE62C9256")
    sleep_until_timeout(pm_refresh_guards01.test_any_inside(), 300)  # open value (ours)
    sq_fallen_controlentrance01.set_task("0x2B7C8518")
    bring_in(sq_fallen_ctrlambush01, "0x796C857D")
    bring_in(sq_fallen_ctrlambush03, "0x796C857D")
    bring_in(sq_fallen_ctrlambush02, "0x796C857D")
    sleep(5)
    sq_fallen_controlentrance01.set_task("0xE62C9256")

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

# The three Hive waves in the reference's order and gaps. Ours: the ships are not written, so each squad is placed where the ship would drop it;
# the reference waits for the party to cross the wave02 monitor first, and ends the phase when the last wave is down.
script sc_hive_assault_run():
    sleep_until_timeout(pm_outdoor_enc_wave02.test_any_inside(), 300)  # open value (ours)
    sleep(14)
    bring_in(sq_hive_assault_thrall_first1, "0x35D0A469")
    bring_in(sq_hive_assault_thrall_first2, "0x35D0A469")
    seq_hive_wave_announce.start()
    sleep(5)
    bring_in(sq_hive_assault_heavy01a, "0x56D7ABC2")
    sleep(3)
    sleep_until_timeout(sq_hive_assault_thrall_first2.alive_count() == 0, 300)  # open value (ours)
    sleep(21)
    bring_in(sq_hive_assault_thrall[0], "0x35D0A469")
    sleep(5)
    bring_in(sq_hive_assault_trooper02a, "0x5669B0C8")
    sleep(3)
    bring_in(sq_hive_assault_trooper02b, "0x5669B0C8")
    sleep(4)
    bring_in(sq_hive_assault_heavy02a, "0x2B7C851C")
    sleep(3)
    sleep_until_timeout(sq_hive_assault_trooper02a.alive_count() == 0, 300)  # open value (ours)
    sleep_until_timeout(sq_hive_assault_trooper02b.alive_count() == 0, 300)  # open value (ours)
    sleep(1)
    bring_in(sq_hive_assault_thrall[1], "0x35D0A469")
    for sq in [sq_hive_assault_trooper02a, sq_hive_assault_trooper02b, sq_hive_assault_heavy01a]:
        sq.set_task("0x2B7C851F")
    sleep(12)
    bring_in(sq_hive_assault_trooper03a, "0xA422EB12")
    sleep(3)
    bring_in(sq_hive_assault_trooper03b, "0xA422EB12")
    sleep(3)
    bring_in(sq_hive_assault_trooper03c, "0xA422EB12")
    sleep(5)
    bring_in(sq_hive_assault_heavy03a, "0x2B7C851D")
    sleep(14)
    for sq in [sq_hive_assault_trooper03a, sq_hive_assault_trooper03b, sq_hive_assault_trooper03c]:
        sq.set_task("0x2B7C851F")

# the reference ends the phase once the Knight has dropped and the last wave is dead
def assault_seen():
    return sq_hive_assault_heavy03a.alive_count() > 0

def assault_cleared():
    return sq_hive_assault_trooper03a.alive_count() + sq_hive_assault_trooper03b.alive_count() + sq_hive_assault_trooper03c.alive_count() + sq_hive_assault_heavy03a.alive_count() == 0

def arm_finish():
    obj_placement_m4_finish.arm()

# the finish is done by the area, not by a use: its flag goes with the objective
def disarm_finish():
    obj_placement_m4_finish.disarm()
