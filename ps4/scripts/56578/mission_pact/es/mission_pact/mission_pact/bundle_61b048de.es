# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_pact\mission_pact\bundle_61b048de.es
#
# The refinery: the bundle 0x61b048de (slice set 152; no name found for it). Written: the
# Servitor, the eight squads one run of the live capture shows change, in that order
# (sq_fallen_strike01, sq_hive_strike01 and 02, sq_hive_pod01, sq_hive_runners01, sq_fallen_pod01,
# sq_hive_guards01, sq_fallen_guards01), and the two spawn triggers it crosses
# (pt_hive_faction_spawn, pt_servitor_spawn), declared (what each gates is not observed). Not
# written: the Fallen strike 02, pod 02 and guards 02, the Hive pod 02, the runner monitors, the
# Hive runners' volumes and the two objective rows: one run of the live capture does not show them
# change and what places them is not in the rows.

@activity_bundle(0x61b048de)
bool fight_done = false
trigger_volume tv_hive_faction_spawn
player_trigger pt_hive_faction_spawn bind(tv_hive_faction_spawn)
trigger_volume tv_servitor_spawn
player_trigger pt_servitor_spawn bind(tv_servitor_spawn)
squad sq_fallen_servitor
squad sq_fallen_strike01
squad sq_hive_strike01
squad sq_hive_strike02
squad sq_hive_pod01
squad sq_hive_runners01
squad sq_fallen_pod01
squad sq_hive_guards01
squad sq_fallen_guards01
mission_pact_squadwait cw_0
squad sq_fallen_strike02
squad sq_fallen_pod02
squad sq_fallen_guards02
squad sq_hive_pod02

def arm_squad(sq):
    pass

# The wait on a squad (ours, see mission_pact_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_fallen_servitor:
        cw_0.mark()
    pass

def squad_gone(sq):
    if sq == sq_fallen_servitor:
        return cw_0.gone(sq_fallen_servitor, "sq_fallen_servitor", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_fallen_servitor, "sq_fallen_servitor", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_pact: no squad report from the game yet in this world: waits hold")
        if cw_0.pending():
            if idle_after([sq_fallen_servitor], []) > 0:
                cw_0.give_up("sq_fallen_servitor", sq_fallen_servitor, true)
            elif (cw_0.met(sq_fallen_servitor)) and fight_quiet([sq_fallen_servitor]):
                cw_0.leave_out("sq_fallen_servitor", sq_fallen_servitor)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_fallen_servitor:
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
    if sq == sq_fallen_servitor:
        return cw_0.still_for()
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

def begin_fight():
    sc_fight.wake()

# The squads in the order one run of the live capture shows them change; the placement is ours, the order is capture. The Servitor
# stands there from the start and its death ends the fight (Project Golden Age's recording of the original).
script sc_fight():
    place_squads([sq_fallen_servitor], [])
    place_squads([sq_fallen_strike01], [])
    place_squads([sq_hive_strike01], [])
    place_squads([sq_hive_strike02], [])
    place_squads([sq_hive_pod01], [])
    place_squads([sq_hive_runners01], [])
    place_squads([sq_fallen_pod01], [])
    place_squads([sq_hive_guards01], [])
    place_squads([sq_fallen_guards01], [])
    sleep_until(squads_dead([sq_fallen_servitor], []))
    fight_done = true

def fight_cleared():
    return fight_done

def party_arrived():
    return pt_hive_faction_spawn.is_triggered() or pt_servitor_spawn.is_triggered()

# objects a recording of the original has from the moment the area loads: made when it first does
def make_area():
    sq_fallen_strike02.place()
    sq_fallen_pod02.place()
    sq_fallen_guards02.place()
    sq_hive_pod02.place()

@startup()
script sc_area():
    make_area()

# read in a def, so armed once here
@startup()
script arm_polled_triggers():
    pt_hive_faction_spawn.reset()
    pt_servitor_spawn.reset()
