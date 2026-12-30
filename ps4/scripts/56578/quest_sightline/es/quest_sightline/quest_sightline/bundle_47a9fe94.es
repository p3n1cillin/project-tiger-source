# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\quest_sightline\quest_sightline\bundle_47a9fe94.es
#
# Kings of Decay (266, 267, 544). The way is destinypedia's (Kings of Decay): Tsugoth in the
# Rocketyard, then the King's Watch command centre and the Echo of Oryx. Which rows belong to
# which step and the order of the waves are ours, inferred from the names and the slice
# membership. The way through the command centre (slice set 32): encounter_a where the party comes
# in and encounter_b on the way to the lookout, placed together (ours: a party that runs past the
# first group still meets the second). Not written: the trooper helpers.

@activity_bundle(0x47a9fe94)
bool entrance_done = false
static_array<squad, 3> encounter_a_primary_squads
static_array<squad, 2> encounter_a_secondary_squads
static_array<squad, 2> encounter_a_anchor_squads
static_array<squad, 3> encounter_a_turret_squads
squad encounter_a_spawn_owner_squad
static_array<squad, 3> encounter_b_anchor_squads
static_array<squad, 3> encounter_b_primary_squads
quest_sightline_squadwait cw_0
quest_sightline_squadwait cw_1
quest_sightline_squadwait cw_2
quest_sightline_squadwait cw_3
quest_sightline_squadwait cw_4
quest_sightline_squadwait cw_5
quest_sightline_squadwait cw_6
quest_sightline_squadwait cw_7
quest_sightline_squadwait cw_8
quest_sightline_squadwait cw_9
quest_sightline_squadwait cw_10
quest_sightline_squadwait cw_11
quest_sightline_squadwait cw_12
quest_sightline_squadwait cw_13
quest_sightline_squadwait cw_14
quest_sightline_squadwait cw_15

def arm_squad(sq):
    pass

# The wait on a squad (ours, see quest_sightline_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == encounter_a_primary_squads[0]:
        cw_0.mark()
    if sq == encounter_a_primary_squads[1]:
        cw_1.mark()
    if sq == encounter_a_primary_squads[2]:
        cw_2.mark()
    if sq == encounter_a_secondary_squads[0]:
        cw_3.mark()
    if sq == encounter_a_secondary_squads[1]:
        cw_4.mark()
    if sq == encounter_a_anchor_squads[0]:
        cw_5.mark()
    if sq == encounter_a_anchor_squads[1]:
        cw_6.mark()
    if sq == encounter_a_turret_squads[0]:
        cw_7.mark()
    if sq == encounter_a_turret_squads[1]:
        cw_8.mark()
    if sq == encounter_a_turret_squads[2]:
        cw_9.mark()
    if sq == encounter_b_anchor_squads[0]:
        cw_10.mark()
    if sq == encounter_b_anchor_squads[1]:
        cw_11.mark()
    if sq == encounter_b_anchor_squads[2]:
        cw_12.mark()
    if sq == encounter_b_primary_squads[0]:
        cw_13.mark()
    if sq == encounter_b_primary_squads[1]:
        cw_14.mark()
    if sq == encounter_b_primary_squads[2]:
        cw_15.mark()
    pass

def squad_gone(sq):
    if sq == encounter_a_spawn_owner_squad:
        return true  # no members in the content: nothing to wait for
    if sq == encounter_a_primary_squads[0]:
        return cw_0.gone(encounter_a_primary_squads[0], "encounter_a_primary_squads[0]", false, "")
    if sq == encounter_a_primary_squads[1]:
        return cw_1.gone(encounter_a_primary_squads[1], "encounter_a_primary_squads[1]", false, "")
    if sq == encounter_a_primary_squads[2]:
        return cw_2.gone(encounter_a_primary_squads[2], "encounter_a_primary_squads[2]", false, "")
    if sq == encounter_a_secondary_squads[0]:
        return cw_3.gone(encounter_a_secondary_squads[0], "encounter_a_secondary_squads[0]", false, "")
    if sq == encounter_a_secondary_squads[1]:
        return cw_4.gone(encounter_a_secondary_squads[1], "encounter_a_secondary_squads[1]", false, "")
    if sq == encounter_a_anchor_squads[0]:
        return cw_5.gone(encounter_a_anchor_squads[0], "encounter_a_anchor_squads[0]", false, "")
    if sq == encounter_a_anchor_squads[1]:
        return cw_6.gone(encounter_a_anchor_squads[1], "encounter_a_anchor_squads[1]", false, "")
    if sq == encounter_a_turret_squads[0]:
        return cw_7.gone(encounter_a_turret_squads[0], "encounter_a_turret_squads[0]", false, "")
    if sq == encounter_a_turret_squads[1]:
        return cw_8.gone(encounter_a_turret_squads[1], "encounter_a_turret_squads[1]", false, "")
    if sq == encounter_a_turret_squads[2]:
        return cw_9.gone(encounter_a_turret_squads[2], "encounter_a_turret_squads[2]", false, "")
    if sq == encounter_b_anchor_squads[0]:
        return cw_10.gone(encounter_b_anchor_squads[0], "encounter_b_anchor_squads[0]", false, "")
    if sq == encounter_b_anchor_squads[1]:
        return cw_11.gone(encounter_b_anchor_squads[1], "encounter_b_anchor_squads[1]", false, "")
    if sq == encounter_b_anchor_squads[2]:
        return cw_12.gone(encounter_b_anchor_squads[2], "encounter_b_anchor_squads[2]", false, "")
    if sq == encounter_b_primary_squads[0]:
        return cw_13.gone(encounter_b_primary_squads[0], "encounter_b_primary_squads[0]", false, "")
    if sq == encounter_b_primary_squads[1]:
        return cw_14.gone(encounter_b_primary_squads[1], "encounter_b_primary_squads[1]", false, "")
    if sq == encounter_b_primary_squads[2]:
        return cw_15.gone(encounter_b_primary_squads[2], "encounter_b_primary_squads[2]", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(encounter_a_primary_squads[0], "encounter_a_primary_squads[0]", false, "") or held
        held = cw_1.observe(encounter_a_primary_squads[1], "encounter_a_primary_squads[1]", false, "") or held
        held = cw_2.observe(encounter_a_primary_squads[2], "encounter_a_primary_squads[2]", false, "") or held
        held = cw_3.observe(encounter_a_secondary_squads[0], "encounter_a_secondary_squads[0]", false, "") or held
        held = cw_4.observe(encounter_a_secondary_squads[1], "encounter_a_secondary_squads[1]", false, "") or held
        held = cw_5.observe(encounter_a_anchor_squads[0], "encounter_a_anchor_squads[0]", false, "") or held
        held = cw_6.observe(encounter_a_anchor_squads[1], "encounter_a_anchor_squads[1]", false, "") or held
        held = cw_7.observe(encounter_a_turret_squads[0], "encounter_a_turret_squads[0]", false, "") or held
        held = cw_8.observe(encounter_a_turret_squads[1], "encounter_a_turret_squads[1]", false, "") or held
        held = cw_9.observe(encounter_a_turret_squads[2], "encounter_a_turret_squads[2]", false, "") or held
        held = cw_10.observe(encounter_b_anchor_squads[0], "encounter_b_anchor_squads[0]", false, "") or held
        held = cw_11.observe(encounter_b_anchor_squads[1], "encounter_b_anchor_squads[1]", false, "") or held
        held = cw_12.observe(encounter_b_anchor_squads[2], "encounter_b_anchor_squads[2]", false, "") or held
        held = cw_13.observe(encounter_b_primary_squads[0], "encounter_b_primary_squads[0]", false, "") or held
        held = cw_14.observe(encounter_b_primary_squads[1], "encounter_b_primary_squads[1]", false, "") or held
        held = cw_15.observe(encounter_b_primary_squads[2], "encounter_b_primary_squads[2]", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("quest_sightline: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending():
            if idle_after([encounter_a_primary_squads[0], encounter_a_primary_squads[1], encounter_a_primary_squads[2], encounter_a_secondary_squads[0], encounter_a_secondary_squads[1], encounter_a_anchor_squads[0], encounter_a_anchor_squads[1], encounter_a_turret_squads[0], encounter_a_turret_squads[1], encounter_a_turret_squads[2], encounter_b_anchor_squads[0], encounter_b_anchor_squads[1], encounter_b_anchor_squads[2], encounter_b_primary_squads[0], encounter_b_primary_squads[1], encounter_b_primary_squads[2]], []) > 0:
                cw_0.give_up("encounter_a_primary_squads[0]", encounter_a_primary_squads[0], true)
                cw_1.give_up("encounter_a_primary_squads[1]", encounter_a_primary_squads[1], true)
                cw_2.give_up("encounter_a_primary_squads[2]", encounter_a_primary_squads[2], true)
                cw_3.give_up("encounter_a_secondary_squads[0]", encounter_a_secondary_squads[0], true)
                cw_4.give_up("encounter_a_secondary_squads[1]", encounter_a_secondary_squads[1], true)
                cw_5.give_up("encounter_a_anchor_squads[0]", encounter_a_anchor_squads[0], true)
                cw_6.give_up("encounter_a_anchor_squads[1]", encounter_a_anchor_squads[1], true)
                cw_7.give_up("encounter_a_turret_squads[0]", encounter_a_turret_squads[0], true)
                cw_8.give_up("encounter_a_turret_squads[1]", encounter_a_turret_squads[1], true)
                cw_9.give_up("encounter_a_turret_squads[2]", encounter_a_turret_squads[2], true)
                cw_10.give_up("encounter_b_anchor_squads[0]", encounter_b_anchor_squads[0], true)
                cw_11.give_up("encounter_b_anchor_squads[1]", encounter_b_anchor_squads[1], true)
                cw_12.give_up("encounter_b_anchor_squads[2]", encounter_b_anchor_squads[2], true)
                cw_13.give_up("encounter_b_primary_squads[0]", encounter_b_primary_squads[0], false)
                cw_14.give_up("encounter_b_primary_squads[1]", encounter_b_primary_squads[1], false)
                cw_15.give_up("encounter_b_primary_squads[2]", encounter_b_primary_squads[2], false)
            elif (cw_0.met(encounter_a_primary_squads[0]) or cw_1.met(encounter_a_primary_squads[1]) or cw_2.met(encounter_a_primary_squads[2]) or cw_3.met(encounter_a_secondary_squads[0]) or cw_4.met(encounter_a_secondary_squads[1]) or cw_5.met(encounter_a_anchor_squads[0]) or cw_6.met(encounter_a_anchor_squads[1]) or cw_7.met(encounter_a_turret_squads[0]) or cw_8.met(encounter_a_turret_squads[1]) or cw_9.met(encounter_a_turret_squads[2]) or cw_10.met(encounter_b_anchor_squads[0]) or cw_11.met(encounter_b_anchor_squads[1]) or cw_12.met(encounter_b_anchor_squads[2]) or cw_13.met(encounter_b_primary_squads[0]) or cw_14.met(encounter_b_primary_squads[1]) or cw_15.met(encounter_b_primary_squads[2])) and fight_quiet([encounter_a_primary_squads[0], encounter_a_primary_squads[1], encounter_a_primary_squads[2], encounter_a_secondary_squads[0], encounter_a_secondary_squads[1], encounter_a_anchor_squads[0], encounter_a_anchor_squads[1], encounter_a_turret_squads[0], encounter_a_turret_squads[1], encounter_a_turret_squads[2], encounter_b_anchor_squads[0], encounter_b_anchor_squads[1], encounter_b_anchor_squads[2], encounter_b_primary_squads[0], encounter_b_primary_squads[1], encounter_b_primary_squads[2]]):
                cw_0.leave_out("encounter_a_primary_squads[0]", encounter_a_primary_squads[0])
                cw_1.leave_out("encounter_a_primary_squads[1]", encounter_a_primary_squads[1])
                cw_2.leave_out("encounter_a_primary_squads[2]", encounter_a_primary_squads[2])
                cw_3.leave_out("encounter_a_secondary_squads[0]", encounter_a_secondary_squads[0])
                cw_4.leave_out("encounter_a_secondary_squads[1]", encounter_a_secondary_squads[1])
                cw_5.leave_out("encounter_a_anchor_squads[0]", encounter_a_anchor_squads[0])
                cw_6.leave_out("encounter_a_anchor_squads[1]", encounter_a_anchor_squads[1])
                cw_7.leave_out("encounter_a_turret_squads[0]", encounter_a_turret_squads[0])
                cw_8.leave_out("encounter_a_turret_squads[1]", encounter_a_turret_squads[1])
                cw_9.leave_out("encounter_a_turret_squads[2]", encounter_a_turret_squads[2])
                cw_10.leave_out("encounter_b_anchor_squads[0]", encounter_b_anchor_squads[0])
                cw_11.leave_out("encounter_b_anchor_squads[1]", encounter_b_anchor_squads[1])
                cw_12.leave_out("encounter_b_anchor_squads[2]", encounter_b_anchor_squads[2])
                cw_13.leave_out("encounter_b_primary_squads[0]", encounter_b_primary_squads[0])
                cw_14.leave_out("encounter_b_primary_squads[1]", encounter_b_primary_squads[1])
                cw_15.leave_out("encounter_b_primary_squads[2]", encounter_b_primary_squads[2])

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == encounter_a_primary_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == encounter_a_primary_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == encounter_a_primary_squads[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == encounter_a_secondary_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == encounter_a_secondary_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == encounter_a_anchor_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == encounter_a_anchor_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == encounter_a_turret_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == encounter_a_turret_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == encounter_a_turret_squads[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == encounter_b_anchor_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == encounter_b_anchor_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == encounter_b_anchor_squads[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    return false

def lone_up(squads, groups):
    for sq in squads:
        if lone(sq):
            return true
    for group in groups:
        for sq in group:
            if lone(sq):
                return true
    return false

# Ours: a fight that had a clock before, or the last fight of the world (never its boss), also goes on once nothing in it has changed for
# 180 s (no loss, no new body, no new squad; 240 s with one body left) while the party was in the area with nobody down
def squad_still(sq):
    if sq == encounter_a_primary_squads[0]:
        return cw_0.still_for()
    if sq == encounter_a_primary_squads[1]:
        return cw_1.still_for()
    if sq == encounter_a_primary_squads[2]:
        return cw_2.still_for()
    if sq == encounter_a_secondary_squads[0]:
        return cw_3.still_for()
    if sq == encounter_a_secondary_squads[1]:
        return cw_4.still_for()
    if sq == encounter_a_anchor_squads[0]:
        return cw_5.still_for()
    if sq == encounter_a_anchor_squads[1]:
        return cw_6.still_for()
    if sq == encounter_a_turret_squads[0]:
        return cw_7.still_for()
    if sq == encounter_a_turret_squads[1]:
        return cw_8.still_for()
    if sq == encounter_a_turret_squads[2]:
        return cw_9.still_for()
    if sq == encounter_b_anchor_squads[0]:
        return cw_10.still_for()
    if sq == encounter_b_anchor_squads[1]:
        return cw_11.still_for()
    if sq == encounter_b_anchor_squads[2]:
        return cw_12.still_for()
    if sq == encounter_b_primary_squads[0]:
        return cw_13.still_for()
    if sq == encounter_b_primary_squads[1]:
        return cw_14.still_for()
    if sq == encounter_b_primary_squads[2]:
        return cw_15.still_for()
    return -1

# the seconds without a change after which this fight counts as idle, once it has had them; 0 before
def idle_after(squads, groups):
    least = -1
    left = 0
    for sq in squads:
        v = squad_still(sq)
        if v >= 0 and (least < 0 or v < least):
            least = v
        if v >= 0 and v < 180:
            return 0
        if v >= 0 and sq.was_reported_alive():
            left = left + sq.alive_count()
    for group in groups:
        for sq in group:
            v = squad_still(sq)
            if v >= 0 and (least < 0 or v < least):
                least = v
            if v >= 0 and v < 180:
                return 0
            if v >= 0 and sq.was_reported_alive():
                left = left + sq.alive_count()
    if left != 1 and least >= 180:
        return 180
    if least >= 240:
        return 240
    return 0

# the same with the shorter time a squad the client never reported gets
def fight_quiet(squads):
    for sq in squads:
        v = squad_still(sq)
        if v >= 0 and v < 60:
            return false
    return true

def place_group(squads):
    for sq in squads:
        arm_squad(sq)
        carry_mark(sq)
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
            arm_squad(sq)
            carry_mark(sq)
            sq.place()

def place_squads(squads, groups):
    place_group(squads)
    place_arrays(groups)

def group_dead(squads):
    ok = true
    for sq in squads:
        if not squad_gone(sq):
            ok = false
    return ok

def arrays_dead(groups):
    ok = true
    for group in groups:
        for sq in group:
            if not squad_gone(sq):
                ok = false
    return ok

def squads_dead(squads, groups):
    a = group_dead(squads)
    b = arrays_dead(groups)
    return a and b

# Place a group (single squads and arrays of squads) and wait for it to be dead.
def fight(squads, groups):
    place_squads(squads, groups)
    sleep_until(squads_dead(squads, groups))

# A boss killed before it is seen standing must not hang the phase: wait
# briefly for it to stand, then for it to fall.
def wait_fall(boss):
    sleep_until_timeout(boss.is_alive(), 30)  # open value: ours
    sleep_until(not boss.is_alive())

def begin_entrance():
    sc_entrance.wake()

script sc_entrance():
    place_squads([encounter_a_spawn_owner_squad], [encounter_a_primary_squads, encounter_a_secondary_squads, encounter_a_anchor_squads, encounter_a_turret_squads, encounter_b_anchor_squads, encounter_b_primary_squads])
    sleep_until(squads_dead([encounter_a_spawn_owner_squad], [encounter_a_primary_squads, encounter_a_secondary_squads, encounter_a_anchor_squads, encounter_a_turret_squads, encounter_b_anchor_squads, encounter_b_primary_squads]))
    entrance_done = true

def entrance_cleared():
    return entrance_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return encounter_a_primary_squads[0].area_entered()
