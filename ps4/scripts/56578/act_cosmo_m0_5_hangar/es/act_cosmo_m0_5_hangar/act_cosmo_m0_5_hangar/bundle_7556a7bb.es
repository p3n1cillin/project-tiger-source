# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_cosmo_m0_5_hangar\act_cosmo_m0_5_hangar\bundle_7556a7bb.es
#
# The two hangar ambient squads that change in the live capture. They use the bundle's own AI
# objective. The remaining ambient squads and fallback trigger are outside this encounter.

@activity_bundle(0x7556a7bb)
bool sq_amb_fallen_north_2_cleared = false
bool sq_amb_fallen_south_1_cleared = false
objective obj_hangar_amb_fallen
squad sq_amb_fallen_north_2
squad sq_amb_fallen_south_1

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

def place_ambient():
    sq_amb_fallen_north_2_cleared = false
    sq_amb_fallen_north_2.set_objective(obj_hangar_amb_fallen)
    sq_amb_fallen_north_2.place()
    watch_sq_amb_fallen_north_2.wake()
    sq_amb_fallen_south_1_cleared = false
    sq_amb_fallen_south_1.set_objective(obj_hangar_amb_fallen)
    sq_amb_fallen_south_1.place()
    watch_sq_amb_fallen_south_1.wake()

def ambient_cleared():
    return sq_amb_fallen_north_2_cleared and sq_amb_fallen_south_1_cleared

# Stand-ins (ours; which actor/what completes this is not in our data). A squad is gone when credited kills took alive_count() to 0, or when the
# client's own raw count reads 0, and either has held for 3 s (a squad that spawns in stages dips to 0 on the way). The wait starts once alive_count() and the raw
# count reads above 0, so a 0 the client reported before the squad spawned is not a kill. No wait has a cap: a squad the client reports is
# waited on for as long as it stands, and a squad it never reports holds the mission (a script line names it every 60 s).
def squad_fell(sq):
    return sq.alive_count() == 0 or sq.count_at_firing_area() == 0

def sleep_until_gone(sq, name):
    sleep_until(sq.alive_count() > 0 and sq.count_at_firing_area() > 0)
    print("restoration: " + name + " is placed, waiting for it to fall (no cap)")
    fell = false
    while not fell:
        sleep_until(squad_fell(sq))
        sleep_until_timeout(not squad_fell(sq), 3)
        if squad_fell(sq):
            fell = true
    return 0

script watch_sq_amb_fallen_north_2():
    log_sq_amb_fallen_north_2.wake()
    rc = sleep_until_gone(sq_amb_fallen_north_2, "sq_amb_fallen_north_2")
    sq_amb_fallen_north_2_cleared = true

script log_sq_amb_fallen_north_2():
    while not sq_amb_fallen_north_2_cleared:
        sleep(60)
        if not sq_amb_fallen_north_2_cleared:
            print("restoration: sq_amb_fallen_north_2 has not fallen yet (no credited kills and no raw client count of 0 for it)")

script watch_sq_amb_fallen_south_1():
    log_sq_amb_fallen_south_1.wake()
    rc = sleep_until_gone(sq_amb_fallen_south_1, "sq_amb_fallen_south_1")
    sq_amb_fallen_south_1_cleared = true

script log_sq_amb_fallen_south_1():
    while not sq_amb_fallen_south_1_cleared:
        sleep(60)
        if not sq_amb_fallen_south_1_cleared:
            print("restoration: sq_amb_fallen_south_1 has not fallen yet (no credited kills and no raw client count of 0 for it)")
