# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_venus_m02_southern_tides\act_venus_m02_southern_tides\bundle_b9d50318.es
#
# The headlands: the bundle 0xb9d50318 (slice set 80; no name found for it). Written: the Cyclops
# of the mind core and its Vex cloud (the prefab vex_dropship_m2_cyclops), and the monitor
# pm_m2_trigger with its volume. The Cyclops comes when a player is in that volume, or after 50 s,
# the wait of the same area's clouds in Venus patrol (both ours: read from the names). Not
# written: the three waves beside it (vex_dropship_m2_second_wave to fourth_wave; no recording
# read here says when they come) and the area's patrol groups.

@activity_bundle(0xb9d50318)
trigger_volume tv_m2_trigger
player_monitor pm_m2_trigger bind(tv_m2_trigger)
act_venus_m02_southern_tides_mind vex_dropship_m2_cyclops
static_array<object, 7> candy_dynamic_objects

def arm_squad(sq):
    pass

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

def begin_mind():
    sc_mind.wake()

script sc_mind():
    sleep_until_timeout(pm_m2_trigger.test_any_inside(), 50)  # open value, ours
    vex_dropship_m2_cyclops.start()

def mind_down():
    return vex_dropship_m2_cyclops.is_down()

# objects a recording of the original has from the moment the area loads: made when it first does
def make_area():
    candy_dynamic_objects[0].create()
    candy_dynamic_objects[1].create()
    candy_dynamic_objects[2].create()
    candy_dynamic_objects[3].create()
    candy_dynamic_objects[4].create()
    candy_dynamic_objects[5].create()
    candy_dynamic_objects[6].create()

@startup()
script sc_area():
    make_area()
