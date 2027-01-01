# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_deja\mission_deja\bundle_63e75cfa.es
#
# The strength: the bundle 0x63e75cfa (slice set 88; no name found for it). Written: the squads
# one run of the live capture shows change, in that order: ambient skirmisher 0, ambient hunter 0
# and the ambient wizard squad; then, on the return to slice 88, the A, B and C ambush squads
# together. The first and second doors, their locks and the relics that open them are ordered. Not
# written: the other ambient skirmishers and hunter, the first-door monitor and ghost link, the
# ambush triggers and volumes, the objective rows, the Taken fx object, the kill volumes, the
# trooper utility objects and the squad groups: one run of the live capture does not show them
# change and what places them is not in the rows.

@activity_bundle(0x63e75cfa)
bool first_done = false
bool doors_armed = false
bool second_done = false
bool ambient_done = false
bool ambush_done = false
device first_door_device
device second_door_device
static_array<squad, 3> ambient_skirmisher_squads
static_array<squad, 2> ambient_hunter_squads
squad ambient_wizard_squad
static_array<squad, 1> ambush_a_anchor_squads
static_array<squad, 3> ambush_a_skirmisher_squads
static_array<squad, 1> ambush_a_turret_squads
static_array<squad, 1> ambush_b_skirmisher_squads
static_array<squad, 1> ambush_b_turret_squads
static_array<squad, 2> ambush_b_suppressor_squads
static_array<squad, 2> ambush_b_hunter_squads
static_array<squad, 1> ambush_b_orb_guardian_squads
static_array<squad, 2> ambush_c_orb_guardian_squads
static_array<squad, 1> ambush_c_hunter_squads
static_array<squad, 8> ambush_c_skirmisher_squads
static_array<squad, 2> ambush_c_suppressor_squads
static_array<squad, 1> ambush_c_wizard_squads
static_array<squad, 1> ambush_c_turret_squads
static_array<mission_deja_lock, 1> first_door_locks
static_array<mission_deja_lock, 2> second_door_locks
encounter_handle bundle_28edd4dd  # recorded sequences

bool seq_at_b05f7ce3 = false  # recorded sequences
bool seq_at_8889ec69 = false  # recorded sequences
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

def begin_ambient():
    sc_ambient.wake()

script sc_ambient():
    place_squads([ambient_skirmisher_squads[0]], [])
    place_squads([ambient_hunter_squads[0]], [])
    place_squads([ambient_wizard_squad], [])
    ambient_done = true

def ambient_cleared():
    return ambient_done

def begin_ambush():
    sc_ambush.wake()

script sc_ambush():
    place_squads([], [ambush_a_anchor_squads, ambush_a_skirmisher_squads, ambush_a_turret_squads, ambush_b_skirmisher_squads, ambush_b_turret_squads, ambush_b_suppressor_squads, ambush_b_hunter_squads, ambush_b_orb_guardian_squads, ambush_c_orb_guardian_squads, ambush_c_hunter_squads, ambush_c_skirmisher_squads, ambush_c_suppressor_squads, ambush_c_wizard_squads, ambush_c_turret_squads])
    ambush_done = true

def ambush_cleared():
    return ambush_done

# Each door has its relics: one for the first, two for the second. It opens four seconds after its last lock (recorded).
# Several steps ask for it; only the first counts: a script woken while it waits stops waiting, and the door would open without its relics.
def arm_doors():
    if not doors_armed:
        doors_armed = true
        sc_first_door.wake()
        sc_second_door.wake()
        sc_turret_a.wake()
        sc_turret_b.wake()

script sc_first_door():
    first_door_locks[0].arm()
    sleep_until(first_door_locks[0].opened())
    sleep(4)
    first_door_device.set_device_position(1)
    seq_at_b05f7ce3 = true  # recorded sequences
    first_done = true

def first_open():
    return first_done

script sc_second_door():
    second_door_locks[0].arm()
    second_door_locks[1].arm()
    sleep_until(second_door_locks[0].opened() and second_door_locks[1].opened())
    sleep(4)
    second_door_device.set_device_position(1)
    seq_at_8889ec69 = true  # recorded sequences
    second_done = true

# one recording: a turret squad comes back after 10 s empty, up to 2 bodies for A's and 5 for B's; not once the second door is open (ours)
script sc_turret_a():
    left = 1
    empty = 0
    while left > 0 and not second_done:
        sleep(1)
        if ambush_a_turret_squads[0].was_reported_alive() and ambush_a_turret_squads[0].alive_count() == 0:
            empty = empty + 1
        else:
            empty = 0
        if empty >= 10:
            ambush_a_turret_squads[0].respawn()
            left = left - 1
            empty = 0

script sc_turret_b():
    left = 4
    empty = 0
    while left > 0 and not second_done:
        sleep(1)
        if ambush_b_turret_squads[0].was_reported_alive() and ambush_b_turret_squads[0].alive_count() == 0:
            empty = empty + 1
        else:
            empty = 0
        if empty >= 10:
            ambush_b_turret_squads[0].respawn()
            left = left - 1
            empty = 0

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(first_door_device.get_device_position() == 1)
    bundle_28edd4dd.dialog_115_sequence.cue_start()

@startup()
script seq_cue_2():
    sleep_until(seq_at_b05f7ce3)
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xff0bf112", "music", "0x45df")

@startup()
script seq_cue_3():
    sleep_until(seq_at_8889ec69)
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xff0bf112", "music", "0x47df")
# end of recorded sequences
