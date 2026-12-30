# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m5_strength\act_moon_m5_strength\bundle_43f9e8c3.es
#
# The launch tubes: the bundle 0x43f9e8c3 (slice set 24; no name found for it). Written: the
# court, tube and end squads one run of the live capture shows activate in slice 24, each at its
# volume. Not written: the hold-point, gate and other end squads, the other triggers and the
# monitor, the squad groups (the rows list no children) and the ogre roar sequence: one run of the
# live capture does not show them change and what places them is not in the rows. The gate objects
# (o_gate_exit, o_gate_intro, o_gate_blocker) are opened by the generic stand-in in the first
# phase that lists the bundle, the cinematic.

@activity_bundle(0x43f9e8c3)
trigger_volume tv_hecate
player_trigger pt_hecate bind(tv_hecate)
trigger_volume tv_spawn_courtlow
player_trigger pt_spawn_courtlow bind(tv_spawn_courtlow)
trigger_volume tv_tube
player_trigger pt_tube bind(tv_tube)
trigger_volume tv_spawn_tube_mid
player_trigger pt_spawn_tube_mid bind(tv_spawn_tube_mid)
trigger_volume tv_spawn_tube_low
player_trigger pt_spawn_tube_low bind(tv_spawn_tube_low)
trigger_volume tv_tube_retreat
player_trigger pt_tube_retreat bind(tv_tube_retreat)
trigger_volume tv_arena_end
player_trigger pt_arena_end bind(tv_arena_end)
trigger_volume tv_exit
player_trigger pt_exit bind(tv_exit)
squad sq_court_low_a
squad sq_court_high_a
objective obj_launchtubes_ch01_m03_friendly
squad sq_court_low_b
squad sq_court_high_b
squad sq_tube_shuttle
squad sq_tube_thrall_a
squad sq_tube_front
squad sq_tube_rear
squad sq_tube_thrall_b
squad sq_tube_rear_upper
squad sq_tube_thrall_c
squad sq_end_center_thrall
squad sq_end_exit_thrall
object o_gate_exit
object o_gate_intro
object o_gate_blocker

def arm_squad(sq):
    sq.set_objective(obj_launchtubes_ch01_m03_friendly)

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
    o_gate_exit.set_device_position(1)
    o_gate_intro.set_device_position(1)
    o_gate_blocker.set_device_position(1)

# Who comes when: Project Golden Age's recording of the original. Ours: a group also comes when the next one's volume is crossed.
def place_tubes():
    place_squads([sq_court_low_a, sq_court_high_a], [])
    sc_court.wake()
    sc_tube_shuttle.wake()
    sc_tube_mid.wake()
    sc_tube_low.wake()
    sc_tube_retreat.wake()
    sc_end_center.wake()
    sc_end_exit.wake()

script sc_court():
    pt_hecate.reset()
    pt_spawn_courtlow.reset()
    sleep_until(pt_hecate.is_triggered() or pt_spawn_courtlow.is_triggered())
    sleep_until(sq_court_low_a.alive_count() + sq_court_high_a.alive_count() <= 3 or pt_spawn_courtlow.is_triggered())
    place_squads([sq_court_low_b], [])
    sleep(3)
    sleep_until(sq_court_low_a.alive_count() + sq_court_high_a.alive_count() + sq_court_low_b.alive_count() <= 1)
    place_squads([sq_court_high_b], [])

script sc_tube_shuttle():
    pt_tube.reset()
    pt_spawn_tube_mid.reset()
    sleep_until(pt_tube.is_triggered() or pt_spawn_tube_mid.is_triggered())
    place_squads([sq_tube_shuttle, sq_tube_thrall_a], [])

script sc_tube_mid():
    pt_spawn_tube_low.reset()
    sleep_until(pt_spawn_tube_mid.is_triggered() or pt_spawn_tube_low.is_triggered())
    place_squads([sq_tube_front, sq_tube_rear, sq_tube_thrall_b], [])

script sc_tube_low():
    pt_tube_retreat.reset()
    sleep_until(pt_spawn_tube_low.is_triggered() or pt_tube_retreat.is_triggered())
    place_squads([sq_tube_rear_upper], [])

script sc_tube_retreat():
    sleep_until(pt_tube_retreat.is_triggered())
    place_squads([sq_tube_thrall_c], [])

script sc_end_center():
    pt_arena_end.reset()
    pt_exit.reset()
    sleep_until(pt_arena_end.is_triggered() or pt_exit.is_triggered())
    place_squads([sq_end_center_thrall], [])

script sc_end_exit():
    sleep_until(pt_exit.is_triggered())
    place_squads([sq_end_exit_thrall], [])

# objects a recording of the original has from the moment the area loads: made when it first does
def make_area():
    o_gate_blocker.create()
    o_gate_blocker.set_device_position(1)
    o_gate_exit.create()
    o_gate_exit.set_device_position(1)
    o_gate_intro.create()
    o_gate_intro.set_device_position(1)

@startup()
script sc_area():
    make_area()
