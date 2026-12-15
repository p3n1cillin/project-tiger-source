# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_traitor\mission_traitor\bundle_253d3c66.es
#
# The lower tower: the bundle 0x253d3c66 (slice set 96; no name found for it). Written: the squads
# one run of the live capture shows change, in that order: the Vex bottom squad 2; the Fallen
# sniper, the two Fallen reinforcement squads, the Vex bottom squad 3 and the cloud squad; the
# major Vandal blade squad. Also written: the elevator's controls (pf_tower_elevator, an object
# with its filter and an import identifier, the same as the elevator objective's listener), armed
# while the elevator objective runs and cleared when it ends. Not written: the other Vex and
# Fallen bottom squads, the major captain and the entrance squad, the gravity lift shield, the
# bridge lock cage, the dynamic and explosive objects, the three triggers, the blade-vandal
# monitor and the volumes and the firing areas: one run of the live capture does not show them
# change and what places them is not in the rows.

@activity_bundle(0x253d3c66)
bool vanguard_done = false
bool elevator_done = false
bool ascend_done = false
squad sq_vex_btm02
squad sq_fallen_sniper
squad sq_fallen_reinf_left
squad sq_fallen_reinf_right
squad sq_vex_btm03
squad sq_cloud
squad sq_major_vandal_blade
objective obj_lower_tower_m09
mission_traitor_interact pf_tower_elevator
mission_traitor_squadwait cw_0
mission_traitor_squadwait cw_1
mission_traitor_squadwait cw_2
mission_traitor_squadwait cw_3
mission_traitor_squadwait cw_4
mission_traitor_squadwait cw_5

def arm_squad(sq):
    sq.set_objective(obj_lower_tower_m09)

# The wait on a squad (ours, see mission_traitor_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_vex_btm02:
        cw_0.mark()
    if sq == sq_fallen_sniper:
        cw_1.mark()
    if sq == sq_fallen_reinf_left:
        cw_2.mark()
    if sq == sq_fallen_reinf_right:
        cw_3.mark()
    if sq == sq_vex_btm03:
        cw_4.mark()
    if sq == sq_cloud:
        cw_5.mark()
    pass

def squad_gone(sq):
    if sq == sq_vex_btm02:
        return cw_0.gone(sq_vex_btm02, "sq_vex_btm02", false, "")
    if sq == sq_fallen_sniper:
        return cw_1.gone(sq_fallen_sniper, "sq_fallen_sniper", false, "")
    if sq == sq_fallen_reinf_left:
        return cw_2.gone(sq_fallen_reinf_left, "sq_fallen_reinf_left", false, "")
    if sq == sq_fallen_reinf_right:
        return cw_3.gone(sq_fallen_reinf_right, "sq_fallen_reinf_right", false, "")
    if sq == sq_vex_btm03:
        return cw_4.gone(sq_vex_btm03, "sq_vex_btm03", false, "")
    if sq == sq_cloud:
        return cw_5.skip("sq_cloud")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_vex_btm02, "sq_vex_btm02", false, "") or held
        held = cw_1.observe(sq_fallen_sniper, "sq_fallen_sniper", false, "") or held
        held = cw_2.observe(sq_fallen_reinf_left, "sq_fallen_reinf_left", false, "") or held
        held = cw_3.observe(sq_fallen_reinf_right, "sq_fallen_reinf_right", false, "") or held
        held = cw_4.observe(sq_vex_btm03, "sq_vex_btm03", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_traitor: no squad report from the game yet in this world: waits hold")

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

# The elevator's controls (ours: what using them does is not written): armed while the elevator objective runs, cleared when it ends.
def arm_elevator():
    pf_tower_elevator.arm()

def disarm_elevator():
    pf_tower_elevator.disarm()

def begin_vanguard():
    sc_vanguard.wake()

script sc_vanguard():
    place_squads([sq_vex_btm02], [])
    place_squads([sq_fallen_sniper, sq_fallen_reinf_left, sq_fallen_reinf_right], [])
    sleep_until(squads_dead([sq_vex_btm02, sq_fallen_sniper, sq_fallen_reinf_left, sq_fallen_reinf_right], []))
    vanguard_done = true

def vanguard_cleared():
    return vanguard_done

def begin_elevator():
    sc_elevator.wake()

script sc_elevator():
    place_squads([sq_vex_btm03, sq_cloud], [])
    sleep_until(squads_dead([sq_vex_btm03, sq_cloud], []))
    elevator_done = true

def elevator_cleared():
    return elevator_done

def begin_ascend():
    sc_ascend.wake()

script sc_ascend():
    place_squads([sq_major_vandal_blade], [])
    ascend_done = true

def ascend_cleared():
    return ascend_done
