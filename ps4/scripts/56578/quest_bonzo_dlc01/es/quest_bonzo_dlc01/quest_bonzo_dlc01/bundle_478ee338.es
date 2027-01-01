# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\quest_bonzo_dlc01\quest_bonzo_dlc01\bundle_478ee338.es
#
# The refinery: the bundle 0x478ee338 (slice set 152; no name found for it). Written, in the order
# one run of the live capture shows them change: the ritual prefab (three Acolytes around a cloud,
# the Blade of Crota who comes out of it, the Hive behind him), then the five wave squads (the
# third and fourth together). The Acolytes and the cloud are there when the party arrives. The
# Blade comes when the three have fallen, as a published guide of the original tells it, or 15 s
# after somebody came into the room (ours; another account has him come with the Acolytes still
# there, and the prefab has a timer whose length is not in the rows). The waves stand further on,
# in the next room: four places on the way (pt_ramp_1, pt_ramp_2, pt_railyard and pt_knights, all
# crossed in that run) and four steps of the recorded order; that each place brings the step of
# its number is inferred, that the place after it brings it too is ours. Nothing waits on any of
# them. Not written: the prefab's objective, firing areas and timer, the triggers pt_init and
# pt_ramp (at the way in; what they gate is not known), the kill volume and the player monitor.

@activity_bundle(0x478ee338)
trigger_volume tv_ramp_1
player_trigger pt_ramp_1 bind(tv_ramp_1)
trigger_volume tv_ramp_2
player_trigger pt_ramp_2 bind(tv_ramp_2)
trigger_volume tv_railyard
player_trigger pt_railyard bind(tv_railyard)
trigger_volume tv_knights
player_trigger pt_knights bind(tv_knights)
squad sq_wave01
objective oj_main
squad sq_wave02
squad sq_wave03
squad sq_wave04
squad sq_wave05
quest_bonzo_dlc01_ritual ritual_spawn_of_crota_prefab

def arm_squad(sq):
    sq.set_objective(oj_main)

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

def begin_ritual():
    sc_ritual.wake()
    sc_wave_1.wake()
    sc_wave_2.wake()
    sc_wave_3.wake()
    sc_wave_4.wake()

script sc_ritual():
    ritual_spawn_of_crota_prefab.place_acolytes()
    sleep_until(ritual_spawn_of_crota_prefab.found() or ritual_spawn_of_crota_prefab.acolytes_down())
    sleep_until_timeout(ritual_spawn_of_crota_prefab.acolytes_down(), 15)  # ours
    ritual_spawn_of_crota_prefab.burst()
    sleep(1)  # as Sardon's cloud: one recording
    ritual_spawn_of_crota_prefab.place_spawn()
    ritual_spawn_of_crota_prefab.place_waves()

# The next room: each step at its place on the way, or at the next one.
script sc_wave_1():
    sleep_until(sq_wave01.area_entered())
    pt_ramp_1.reset()
    pt_ramp_2.reset()
    sleep_until(pt_ramp_1.is_triggered() or pt_ramp_2.is_triggered())
    place_squads([sq_wave01], [])

script sc_wave_2():
    sleep_until(sq_wave02.area_entered())
    pt_railyard.reset()
    sleep_until(pt_ramp_2.is_triggered() or pt_railyard.is_triggered())
    place_squads([sq_wave02], [])

script sc_wave_3():
    sleep_until(sq_wave03.area_entered())
    pt_knights.reset()
    sleep_until(pt_railyard.is_triggered() or pt_knights.is_triggered())
    place_squads([sq_wave03, sq_wave04], [])

script sc_wave_4():
    sleep_until(sq_wave05.area_entered())
    sleep_until(pt_knights.is_triggered())
    place_squads([sq_wave05], [])
