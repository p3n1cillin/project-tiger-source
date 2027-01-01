# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_turing\mission_turing\bundle_8c776dc2.es
#
# The crypt: the encounter of goto_mind_a_phase, in the bundle 0x8c776dc2 (no name found for it).
# Written: the centurion and the psion (centurion_squad, psion_squad), the squads one run of the
# live capture serves, and the two strike doors (devices). Not written: the slide hop-on, the
# centurion spawn trigger and the end music trigger. Authored from the row names.

@activity_bundle(0x8c776dc2)
bool crypt_left = false
device device_turing_strikedoor_left
device device_turing_strikedoor_right
squad centurion_squad
squad psion_squad
objective mission_turing_crypt_objective

def arm_squad(sq):
    sq.set_objective(mission_turing_crypt_objective)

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

def place_crypt():
    place_squads([centurion_squad, psion_squad], [])
    sc_refill_psions.wake()

def open_strike_doors():
    device_turing_strikedoor_left.set_device_position(1)
    device_turing_strikedoor_right.set_device_position(1)
    crypt_left = true

# one recording: a Psion comes back once one has died (counted as a loss of the squad's bodies; not once the doors open, ours)
script sc_refill_psions():
    left = 1
    while left > 0 and not crypt_left:
        sleep(1)
        if psion_squad.was_reported_alive() and psion_squad.alive_count() < 3:
            psion_squad.respawn()
            left = left - 1
