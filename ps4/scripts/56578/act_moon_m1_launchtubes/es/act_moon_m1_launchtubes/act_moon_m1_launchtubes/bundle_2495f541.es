# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m1_launchtubes\act_moon_m1_launchtubes\bundle_2495f541.es
#
# The accelerator: in the bundle 0x2495f541 (no name found for it), active in slice 8 in the
# capture. Written: the interior squads (sq_interior_back, melee, front), the drop squads
# (sq_drop_initial, a, c, d), the north dome and ridge squads, the east left and right squads and
# the pike squads (sq_pike, a, b). Which objective they belong to is ours. Not written: the other
# drop squads (b, sniper, servitor) and the dropships, the patrol objectives (obj_patrol,
# obj_patrol_exit), the two placements (pf_placement_button_a, button_b: the phase holds its own),
# the wave announce sequences and action points, the audio sequences, the triggers, volumes and
# kill volumes, and what places any of them (trigger firing is never on the wire). Authored from
# the row names.

@activity_bundle(0x2495f541)
bool interior_done = false
bool defend_done = false
squad sq_interior_back
squad sq_interior_melee
squad sq_interior_front
squad sq_drop_initial
squad sq_drop_a
squad sq_drop_c
squad sq_drop_d
squad sq_north_dome
squad sq_north_ridge
squad sq_east_left
squad sq_east_right
squad sq_pike
squad sq_pike_a
squad sq_pike_b
act_moon_m1_launchtubes_squadwait cw_0
act_moon_m1_launchtubes_squadwait cw_1
act_moon_m1_launchtubes_squadwait cw_2
act_moon_m1_launchtubes_squadwait cw_3
act_moon_m1_launchtubes_squadwait cw_4
act_moon_m1_launchtubes_squadwait cw_5
act_moon_m1_launchtubes_squadwait cw_6
act_moon_m1_launchtubes_squadwait cw_7
act_moon_m1_launchtubes_squadwait cw_8
act_moon_m1_launchtubes_squadwait cw_9
act_moon_m1_launchtubes_squadwait cw_10
act_moon_m1_launchtubes_squadwait cw_11
act_moon_m1_launchtubes_squadwait cw_12
act_moon_m1_launchtubes_squadwait cw_13

def arm_squad(sq):
    pass

# The wait on a squad (ours, see act_moon_m1_launchtubes_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_interior_back:
        cw_0.mark()
    if sq == sq_interior_melee:
        cw_1.mark()
    if sq == sq_interior_front:
        cw_2.mark()
    if sq == sq_drop_initial:
        cw_3.mark()
    if sq == sq_drop_a:
        cw_4.mark()
    if sq == sq_drop_c:
        cw_5.mark()
    if sq == sq_drop_d:
        cw_6.mark()
    if sq == sq_north_dome:
        cw_7.mark()
    if sq == sq_north_ridge:
        cw_8.mark()
    if sq == sq_east_left:
        cw_9.mark()
    if sq == sq_east_right:
        cw_10.mark()
    if sq == sq_pike:
        cw_11.mark()
    if sq == sq_pike_a:
        cw_12.mark()
    if sq == sq_pike_b:
        cw_13.mark()
    pass

def squad_gone(sq):
    if sq == sq_interior_back:
        return cw_0.gone(sq_interior_back, "sq_interior_back", false, "")
    if sq == sq_interior_melee:
        return cw_1.gone(sq_interior_melee, "sq_interior_melee", false, "")
    if sq == sq_interior_front:
        return cw_2.gone(sq_interior_front, "sq_interior_front", false, "")
    if sq == sq_drop_initial:
        return cw_3.gone(sq_drop_initial, "sq_drop_initial", false, "")
    if sq == sq_drop_a:
        return cw_4.gone(sq_drop_a, "sq_drop_a", false, "")
    if sq == sq_drop_c:
        return cw_5.gone(sq_drop_c, "sq_drop_c", false, "")
    if sq == sq_drop_d:
        return cw_6.gone(sq_drop_d, "sq_drop_d", false, "")
    if sq == sq_north_dome:
        return cw_7.gone(sq_north_dome, "sq_north_dome", false, "")
    if sq == sq_north_ridge:
        return cw_8.gone(sq_north_ridge, "sq_north_ridge", false, "")
    if sq == sq_east_left:
        return cw_9.gone(sq_east_left, "sq_east_left", false, "")
    if sq == sq_east_right:
        return cw_10.gone(sq_east_right, "sq_east_right", false, "")
    if sq == sq_pike:
        return cw_11.gone(sq_pike, "sq_pike", false, "")
    if sq == sq_pike_a:
        return cw_12.gone(sq_pike_a, "sq_pike_a", false, "")
    if sq == sq_pike_b:
        return cw_13.gone(sq_pike_b, "sq_pike_b", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_interior_back, "sq_interior_back", false, "") or held
        held = cw_1.observe(sq_interior_melee, "sq_interior_melee", false, "") or held
        held = cw_2.observe(sq_interior_front, "sq_interior_front", false, "") or held
        held = cw_3.observe(sq_drop_initial, "sq_drop_initial", false, "") or held
        held = cw_4.observe(sq_drop_a, "sq_drop_a", false, "") or held
        held = cw_5.observe(sq_drop_c, "sq_drop_c", false, "") or held
        held = cw_6.observe(sq_drop_d, "sq_drop_d", false, "") or held
        held = cw_7.observe(sq_north_dome, "sq_north_dome", false, "") or held
        held = cw_8.observe(sq_north_ridge, "sq_north_ridge", false, "") or held
        held = cw_9.observe(sq_east_left, "sq_east_left", false, "") or held
        held = cw_10.observe(sq_east_right, "sq_east_right", false, "") or held
        held = cw_11.observe(sq_pike, "sq_pike", false, "") or held
        held = cw_12.observe(sq_pike_a, "sq_pike_a", false, "") or held
        held = cw_13.observe(sq_pike_b, "sq_pike_b", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_moon_m1_launchtubes: no squad report from the game yet in this world: waits hold")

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

def begin_interior():
    sc_interior.wake()

script sc_interior():
    fight([sq_interior_back, sq_interior_melee, sq_interior_front], [])
    interior_done = true

def interior_cleared():
    return interior_done

def begin_defend():
    sc_defend.wake()

script sc_defend():
    fight([sq_drop_initial, sq_drop_a, sq_drop_c, sq_drop_d], [])
    fight([sq_north_dome, sq_north_ridge, sq_east_left, sq_east_right], [])
    fight([sq_pike, sq_pike_a, sq_pike_b], [])
    defend_done = true

def defend_cleared():
    return defend_done
