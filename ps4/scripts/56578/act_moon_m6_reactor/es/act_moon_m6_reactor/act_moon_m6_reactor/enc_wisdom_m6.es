# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m6_reactor\act_moon_m6_reactor\enc_wisdom_m6.es
#
# The Hall of Wisdom: the encounter of phase_wisdom, in the bundle enc_wisdom_m6 (slice set 104).
# The hub's and ledge's dregs, the bridge anchor (with its knight), the neck's knight and
# troopers, the slope's dregs and the reactor's anchor, knight and troopers. Authored from the row
# names; the order is ours. The capture serves the slope's squads only during the stretch from
# Wisdom to the reactor, so the slope and the reactor squads are placed after the exit. Opened,
# stand-in (ours): the door (o_door), as the phase's objective starts; the squads are pointed at
# the encounter's AI objective (obj_wisdom_m6). Not written: the kill volumes, the squad groups
# (the rows list no children) and the pt_wisdom trigger (no volume row).

@activity_bundle("enc_wisdom_m6")
bool way_done = false
bool stretch_done = false
trigger_volume tv_bridge
player_trigger pt_bridge bind(tv_bridge)
trigger_volume tv_neck
player_trigger pt_neck bind(tv_neck)
trigger_volume tv_reactor
player_trigger pt_reactor bind(tv_reactor)
squad_member sq_bridge_anchor__knight
squad sq_hub_dreg
squad sq_ledge_dreg_a
squad sq_ledge_dreg_b
objective obj_wisdom_m6
squad sq_bridge_anchor
squad sq_neck_trooper_a
squad sq_neck_trooper_b
squad sq_neck_knight
squad sq_slope_dreg_a
squad sq_slope_dreg_b
squad sq_slope_dreg_c
squad sq_reactor_knight
squad sq_reactor_trooper_a
squad sq_reactor_trooper_b
squad sq_reactor_trooper_c
squad sq_reactor_anchor
object o_door
act_moon_m6_reactor_squadwait cw_0
act_moon_m6_reactor_squadwait cw_1
act_moon_m6_reactor_squadwait cw_2
act_moon_m6_reactor_squadwait cw_3
act_moon_m6_reactor_squadwait cw_4
act_moon_m6_reactor_squadwait cw_5
act_moon_m6_reactor_squadwait cw_6
act_moon_m6_reactor_squadwait cw_7
act_moon_m6_reactor_squadwait cw_8
act_moon_m6_reactor_squadwait cw_9
act_moon_m6_reactor_squadwait cw_10
act_moon_m6_reactor_squadwait cw_11
act_moon_m6_reactor_squadwait cw_12
act_moon_m6_reactor_squadwait cw_13
act_moon_m6_reactor_squadwait cw_14

def arm_squad(sq):
    sq.set_objective(obj_wisdom_m6)

# The wait on a squad (ours, see act_moon_m6_reactor_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_hub_dreg:
        cw_0.mark()
    if sq == sq_ledge_dreg_a:
        cw_1.mark()
    if sq == sq_ledge_dreg_b:
        cw_2.mark()
    if sq == sq_bridge_anchor:
        cw_3.mark()
    if sq == sq_neck_trooper_a:
        cw_4.mark()
    if sq == sq_neck_trooper_b:
        cw_5.mark()
    if sq == sq_neck_knight:
        cw_6.mark()
    if sq == sq_slope_dreg_a:
        cw_7.mark()
    if sq == sq_slope_dreg_b:
        cw_8.mark()
    if sq == sq_slope_dreg_c:
        cw_9.mark()
    if sq == sq_reactor_knight:
        cw_10.mark()
    if sq == sq_reactor_trooper_a:
        cw_11.mark()
    if sq == sq_reactor_trooper_b:
        cw_12.mark()
    if sq == sq_reactor_trooper_c:
        cw_13.mark()
    if sq == sq_reactor_anchor:
        cw_14.mark()
    pass

def squad_gone(sq):
    if sq == sq_hub_dreg:
        return cw_0.gone(sq_hub_dreg, "sq_hub_dreg", false, "")
    if sq == sq_ledge_dreg_a:
        return cw_1.gone(sq_ledge_dreg_a, "sq_ledge_dreg_a", false, "")
    if sq == sq_ledge_dreg_b:
        return cw_2.gone(sq_ledge_dreg_b, "sq_ledge_dreg_b", false, "")
    if sq == sq_bridge_anchor:
        return cw_3.gone(sq_bridge_anchor, "sq_bridge_anchor", false, "")
    if sq == sq_neck_trooper_a:
        return cw_4.gone(sq_neck_trooper_a, "sq_neck_trooper_a", false, "")
    if sq == sq_neck_trooper_b:
        return cw_5.gone(sq_neck_trooper_b, "sq_neck_trooper_b", false, "")
    if sq == sq_neck_knight:
        return cw_6.gone(sq_neck_knight, "sq_neck_knight", false, "")
    if sq == sq_slope_dreg_a:
        return cw_7.gone(sq_slope_dreg_a, "sq_slope_dreg_a", false, "")
    if sq == sq_slope_dreg_b:
        return cw_8.gone(sq_slope_dreg_b, "sq_slope_dreg_b", false, "")
    if sq == sq_slope_dreg_c:
        return cw_9.gone(sq_slope_dreg_c, "sq_slope_dreg_c", false, "")
    if sq == sq_reactor_knight:
        return cw_10.gone(sq_reactor_knight, "sq_reactor_knight", false, "")
    if sq == sq_reactor_trooper_a:
        return cw_11.gone(sq_reactor_trooper_a, "sq_reactor_trooper_a", false, "")
    if sq == sq_reactor_trooper_b:
        return cw_12.gone(sq_reactor_trooper_b, "sq_reactor_trooper_b", false, "")
    if sq == sq_reactor_trooper_c:
        return cw_13.gone(sq_reactor_trooper_c, "sq_reactor_trooper_c", false, "")
    if sq == sq_reactor_anchor:
        return cw_14.gone(sq_reactor_anchor, "sq_reactor_anchor", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_hub_dreg, "sq_hub_dreg", false, "") or held
        held = cw_1.observe(sq_ledge_dreg_a, "sq_ledge_dreg_a", false, "") or held
        held = cw_2.observe(sq_ledge_dreg_b, "sq_ledge_dreg_b", false, "") or held
        held = cw_3.observe(sq_bridge_anchor, "sq_bridge_anchor", false, "") or held
        held = cw_4.observe(sq_neck_trooper_a, "sq_neck_trooper_a", false, "") or held
        held = cw_5.observe(sq_neck_trooper_b, "sq_neck_trooper_b", false, "") or held
        held = cw_6.observe(sq_neck_knight, "sq_neck_knight", false, "") or held
        held = cw_7.observe(sq_slope_dreg_a, "sq_slope_dreg_a", false, "") or held
        held = cw_8.observe(sq_slope_dreg_b, "sq_slope_dreg_b", false, "") or held
        held = cw_9.observe(sq_slope_dreg_c, "sq_slope_dreg_c", false, "") or held
        held = cw_10.observe(sq_reactor_knight, "sq_reactor_knight", false, "") or held
        held = cw_11.observe(sq_reactor_trooper_a, "sq_reactor_trooper_a", false, "") or held
        held = cw_12.observe(sq_reactor_trooper_b, "sq_reactor_trooper_b", false, "") or held
        held = cw_13.observe(sq_reactor_trooper_c, "sq_reactor_trooper_c", false, "") or held
        held = cw_14.observe(sq_reactor_anchor, "sq_reactor_anchor", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_moon_m6_reactor: no squad report from the game yet in this world: waits hold")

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

# stand-in (ours): opened when the area's objective starts; the trigger is not in the rows
def open_doors():
    o_door.create()
    o_door.set_device_position(1)

def begin_way():
    sc_way.wake()

script sc_way():
    fight([sq_hub_dreg, sq_ledge_dreg_a, sq_ledge_dreg_b], [])
    pt_bridge.reset()
    sleep_until(pt_bridge.is_triggered())
    arm_squad(sq_bridge_anchor)
    sq_bridge_anchor.set_task("0xB59BA6DE")  # ours (name match)
    carry_mark(sq_bridge_anchor)
    sq_bridge_anchor.place()
    sleep_until(squads_dead([sq_bridge_anchor], []))
    pt_neck.reset()
    sleep_until(pt_neck.is_triggered())
    fight([sq_neck_trooper_a, sq_neck_trooper_b, sq_neck_knight], [])
    way_done = true

def way_cleared():
    return way_done

def begin_stretch():
    sc_stretch.wake()

script sc_stretch():
    fight([sq_slope_dreg_a, sq_slope_dreg_b, sq_slope_dreg_c], [])
    pt_reactor.reset()
    sleep_until(pt_reactor.is_triggered())
    place_squads([sq_reactor_trooper_a, sq_reactor_trooper_b, sq_reactor_trooper_c], [])
    arm_squad(sq_reactor_knight)
    sq_reactor_knight.set_task("0xAD74F9CF")  # ours (name match)
    carry_mark(sq_reactor_knight)
    sq_reactor_knight.place()
    arm_squad(sq_reactor_anchor)
    sq_reactor_anchor.set_task("0x7AA0FECB")  # ours (name match)
    carry_mark(sq_reactor_anchor)
    sq_reactor_anchor.place()
    sleep_until(squads_dead([sq_reactor_knight, sq_reactor_trooper_a, sq_reactor_trooper_b, sq_reactor_trooper_c, sq_reactor_anchor], []))
    stretch_done = true

def stretch_cleared():
    return stretch_done
