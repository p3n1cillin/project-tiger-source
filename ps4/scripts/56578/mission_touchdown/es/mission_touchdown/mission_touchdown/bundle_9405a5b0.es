# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_touchdown\mission_touchdown\bundle_9405a5b0.es
#
# The caves: the encounter of phase_touchdown_infiltrate_shroud, in the bundle 0x9405a5b0 (no name
# found for it). Written (the 56578 reference notes' values and order): the cave and hall squads
# that come at the shroud trigger, with their tasks, the two lures with their triggers, the lures'
# devices and the six bridges. Not written: the Taken effect, the other cave, exterior and hall
# squads, the monitors. Authored from the row names.

@activity_bundle(0x9405a5b0)
bool chasm_reached = false
bool placed_cave2_h1_squad = false
bool placed_hall1_h1_squad = false
objective infiltrate_objective
squad cave2_h1_squad
squad hall1_h1_squad
squad hall2_h1_squad
object hall_lure
object chasm_lure
device bridge00_device
device bridge01_device
device bridge02_device
device bridge03_device
device bridge04_device
device bridge05_device
device hall_lure_device
device chasm_lure_device
player_trigger shroud_trigger
player_trigger hall_kickoff_trigger
player_trigger chasm_kickoff_trigger
encounter_handle bundle_5476e5b1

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

# Waits until a squad is down by n of its size (ours: counted only once the client reported it alive; one it has not shown in 60 s, while it
# reports others, is not waited on).
def wait_thinned(sq, size, n):
    sleep_until(sq.was_reported_alive() or sq.reports_flowing(), 0.5)
    sleep_until_timeout(sq.was_reported_alive(), 60)
    if sq.was_reported_alive():
        sleep_until(sq.alive_count() <= size - n)

# A cave and a hall squad stand there from the start (Project Golden Age's recording of the original), the other hall squad waits for
# the shroud trigger, and the lures stand ahead of the party (lanes of beats, see beats.mjs; the 56578 reference notes' values). The
# second one floats at the chasm and leaves at the trigger the content has there, by its name and place (inferred): the notes' one, the
# hall's fallback, lies 100 m before it, so it was gone before the party came. A party can walk past that spot: the phase then says it is there.
def reach_chasm():
    chasm_reached = true

def place_caves():
    bridge00_device.set_device_position(1)
    bridge01_device.set_device_position(1)
    bridge02_device.set_device_position(1)
    bridge03_device.set_device_position(1)
    bridge04_device.set_device_position(1)
    bridge05_device.set_device_position(1)
    cave2_h1_squad.set_objective(infiltrate_objective)
    place_squads([hall2_h1_squad], [])
    cave2_h1_squad.set_task("0x88697CA4")
    cave2_h1_squad.place()
    placed_cave2_h1_squad = true
    lane_shroud.wake()
    lane_lures.wake()

script lane_shroud():
    shroud_trigger.reset()
    sleep_until(shroud_trigger.is_triggered())
    placed_hall1_h1_squad = true

script lane_lures():
    hall_lure.create()
    hall_kickoff_trigger.reset()
    sleep_until(hall_kickoff_trigger.is_triggered())
    hall_lure_device.set_device_position(1)
    bundle_5476e5b1.reach(2)
    chasm_lure.create()
    sleep(2)
    hall_lure.delete_object()
    chasm_kickoff_trigger.reset()
    sleep_until(chasm_kickoff_trigger.is_triggered() or chasm_reached)
    chasm_lure_device.set_device_position(1)
    bundle_5476e5b1.reach(3)
    sleep(4)
    chasm_lure.delete_object()
