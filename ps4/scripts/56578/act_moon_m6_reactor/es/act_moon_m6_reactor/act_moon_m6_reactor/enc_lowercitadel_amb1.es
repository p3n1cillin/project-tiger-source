# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m6_reactor\act_moon_m6_reactor\enc_lowercitadel_amb1.es
#
# The Lower Citadel's ambush: the bundle enc_lowercitadel_amb1 (slice set 40; the FNV-1 of the
# name is the group id 0x651ac41f; act_moon_m3_lowercitadel scripts the same bundle in full).
# Written, ours: the squads of its Wisdom side (the Wisdom transport sq_wisdom_trans, the Wisdom
# hall sq_hall_wisdom, the two Wisdom waves sq_wisdom_wave1 and sq_wisdom_wave2 and the Wisdom
# drop sq_drop_wisdom), placed together and not waited on (the capture of this mission does not
# show them, and what places them is not in the rows; the transport leaves on a dropship path that
# is not scripted). Not written: the Strength side, the wormway, the arena and its minions, the
# cutters, the dynamic objects, the squad groups (the rows list no children) and the kill volumes.

@activity_bundle(0x651ac41f)
squad sq_wisdom_trans
squad sq_hall_wisdom
squad sq_wisdom_wave1
squad sq_wisdom_wave2
squad sq_drop_wisdom
objective obj_lowercitadel_amb1

def arm_squad(sq):
    sq.set_objective(obj_lowercitadel_amb1)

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

def begin_wisdom_side():
    sc_wisdom_side.wake()

# Stand-in (ours): placed together, not waited on.
script sc_wisdom_side():
    place_squads([sq_hall_wisdom, sq_wisdom_wave1, sq_wisdom_wave2, sq_drop_wisdom], [])
    arm_squad(sq_wisdom_trans)
    sq_wisdom_trans.set_task("0xDE76F79F")  # ours (name match)
    sq_wisdom_trans.place()
