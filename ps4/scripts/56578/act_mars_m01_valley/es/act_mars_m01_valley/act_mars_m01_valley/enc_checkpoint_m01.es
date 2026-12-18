# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_mars_m01_valley\act_mars_m01_valley\enc_checkpoint_m01.es
#
# The Cabal checkpoint: the bundle enc_checkpoint_m01 (slice set 24). Written: the road, overlook
# and bunker squads in the order one run of the live capture shows them activate, behind pt_road,
# pt_front and pt_bunker (read from the names, ours); the boss part (the dropship, three
# phalanxes, three psions, the boss and two legionaries, in that order); and the console
# placement. Not written: the boss's member, the ghost cage, the dynamic objects, the squad
# groups, the firing areas, the sequence, the nav point and the location.

@activity_bundle("enc_checkpoint_m01")
bool boss_done = false
object o_checkpoint_ghost_cage
trigger_volume tv_road
player_trigger pt_road bind(tv_road)
trigger_volume tv_front
player_trigger pt_front bind(tv_front)
trigger_volume tv_bunker
player_trigger pt_bunker bind(tv_bunker)
objective obj_checkpoint_m01
squad sq_road_front_legionary
squad sq_road_front_phalanx
squad sq_road_overlook_legionary
squad sq_road_overlook_phalanx
squad sq_bunker_legionary_a
squad sq_bunker_legionary_b
squad sq_bunker_legionary_c
squad sq_bunker_legionary_d
squad sq_bunker_phalanx
squad sq_boss_phalanx_a
squad sq_boss_phalanx_b
squad sq_boss_phalanx_c
squad sq_boss_psion_a
squad sq_boss_psion_b
squad sq_boss_psion_c
squad sq_boss
squad sq_boss_legionary_a
squad sq_boss_legionary_b
squad sq_dropship_boss
act_mars_m01_valley_interact sp_placement_console
act_mars_m01_valley_squadwait cw_0
act_mars_m01_valley_squadwait cw_1
act_mars_m01_valley_squadwait cw_2
act_mars_m01_valley_squadwait cw_3

# The wait on a squad (ours, see act_mars_m01_valley_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_boss_phalanx_a:
        cw_0.mark()
    if sq == sq_boss_phalanx_b:
        cw_1.mark()
    if sq == sq_boss_phalanx_c:
        cw_2.mark()
    if sq == sq_boss:
        cw_3.mark()
    pass

def squad_gone(sq):
    if sq == sq_boss_phalanx_a:
        return cw_0.gone(sq_boss_phalanx_a, "sq_boss_phalanx_a", false, "")
    if sq == sq_boss_phalanx_b:
        return cw_1.gone(sq_boss_phalanx_b, "sq_boss_phalanx_b", false, "")
    if sq == sq_boss_phalanx_c:
        return cw_2.gone(sq_boss_phalanx_c, "sq_boss_phalanx_c", false, "")
    if sq == sq_boss:
        return cw_3.gone(sq_boss, "sq_boss", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_boss_phalanx_a, "sq_boss_phalanx_a", false, "") or held
        held = cw_1.observe(sq_boss_phalanx_b, "sq_boss_phalanx_b", false, "") or held
        held = cw_2.observe(sq_boss_phalanx_c, "sq_boss_phalanx_c", false, "") or held
        held = cw_3.observe(sq_boss, "sq_boss", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_mars_m01_valley: no squad report from the game yet in this world: waits hold")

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

def begin_road():
    for sq in [sq_road_front_legionary, sq_road_front_phalanx, sq_road_overlook_legionary, sq_road_overlook_phalanx, sq_bunker_legionary_a, sq_bunker_legionary_b, sq_bunker_legionary_c, sq_bunker_legionary_d, sq_bunker_phalanx, sq_boss_phalanx_a, sq_boss_phalanx_b, sq_boss_phalanx_c, sq_boss_psion_a, sq_boss_psion_b, sq_boss_psion_c, sq_boss, sq_boss_legionary_a, sq_boss_legionary_b]:
        sq.set_objective(obj_checkpoint_m01)
    sc_checkpoint_road.wake()

# The groups, their tasks and their waits are the 56578 reference script's.
script sc_checkpoint_road():
    pt_road.reset()
    sleep_until(pt_road.is_triggered())
    sq_road_front_legionary.set_task("road_phalanx_retreat")
    sq_road_front_legionary.place()
    sq_road_front_phalanx.set_task("road_phalanx")
    sq_road_front_phalanx.place()
    sq_road_overlook_phalanx.set_task("road_front_phalanx")
    sq_road_overlook_phalanx.place()
    sq_road_overlook_legionary.set_task("road_legionaries")
    sq_road_overlook_legionary.place()
    sq_bunker_legionary_a.set_task("road_main")
    sq_bunker_legionary_a.place()
    sq_bunker_legionary_b.set_task("road_overlook_legionary")
    sq_bunker_legionary_b.place()
    pt_front.reset()
    sleep_until(pt_front.is_triggered())
    sq_road_overlook_phalanx.set_task("road_overlook_phalanx")
    pt_bunker.reset()
    sleep_until(pt_bunker.is_triggered())
    sq_bunker_legionary_c.set_task("road_main")
    sq_bunker_legionary_c.place()
    sq_bunker_legionary_d.set_task("road_main")
    sq_bunker_legionary_d.place()
    sleep(2)
    sq_bunker_phalanx.set_task("road_main")
    sq_bunker_phalanx.place()


def arm_console():
    sp_placement_console.arm()

def console_used():
    return sp_placement_console.used()

def console_disarm():
    sp_placement_console.disarm()

def begin_boss():
    sc_ghost_cage.wake()
    sc_boss.wake()

# the Ghost's cage (ours: after the console is used; the reference times it from startup): created 11 s after the console is used, device position 1 4 s after that (the 56578 reference script's timing; the reference
# then waits for the cage to be destroyed, which nothing here does)
script sc_ghost_cage():
    sleep(11)
    o_checkpoint_ghost_cage.create()
    sleep(4)
    o_checkpoint_ghost_cage.set_device_position(1)

# the boss's dropship comes 14 s after the Ghost's cage appears (the 56578 reference script; the dropship's flight is not written, the squads are placed on the ground)
script sc_boss():
    sleep(14)
    place_squads([sq_dropship_boss], [])
    sleep(13)
    sq_boss_phalanx_a.set_task("boss_legionaries")
    carry_mark(sq_boss_phalanx_a)
    sq_boss_phalanx_a.place()
    sq_boss_phalanx_b.set_task("boss_legionaries")
    carry_mark(sq_boss_phalanx_b)
    sq_boss_phalanx_b.place()
    sq_boss_phalanx_c.set_task("boss_legionaries")
    carry_mark(sq_boss_phalanx_c)
    sq_boss_phalanx_c.place()
    sleep_until(squads_dead([sq_boss_phalanx_a, sq_boss_phalanx_b, sq_boss_phalanx_c], []))
    sleep(2)
    sq_boss_psion_a.set_task("bunker_main")
    sq_boss_psion_a.place()
    sq_boss_psion_b.set_task("bunker_main")
    sq_boss_psion_b.place()
    sq_boss_psion_c.set_task("bunker_main")
    sq_boss_psion_c.place()
    sleep_until(psions_alive() <= 2)
    sleep(3)
    sq_boss.set_task("0x05F280F0")
    carry_mark(sq_boss)
    sq_boss.place()
    sleep_until(squads_dead([sq_boss], []))
    boss_done = true

def psions_alive():
    return sq_boss_psion_a.alive_count() + sq_boss_psion_b.alive_count() + sq_boss_psion_c.alive_count()

def boss_cleared():
    return boss_done
