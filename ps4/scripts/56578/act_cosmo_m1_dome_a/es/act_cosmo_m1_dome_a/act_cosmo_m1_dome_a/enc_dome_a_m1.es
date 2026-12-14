# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_cosmo_m1_dome_a\act_cosmo_m1_dome_a\enc_dome_a_m1.es
#
# The dome's Hive: the bundle enc_dome_a_m1 (slice set 64), served by one run of the live capture
# once slice 64 is entered. Written: the basement's placement (obj_placement_m1_o1b, an object
# with an interactable), the basement thrall and troopers (sq_hive_basement_thrall01,
# sq_hive_basement_troopers01, sq_hive_basement_troopers02), the basement door (o_door01), the
# four scare squads (sq_hive_scare02a to d), and the upper front, back, wizard and rush squads.
# Every squad is pointed at the bundle's one AI objective (obj_hive_dome_a01) and given its task
# by name, as the 56578 reference script does; no default task or default objective is needed. The
# basement's flow follows the reference's order and timing: once the keypad is used the console's
# device position is set to 0.4, 5.2 s later to 1, 1.1 s later the thrall and troopers are placed
# on their first tasks, 2.7 s later the door's device position is set to 1, 2.5 s later the scare
# squads come in three steps 0.5 s apart (02b; 02a and 02c; 02d); nothing opens or is placed
# before the use. Three player triggers drive the basement's waves as the reference does: the
# first (pt_spawn_hive_intro01) changes the thrall's task, announces the wave
# (seq_hive_wave_announce) and steps the music; the second (pt_spawn_hive_intro02) changes the
# first troopers' task and starts the Ghost's basement line; the third
# (pt_spawn_hive_intro02_force) puts the second troopers on their task and, 3.4 s later, the first
# troopers on a new one. The second troopers are not placed at any other time. The upper floor
# waits for pt_thrall_unfreeze (the top of the stairs), then follows the reference's tasks and
# waits: the wizard is placed at once, the second front squad 0.4 s later, the wizard's task
# changes 0.8 s after that, the first front squad is waited on (seen, then dead), the front squads
# change task 1.8 s and 3.5 s after that, the first rush squad joins, and 0.1 s and 0.7 s after
# the wizard dies the last rush and back squads get their tasks. A squad the reference only gives
# a task is placed by this script at the moment it first gets one (ours: the host places nothing
# by itself). No wait here has a timeout: if the client never reports a trigger, the script waits.
# The Ghost's upper-floor lines start on pt_upper_rush01_spawn (or the sequence bundle's own
# trigger for the same line) and pt_upper_wizard_fallback_disable. Not written: the first scare
# squad (sq_hive_scare01) and the tier-2 squads (sq_t2_*), which that run does not serve, the
# other spawn triggers and monitors, the action point, the squad groups and the firing areas.
# pt_upper_rush02_spawn, the trigger on the upper floor's far side, ends the mission.

@activity_bundle("enc_dome_a_m1")
object o_door01
trigger_volume tv_upper_rush02_spawn
player_trigger pt_upper_rush02_spawn bind(tv_upper_rush02_spawn)
trigger_volume tv_spawn_hive_intro01
player_trigger pt_spawn_hive_intro01 bind(tv_spawn_hive_intro01)
trigger_volume tv_spawn_hive_intro02
player_trigger pt_spawn_hive_intro02 bind(tv_spawn_hive_intro02)
trigger_volume tv_spawn_hive_intro02_force
player_trigger pt_spawn_hive_intro02_force bind(tv_spawn_hive_intro02_force)
trigger_volume tv_thrall_unfreeze
player_trigger pt_thrall_unfreeze bind(tv_thrall_unfreeze)
trigger_volume tv_upper_rush01_spawn
player_trigger pt_upper_rush01_spawn bind(tv_upper_rush01_spawn)
trigger_volume tv_upper_wizard_fallback_disable
player_trigger pt_upper_wizard_fallback_disable bind(tv_upper_wizard_fallback_disable)
sequence seq_hive_wave_announce
objective obj_hive_dome_a01
squad sq_hive_scare02a
squad sq_hive_scare02b
squad sq_hive_scare02c
squad sq_hive_scare02d
squad sq_hive_basement_thrall01
squad sq_hive_basement_troopers01
squad sq_hive_basement_troopers02
squad sq_hive_upper_front01
squad sq_hive_upper_front02
squad sq_hive_upper_front03
squad sq_hive_upper_back01
squad sq_hive_upper_back02
squad sq_hive_upper_wizard01
squad sq_hive_upper_rush01
squad sq_hive_upper_rush02
act_cosmo_m1_dome_a_interact obj_placement_m1_o1b
encounter_handle bundle_8bd80dbe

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

def arm_squads():
    for sq in [sq_hive_scare02a, sq_hive_scare02b, sq_hive_scare02c, sq_hive_scare02d, sq_hive_basement_thrall01, sq_hive_basement_troopers01, sq_hive_basement_troopers02, sq_hive_upper_front01, sq_hive_upper_front02, sq_hive_upper_front03, sq_hive_upper_back01, sq_hive_upper_back02, sq_hive_upper_wizard01, sq_hive_upper_rush01, sq_hive_upper_rush02]:
        sq.set_objective(obj_hive_dome_a01)

# a squad the reference only gives a task is placed here the first time it gets one (ours)
def place_on_task(sq, task):
    sq.set_task(task)
    sq.place()

def sleep_until_dead(sq):
    sleep_until(sq.alive_count() > 0)
    sleep_until(sq.alive_count() == 0)

def begin_basement():
    arm_squads()
    obj_placement_m1_o1b.arm()
    sc_basement.wake()
    sc_intro01.wake()
    sc_intro02.wake()
    sc_intro02_force.wake()

def placement_used():
    return obj_placement_m1_o1b.used()

script sc_basement():
    o_door01.create()
    sleep_until(obj_placement_m1_o1b.used())
    keypad = obj_placement_m1_o1b._object
    keypad.set_device_position(0.4)  # the 56578 reference script's value
    sleep(5.2)  # the 56578 reference script's timing, from one retail capture
    keypad.set_device_position(1)
    sleep(1.1)  # the 56578 reference script's timing, from one retail capture
    place_on_task(sq_hive_basement_thrall01, "0x0A52BC0C")
    place_on_task(sq_hive_basement_troopers01, "0x8F0587D7")
    sleep(2.7)  # the 56578 reference script's timing, from one retail capture
    o_door01.set_device_position(1)
    sleep(2.5)  # the 56578 reference script's timing, from one retail capture
    sq_hive_scare02b.place()
    sleep(0.5)  # the 56578 reference script's timing, from one retail capture
    sq_hive_scare02a.place()
    sq_hive_scare02c.place()
    sleep(0.5)  # the 56578 reference script's timing, from one retail capture
    sq_hive_scare02d.place()

# the first basement trigger: the thrall moves, the wave is announced, the music steps up
script sc_intro01():
    sleep_until(pt_spawn_hive_intro01.is_triggered())
    sq_hive_basement_thrall01.set_task("0xC0A49850")
    seq_hive_wave_announce.start()
    bundle_8bd80dbe.music_mask(7)

# the second basement trigger: the first troopers move, the Ghost's basement line starts
script sc_intro02():
    sleep_until(pt_spawn_hive_intro02.is_triggered())
    sq_hive_basement_troopers01.set_task("0x2B7C8518")
    bundle_8bd80dbe.basement_arrival_line()

script sc_intro02_force():
    sleep_until(pt_spawn_hive_intro02_force.is_triggered())
    place_on_task(sq_hive_basement_troopers02, "0x8F0587DE")
    sleep(3.4)  # the 56578 reference script's timing
    sq_hive_basement_troopers01.set_task("0x2B7C8512")

def begin_upper():
    sc_upper.wake()
    sc_line_wizard.wake()
    sc_line_fallback.wake()

# the upper floor wakes when a player is at the top of the stairs; the wizard's death releases the rush
script sc_upper():
    sleep_until(pt_thrall_unfreeze.is_triggered())
    bundle_8bd80dbe.music_mask(15)
    place_on_task(sq_hive_upper_front03, "0x355B0386")
    place_on_task(sq_hive_upper_back01, "0x8E05866A")
    place_on_task(sq_hive_upper_wizard01, "0x8F0587D6")
    sq_hive_upper_front01.place()
    sleep(0.4)  # the 56578 reference script's timing
    place_on_task(sq_hive_upper_front02, "0xA422EB12")
    sleep(0.8)  # the 56578 reference script's timing
    sq_hive_upper_wizard01.set_task("0x8F0587D9")
    sleep_until_dead(sq_hive_upper_front01)
    sleep(1.8)  # the 56578 reference script's timing
    sq_hive_upper_front02.set_task("0x8E058669")
    sq_hive_upper_front03.set_task("0x8E058669")
    sleep(3.5)  # the 56578 reference script's timing
    sq_hive_upper_front02.set_task("0x8F0587DD")
    sq_hive_upper_front03.set_task("0x8F0587DD")
    place_on_task(sq_hive_upper_rush01, "0x185D6C4D")
    sleep_until_dead(sq_hive_upper_wizard01)
    sleep(0.1)  # the 56578 reference script's timing
    sq_hive_upper_wizard01.set_task("0x8F0587D6")
    sleep(0.7)  # the 56578 reference script's timing
    place_on_task(sq_hive_upper_rush02, "0x8F0587DA")
    place_on_task(sq_hive_upper_back02, "0x537FECCB")

# the wizard's line: the reference's trigger, or the sequence bundle's own trigger for the same line
script sc_line_wizard():
    sleep_until(pt_upper_rush01_spawn.is_triggered() or bundle_8bd80dbe.wizard_line_trigger_reached())
    bundle_8bd80dbe.wizard_line()

script sc_line_fallback():
    sleep_until(pt_upper_wizard_fallback_disable.is_triggered())
    bundle_8bd80dbe.upper_line()

# the wizard has appeared, then is dead (the original's order: it waits for one alive, then for none)
def wizard_seen():
    return sq_hive_upper_wizard01.alive_count() > 0

def wizard_dead():
    return sq_hive_upper_wizard01.alive_count() == 0

# a player is in the trigger volume on the upper floor's far side
def far_side_reached():
    return pt_upper_rush02_spawn.is_triggered()
