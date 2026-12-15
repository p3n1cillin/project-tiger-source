# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_mars_m05_warbase\act_mars_m05_warbase\enc_warbase_m05.es
#
# The warbase: the bundle enc_warbase_m05 (slice set 224). Written: the squads one run of the live
# capture shows activate, in that order (the bridge, the last line and the dropship; the last
# line's top squad and the second bridge squads; the two pre-boss squads; the boss intro, the
# boss, its reinforcement, the second dropship, the first boss wave, the first dropship and the
# second boss wave) and the triggers (pt_hardpoint, pt_bridge_spawn, pt_bridge_spawn_close,
# pt_preboss, pt_boss, pt_bridge_approach, pt_legionary_sq2, pt_phalanx_trench, each behind a
# volume; the others are declared and not waited on; pt_bubble has no volume of its own name in
# this bundle and is not written). Which trigger starts which group is read from the names (ours).
# Not written: the invulnerability hop-on (ho_ultra_invuln), the squads that never changed in that
# run, the key prefab's objects, the boss arena volume, the squad groups, the control points and
# the sequences.

@activity_bundle("enc_warbase_m05")
bool bridge_done = false
bool boss_done = false
trigger_volume tv_hardpoint
player_trigger pt_hardpoint bind(tv_hardpoint)
trigger_volume tv_bridge_spawn
player_trigger pt_bridge_spawn bind(tv_bridge_spawn)
trigger_volume tv_bridge_spawn_close
player_trigger pt_bridge_spawn_close bind(tv_bridge_spawn_close)
trigger_volume tv_preboss
player_trigger pt_preboss bind(tv_preboss)
trigger_volume tv_boss
player_trigger pt_boss bind(tv_boss)
trigger_volume tv_bridge_approach
player_trigger pt_bridge_approach bind(tv_bridge_approach)
trigger_volume tv_legionary_sq2
player_trigger pt_legionary_sq2 bind(tv_legionary_sq2)
trigger_volume tv_phalanx_trench
player_trigger pt_phalanx_trench bind(tv_phalanx_trench)
squad sq_bridge_a_a
squad sq_bridge_b_a
squad sq_lastline
squad sq_dropship
squad sq_lastline_top_a
squad sq_bridge_a_b
squad sq_bridge_b_b
squad sq_bridge_b_c
squad sq_preboss1
squad sq_preboss2
squad sq_boss_intro
squad sq_boss
squad sq_boss_reinforce
squad sq_dropship_c2
squad sq_boss_wave_a
squad sq_dropship_c1
squad sq_boss_wave_b
act_mars_m05_warbase_squadwait cw_0
act_mars_m05_warbase_squadwait cw_1
act_mars_m05_warbase_squadwait cw_2
act_mars_m05_warbase_squadwait cw_3
act_mars_m05_warbase_squadwait cw_4
act_mars_m05_warbase_squadwait cw_5
act_mars_m05_warbase_squadwait cw_6
act_mars_m05_warbase_squadwait cw_7
act_mars_m05_warbase_squadwait cw_8

# The wait on a squad (ours, see act_mars_m05_warbase_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_bridge_a_a:
        cw_0.mark()
    if sq == sq_bridge_b_a:
        cw_1.mark()
    if sq == sq_lastline:
        cw_2.mark()
    if sq == sq_dropship:
        cw_3.mark()
    if sq == sq_lastline_top_a:
        cw_4.mark()
    if sq == sq_bridge_a_b:
        cw_5.mark()
    if sq == sq_bridge_b_b:
        cw_6.mark()
    if sq == sq_bridge_b_c:
        cw_7.mark()
    if sq == sq_boss:
        cw_8.mark()
    pass

def squad_gone(sq):
    if sq == sq_bridge_a_a:
        return cw_0.gone(sq_bridge_a_a, "sq_bridge_a_a", false, "")
    if sq == sq_bridge_b_a:
        return cw_1.gone(sq_bridge_b_a, "sq_bridge_b_a", false, "")
    if sq == sq_lastline:
        return cw_2.gone(sq_lastline, "sq_lastline", false, "")
    if sq == sq_dropship:
        return cw_3.skip("sq_dropship")
    if sq == sq_lastline_top_a:
        return cw_4.gone(sq_lastline_top_a, "sq_lastline_top_a", false, "")
    if sq == sq_bridge_a_b:
        return cw_5.gone(sq_bridge_a_b, "sq_bridge_a_b", false, "")
    if sq == sq_bridge_b_b:
        return cw_6.gone(sq_bridge_b_b, "sq_bridge_b_b", false, "")
    if sq == sq_bridge_b_c:
        return cw_7.gone(sq_bridge_b_c, "sq_bridge_b_c", false, "")
    if sq == sq_boss:
        return cw_8.gone(sq_boss, "sq_boss", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_bridge_a_a, "sq_bridge_a_a", false, "") or held
        held = cw_1.observe(sq_bridge_b_a, "sq_bridge_b_a", false, "") or held
        held = cw_2.observe(sq_lastline, "sq_lastline", false, "") or held
        held = cw_4.observe(sq_lastline_top_a, "sq_lastline_top_a", false, "") or held
        held = cw_5.observe(sq_bridge_a_b, "sq_bridge_a_b", false, "") or held
        held = cw_6.observe(sq_bridge_b_b, "sq_bridge_b_b", false, "") or held
        held = cw_7.observe(sq_bridge_b_c, "sq_bridge_b_c", false, "") or held
        held = cw_8.observe(sq_boss, "sq_boss", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_mars_m05_warbase: no squad report from the game yet in this world: waits hold")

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

def begin_bridge():
    sc_bridge_approach.wake()

# The squads in the order one run of the live capture shows them activate; the triggers are read from the names (ours).
script sc_bridge_approach():
    pt_bridge_spawn.reset()
    sleep_until(pt_bridge_spawn.is_triggered())
    place_squads([sq_bridge_a_a, sq_bridge_b_a, sq_lastline, sq_dropship], [])
    pt_bridge_approach.reset()
    sleep_until(pt_bridge_approach.is_triggered())
    place_squads([sq_lastline_top_a], [])
    place_squads([sq_bridge_a_b], [])
    place_squads([sq_bridge_b_b], [])
    place_squads([sq_bridge_b_c], [])
    sleep_until(squads_dead([sq_bridge_a_a, sq_bridge_b_a, sq_lastline, sq_dropship, sq_lastline_top_a, sq_bridge_a_b, sq_bridge_b_b, sq_bridge_b_c], []))
    bridge_done = true

def bridge_cleared():
    return bridge_done

def begin_boss():
    sc_boss.wake()

script sc_boss():
    pt_preboss.reset()
    sleep_until(pt_preboss.is_triggered())
    place_squads([sq_preboss1, sq_preboss2], [])
    pt_boss.reset()
    sleep_until(pt_boss.is_triggered())
    place_squads([sq_boss_intro], [])
    place_squads([sq_boss], [])
    place_squads([sq_boss_reinforce], [])
    place_squads([sq_dropship_c2], [])
    place_squads([sq_boss_wave_a], [])
    place_squads([sq_dropship_c1], [])
    place_squads([sq_boss_wave_b], [])
    sleep_until(squads_dead([sq_boss], []))
    boss_done = true

def boss_cleared():
    return boss_done
