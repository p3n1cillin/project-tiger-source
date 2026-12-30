# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\quest_sightline\quest_sightline\bundle_3fdf251c.es
#
# Kings of Decay (266, 267, 544). The way is destinypedia's (Kings of Decay): Tsugoth in the
# Rocketyard, then the King's Watch command centre and the Echo of Oryx. Which rows belong to
# which step and the order of the waves are ours, inferred from the names and the slice
# membership. The Rocketyard (slice set 160): the prefab public_boss_encounter, then the follow-up
# squads with their turret, and a Taken effect with each. Nothing waits for the follow-up squads
# but their effect.

@activity_bundle(0x3fdf251c)
bool boss_done = false
static_array<object, 2> taken_fx_objects
squad followup_turret_squad
quest_sightline_public_boss public_boss_encounter
quest_sightline_followup followup_encounter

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

def begin_boss():
    sc_boss.wake()

script sc_boss():
    for fx in taken_fx_objects:
        fx.snap_device_position(0.9)
        fx.create()
    public_boss_encounter.place_all()
    sleep_until(public_boss_encounter.dead())
    taken_fx_objects[1].set_device_position(0)  # the one at Tsugoth's place
    sc_followup.wake()
    boss_done = true

script sc_followup():
    place_squads([followup_turret_squad], [])
    followup_encounter.place_all()
    sleep_until(followup_encounter.dead())
    taken_fx_objects[0].set_device_position(0)  # the one at theirs

def boss_cleared():
    return boss_done
