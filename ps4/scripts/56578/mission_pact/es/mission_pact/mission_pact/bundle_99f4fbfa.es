# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_pact\mission_pact\bundle_99f4fbfa.es
#
# The hive shore: the bundle 0x99f4fbfa (slice set 120; no name found for it). Written: the squads
# one run of the live capture shows change, in that order: the Hive entrance thrall, then the
# Fallen servitor, the Fallen cave squads 02 and 03 and the Hive cave squads (left, right), then
# the Fallen cave squads 04a and 04b; and the five spawn triggers it crosses
# (pt_hive_road_mid01_spawn, pt_entrance_activate, pt_cave_spawn, pt_fallen_cave_04_spawn,
# pt_cave_spawn_fallback), declared (what each gates is not observed). Not written: the Fallen
# pike guards, dropship and entrance squads, the Hive road, entrance front and back squads, the
# shrieker and cave 01 squads, the despawn monitors, the control point sets, the kill volumes and
# the two objective rows: one run of the live capture does not show them change and what places
# them is not in the rows.

@activity_bundle(0x99f4fbfa)
bool cave_done = false
bool cave04_done = false
trigger_volume tv_hive_road_mid01_spawn
player_trigger pt_hive_road_mid01_spawn bind(tv_hive_road_mid01_spawn)
trigger_volume tv_entrance_activate
player_trigger pt_entrance_activate bind(tv_entrance_activate)
trigger_volume tv_cave_spawn
player_trigger pt_cave_spawn bind(tv_cave_spawn)
trigger_volume tv_cave_spawn_fallback
player_trigger pt_cave_spawn_fallback bind(tv_cave_spawn_fallback)
trigger_volume tv_fallen_cave_04_spawn
player_trigger pt_fallen_cave_04_spawn bind(tv_fallen_cave_04_spawn)
squad sq_hive_entrance_thrall01
squad sq_fallen_servitor
squad sq_fallen_cave02
squad sq_fallen_cave03
squad sq_hive_cave_left01
squad sq_hive_cave_right01
squad sq_fallen_cave04a
squad sq_fallen_cave04b
mission_pact_squadwait cw_0
mission_pact_squadwait cw_1
mission_pact_squadwait cw_2
mission_pact_squadwait cw_3
mission_pact_squadwait cw_4
mission_pact_squadwait cw_5
mission_pact_squadwait cw_6

def arm_squad(sq):
    pass

# The wait on a squad (ours, see mission_pact_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_fallen_servitor:
        cw_0.mark()
    if sq == sq_fallen_cave02:
        cw_1.mark()
    if sq == sq_fallen_cave03:
        cw_2.mark()
    if sq == sq_hive_cave_left01:
        cw_3.mark()
    if sq == sq_hive_cave_right01:
        cw_4.mark()
    if sq == sq_fallen_cave04a:
        cw_5.mark()
    if sq == sq_fallen_cave04b:
        cw_6.mark()
    pass

def squad_gone(sq):
    if sq == sq_fallen_servitor:
        return cw_0.gone(sq, "sq_fallen_servitor", false)
    if sq == sq_fallen_cave02:
        return cw_1.gone(sq, "sq_fallen_cave02", false)
    if sq == sq_fallen_cave03:
        return cw_2.gone(sq, "sq_fallen_cave03", false)
    if sq == sq_hive_cave_left01:
        return cw_3.gone(sq, "sq_hive_cave_left01", false)
    if sq == sq_hive_cave_right01:
        return cw_4.gone(sq, "sq_hive_cave_right01", false)
    if sq == sq_fallen_cave04a:
        return cw_5.gone(sq, "sq_fallen_cave04a", false)
    if sq == sq_fallen_cave04b:
        return cw_6.gone(sq, "sq_fallen_cave04b", false)
    return sq.alive_count() == 0

@startup()
script carry_clock():
    while true:
        sleep(1)
        cw_0.observe(sq_fallen_servitor, "sq_fallen_servitor", false)
        cw_1.observe(sq_fallen_cave02, "sq_fallen_cave02", false)
        cw_2.observe(sq_fallen_cave03, "sq_fallen_cave03", false)
        cw_3.observe(sq_hive_cave_left01, "sq_hive_cave_left01", false)
        cw_4.observe(sq_hive_cave_right01, "sq_hive_cave_right01", false)
        cw_5.observe(sq_fallen_cave04a, "sq_fallen_cave04a", false)
        cw_6.observe(sq_fallen_cave04b, "sq_fallen_cave04b", false)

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

# place() on this one squad fails in the offline host (it reads "Attempt to call a table value" for the squad's own place); respawn() puts the same bodies down. Open: why (README).
def place_entrance():
    sq_hive_entrance_thrall01.respawn()

def begin_cave():
    sc_cave.wake()
    sc_cave04.wake()

# The squads in the order one run of the live capture shows them change; the placement is ours, the order is capture.
script sc_cave():
    place_squads([sq_fallen_servitor], [])
    place_squads([sq_fallen_cave02], [])
    place_squads([sq_fallen_cave03], [])
    place_squads([sq_hive_cave_left01], [])
    place_squads([sq_hive_cave_right01], [])
    sleep_until(squads_dead([sq_fallen_servitor, sq_fallen_cave02, sq_fallen_cave03, sq_hive_cave_left01, sq_hive_cave_right01], []))
    sleep_until(cave04_done)
    cave_done = true

# The last two Fallen cave squads (04a, 04b) are placed when the bundle's pt_fallen_cave_04_spawn trigger has fired (ours, inferred: the trigger
# and the squad group sqg_fallen_cave04 are named for them and the capture shows them change after the other cave squads; what places them in
# the original is not in the rows). Until it fires they are not placed, so nothing waits on them. A thread of its own, so a party that crosses
# the trigger while the first squads are still alive has them placed at once.
script sc_cave04():
    sleep_until(pt_fallen_cave_04_spawn.is_triggered())
    place_squads([sq_fallen_cave04a], [])
    place_squads([sq_fallen_cave04b], [])
    sleep_until(squads_dead([sq_fallen_cave04a, sq_fallen_cave04b], []))
    cave04_done = true

def cave_cleared():
    return cave_done
