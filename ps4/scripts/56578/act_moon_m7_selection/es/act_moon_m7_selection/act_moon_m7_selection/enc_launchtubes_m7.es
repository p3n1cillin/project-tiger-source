# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m7_selection\act_moon_m7_selection\enc_launchtubes_m7.es
#
# The launch tubes of the way to the selection: the bundle enc_launchtubes_m7 (slice set 24; the
# FNV-1 of the name is the group id 0x52f0f353). Written: the bowl, tube and floor squads, each
# group placed once a player enters its volume (Project Golden Age's recording of the original),
# the watch started, and the gates opened, by the first phase (the goto to the launch tubes),
# because the party walks these rooms while that goto is the active objective. Stand-in (ours):
# the volume of each room also fills the one before it. Not written: the bowl's Knight, the
# floor's Wizard and cleaver Knights (not in that recording), the bowl's cutter (sq_bowl_cutter
# with its pilot) and its control point paths, the squad groups themselves (the rows list no
# children), the door trigger and the shake volumes, the kill volumes, the seeder prefab's objects
# and the tasks of the AI objective that no squad name matches.

@activity_bundle(0x52f0f353)
trigger_volume tv_bowl
player_trigger pt_bowl bind(tv_bowl)
trigger_volume tv_tube
player_trigger pt_tube bind(tv_tube)
trigger_volume tv_tube_troopers
player_trigger pt_tube_troopers bind(tv_tube_troopers)
trigger_volume tv_floor
player_trigger pt_floor bind(tv_floor)
trigger_volume tv_floor_inner
player_trigger pt_floor_inner bind(tv_floor_inner)
squad sq_bowl_wizard_a
squad sq_bowl_wizard_b
squad sq_bowl_trooper_a
squad sq_bowl_trooper_b
squad sq_bowl_trooper_c
objective obj_launchtubes_m7
squad sq_tube_ogre
squad sq_tube_knight_a
squad sq_tube_knight_b
squad sq_tube_trooper_a
squad sq_tube_trooper_b
squad sq_tube_trooper_c
squad sq_floor_knight_a
squad sq_floor_knight_b
squad sq_floor_trooper_a
squad sq_floor_trooper_b
squad sq_floor_trooper_c
squad sq_floor_trooper_d
squad sq_floor_thrall_a
squad sq_floor_thrall_b
squad sq_floor_thrall_c
object o_gate_intro
object o_gate_blocker
object o_gate_exit
encounter_handle bundle_995fbd7f  # recorded sequences

def arm_squad(sq):
    sq.set_objective(obj_launchtubes_m7)

def place_group(squads):
    for sq in squads:
        arm_squad(sq)
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
            arm_squad(sq)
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

# stand-in (ours): opened when the area's objective starts; the trigger is not in the rows
def open_doors():
    o_gate_intro.create()
    o_gate_intro.set_device_position(1)
    o_gate_blocker.create()
    o_gate_blocker.set_device_position(1)
    o_gate_exit.create()
    o_gate_exit.set_device_position(1)

def begin_tubes():
    sc_bowl.wake()
    sc_tube.wake()
    sc_tube_troopers.wake()
    sc_floor.wake()
    sc_inner.wake()

# Stand-in (ours): a room also fills when a later room's volume is crossed. Which squads and which volume: Project Golden Age's recording of the original.
script sc_bowl():
    sleep_until(sq_bowl_wizard_a.area_entered())
    pt_bowl.reset()
    pt_tube.reset()
    sleep_until(pt_bowl.is_triggered() or pt_tube.is_triggered())
    place_squads([sq_bowl_wizard_a, sq_bowl_wizard_b, sq_bowl_trooper_a, sq_bowl_trooper_b, sq_bowl_trooper_c], [])

script sc_tube():
    sleep_until(sq_tube_ogre.area_entered())
    pt_tube_troopers.reset()
    sleep_until(pt_tube.is_triggered() or pt_tube_troopers.is_triggered())
    place_squads([sq_tube_knight_a, sq_tube_knight_b], [])
    arm_squad(sq_tube_ogre)
    sq_tube_ogre.set_task("0x5ED3A887")  # ours (name match)
    sq_tube_ogre.place()

script sc_tube_troopers():
    sleep_until(sq_tube_trooper_a.area_entered())
    pt_floor.reset()
    sleep_until(pt_tube_troopers.is_triggered() or pt_floor.is_triggered())
    place_squads([sq_tube_trooper_a, sq_tube_trooper_b, sq_tube_trooper_c], [])

script sc_floor():
    sleep_until(sq_floor_knight_a.area_entered())
    pt_floor_inner.reset()
    sleep_until(pt_floor.is_triggered() or pt_floor_inner.is_triggered())
    place_squads([sq_floor_knight_a, sq_floor_knight_b, sq_floor_trooper_a, sq_floor_trooper_b, sq_floor_trooper_c, sq_floor_trooper_d], [])

script sc_inner():
    sleep_until(sq_floor_thrall_a.area_entered())
    sleep_until(pt_floor_inner.is_triggered())
    place_squads([sq_floor_thrall_a, sq_floor_thrall_b, sq_floor_thrall_c], [])

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(sq_tube_trooper_b.was_reported_alive())
    sleep_until(sq_tube_trooper_b.alive_count() == 0)
    sleep(4.5)
    bundle_995fbd7f.seq_dialog_selection_eris_roar_1.cue_start()
# end of recorded sequences
