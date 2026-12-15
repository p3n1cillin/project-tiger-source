# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_traitor\mission_traitor\bundle_8a595800.es
#
# The tower: the bundle 0x8a595800 (slice set 192; no name found for it). Written: the squads one
# run of the live capture shows change, in that order: the top front, top side, top anchor and
# back platform squads with the bridge, neck and bend cloud squads; the boss with the end cloud
# squad; the two servitors with the two boss skiffs; the two boss adds; the top Shanks; the mid
# Shanks with the mid cloud squad; the captain's reinforcement, the captain and his Vandals; the
# bottom Shanks; and the four triggers with volumes it crosses (pt_skiff01 to pt_skiff03 and
# pt_spawn03), declared. Not written: the other skiffs, the second-tier add squads, the warp gate
# prefabs, the escort prefab, the monitors, the boss capture performance, the captain's announce
# sequence and action point, the kill volumes, the skiff entry and exit points, the dynamic and
# explosive objects and the squad groups: one run of the live capture does not show them change
# and what places them is not in the rows.

@activity_bundle(0x8a595800)
bool chasm_done = false
bool find_done = false
bool kill_done = false
trigger_volume tv_skiff01
player_trigger pt_skiff01 bind(tv_skiff01)
trigger_volume tv_skiff02
player_trigger pt_skiff02 bind(tv_skiff02)
trigger_volume tv_skiff03
player_trigger pt_skiff03 bind(tv_skiff03)
trigger_volume tv_spawn03
player_trigger pt_spawn03 bind(tv_spawn03)
squad sq_top_front01
squad cloud_bridge_squad
squad sq_top_side01
squad cloud_neck_squad
squad sq_top_anchor
squad sq_back_platform
squad cloud_bend_squad
squad sq_boss
squad cloud_end_squad
squad sq_servitor01
squad sq_servitor02
squad sq_boss_skiff01
squad sq_boss_skiff02
squad sq_boss_adds01
squad sq_boss_adds02
squad sq_shanks_top
squad sq_shanks_mid
squad cloud_mid_squad
squad sq_cap_reinf01
squad sq_captain
squad sq_cap_vandals
squad sq_shanks_btm
objective obj_tower_m09
mission_traitor_squadwait cw_0
mission_traitor_squadwait cw_1
mission_traitor_squadwait cw_2
mission_traitor_squadwait cw_3
mission_traitor_squadwait cw_4
mission_traitor_squadwait cw_5
mission_traitor_squadwait cw_6
mission_traitor_squadwait cw_7
mission_traitor_squadwait cw_8
mission_traitor_squadwait cw_9
mission_traitor_squadwait cw_10
mission_traitor_squadwait cw_11
mission_traitor_squadwait cw_12
mission_traitor_squadwait cw_13

def arm_squad(sq):
    sq.set_objective(obj_tower_m09)

# The wait on a squad (ours, see mission_traitor_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_servitor01:
        cw_0.mark()
    if sq == sq_servitor02:
        cw_1.mark()
    if sq == sq_boss_skiff01:
        cw_2.mark()
    if sq == sq_boss_skiff02:
        cw_3.mark()
    if sq == sq_boss_adds01:
        cw_4.mark()
    if sq == sq_boss_adds02:
        cw_5.mark()
    if sq == sq_shanks_top:
        cw_6.mark()
    if sq == sq_shanks_mid:
        cw_7.mark()
    if sq == cloud_mid_squad:
        cw_8.mark()
    if sq == sq_cap_reinf01:
        cw_9.mark()
    if sq == sq_captain:
        cw_10.mark()
    if sq == sq_cap_vandals:
        cw_11.mark()
    if sq == sq_shanks_btm:
        cw_12.mark()
    if sq == sq_boss:
        cw_13.mark()
    pass

def squad_gone(sq):
    if sq == sq_servitor01:
        return cw_0.gone(sq_servitor01, "sq_servitor01", false, "")
    if sq == sq_servitor02:
        return cw_1.gone(sq_servitor02, "sq_servitor02", false, "")
    if sq == sq_boss_skiff01:
        return cw_2.skip("sq_boss_skiff01")
    if sq == sq_boss_skiff02:
        return cw_3.skip("sq_boss_skiff02")
    if sq == sq_boss_adds01:
        return cw_4.gone(sq_boss_adds01, "sq_boss_adds01", false, "")
    if sq == sq_boss_adds02:
        return cw_5.gone(sq_boss_adds02, "sq_boss_adds02", false, "")
    if sq == sq_shanks_top:
        return cw_6.gone(sq_shanks_top, "sq_shanks_top", false, "")
    if sq == sq_shanks_mid:
        return cw_7.gone(sq_shanks_mid, "sq_shanks_mid", false, "")
    if sq == cloud_mid_squad:
        return cw_8.skip("cloud_mid_squad")
    if sq == sq_cap_reinf01:
        return cw_9.gone(sq_cap_reinf01, "sq_cap_reinf01", false, "")
    if sq == sq_captain:
        return cw_10.gone(sq_captain, "sq_captain", false, "")
    if sq == sq_cap_vandals:
        return cw_11.gone(sq_cap_vandals, "sq_cap_vandals", false, "")
    if sq == sq_shanks_btm:
        return cw_12.gone(sq_shanks_btm, "sq_shanks_btm", true, "in the last fight of this world, before its end")
    if sq == sq_boss:
        return cw_13.gone(sq_boss, "sq_boss", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_servitor01, "sq_servitor01", false, "") or held
        held = cw_1.observe(sq_servitor02, "sq_servitor02", false, "") or held
        held = cw_4.observe(sq_boss_adds01, "sq_boss_adds01", false, "") or held
        held = cw_5.observe(sq_boss_adds02, "sq_boss_adds02", false, "") or held
        held = cw_6.observe(sq_shanks_top, "sq_shanks_top", false, "") or held
        held = cw_7.observe(sq_shanks_mid, "sq_shanks_mid", false, "") or held
        held = cw_9.observe(sq_cap_reinf01, "sq_cap_reinf01", false, "") or held
        held = cw_10.observe(sq_captain, "sq_captain", false, "") or held
        held = cw_11.observe(sq_cap_vandals, "sq_cap_vandals", false, "") or held
        held = cw_12.observe(sq_shanks_btm, "sq_shanks_btm", true, "in the last fight of this world, before its end") or held
        held = cw_13.observe(sq_boss, "sq_boss", true, "in the last fight of this world, before its end") or held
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

def begin_chasm():
    sc_chasm.wake()

script sc_chasm():
    place_squads([sq_top_front01, cloud_bridge_squad], [])
    place_squads([sq_top_side01, cloud_neck_squad], [])
    place_squads([sq_top_anchor], [])
    place_squads([sq_back_platform, cloud_bend_squad], [])
    chasm_done = true

def chasm_cleared():
    return chasm_done

def begin_find():
    sc_find.wake()

script sc_find():
    place_squads([sq_boss, cloud_end_squad], [])
    find_done = true

def find_cleared():
    return find_done

def begin_kill():
    sc_kill.wake()

script sc_kill():
    place_squads([sq_servitor01, sq_servitor02, sq_boss_skiff01, sq_boss_skiff02], [])
    sleep_until(squads_dead([sq_servitor01, sq_servitor02, sq_boss_skiff01, sq_boss_skiff02], []))
    place_squads([sq_boss_adds01, sq_boss_adds02], [])
    sleep_until(squads_dead([sq_boss_adds01, sq_boss_adds02], []))
    place_squads([sq_shanks_top], [])
    sleep_until(squads_dead([sq_shanks_top], []))
    place_squads([sq_shanks_mid, cloud_mid_squad], [])
    sleep_until(squads_dead([sq_shanks_mid, cloud_mid_squad], []))
    place_squads([sq_cap_reinf01], [])
    sleep_until(squads_dead([sq_cap_reinf01], []))
    place_squads([sq_captain, sq_cap_vandals], [])
    sleep_until(squads_dead([sq_captain, sq_cap_vandals], []))
    place_squads([sq_shanks_btm], [])
    sleep_until(squads_dead([sq_shanks_btm], []))
    sleep_until(squads_dead([sq_boss], []))
    kill_done = true

def kill_cleared():
    return kill_done
