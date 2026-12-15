# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m6_reactor\act_moon_m6_reactor\enc_uppercitadel_m6.es
#
# The Upper Citadel: the encounter of phase_uppercitadel, in the bundle enc_uppercitadel_m6 (slice
# set 96). The entry troopers, the hall's captain, dregs and vandals, the ledge's dregs, vandals
# and servitor, the temple's shanks and vandals and the chain wizard, and the two dropships with
# their pilots. Authored from the row names; the order, and which squads come at which volume, are
# ours (the rows say neither). Opened, stand-in (ours): the door (o_door), as the first phase that
# lists the encounter starts its objective; the squads are pointed at the encounter's AI objective
# (obj_uppercitadel_m6). Not written: the fallen announce sequence, the kill volumes, the
# control-point sets of the dropships' flights, the squad groups (the rows list no children) and
# the nav points.

@activity_bundle("enc_uppercitadel_m6")
bool fight_done = false
trigger_volume tv_hall
player_trigger pt_hall bind(tv_hall)
trigger_volume tv_ledge
player_trigger pt_ledge bind(tv_ledge)
trigger_volume tv_window
player_trigger pt_window bind(tv_window)
trigger_volume tv_temple
player_trigger pt_temple bind(tv_temple)
trigger_volume tv_dropship_ledge
player_trigger pt_dropship_ledge bind(tv_dropship_ledge)
trigger_volume tv_dropship_window
player_trigger pt_dropship_window bind(tv_dropship_window)
squad sq_entry_trooper_a
squad sq_entry_trooper_b
objective obj_uppercitadel_m6
squad sq_hall_dreg_a
squad sq_hall_dreg_b
squad sq_hall_dreg_c
squad sq_hall_vandal_a
squad sq_hall_vandal_b
squad sq_hall_captain
squad sq_ledge_dreg_a
squad sq_ledge_dreg_b
squad sq_ledge_dreg_c
squad sq_ledge_dreg_d
squad sq_ledge_vandal_a
squad sq_ledge_vandal_b
squad sq_ledge_vandal_c
squad sq_ledge_servitor
squad sq_dropship_ledge
squad sq_dropship_window
squad sq_temple_shank_a
squad sq_temple_shank_b
squad sq_temple_shank_c
squad sq_temple_shank_d
squad sq_temple_vandal_a
squad sq_temple_vandal_b
squad sq_temple_vandal_c
squad sq_chain_wizard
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
act_moon_m6_reactor_squadwait cw_15
act_moon_m6_reactor_squadwait cw_16
act_moon_m6_reactor_squadwait cw_17
act_moon_m6_reactor_squadwait cw_18
act_moon_m6_reactor_squadwait cw_19
act_moon_m6_reactor_squadwait cw_20
act_moon_m6_reactor_squadwait cw_21
act_moon_m6_reactor_squadwait cw_22
act_moon_m6_reactor_squadwait cw_23
act_moon_m6_reactor_squadwait cw_24
act_moon_m6_reactor_squadwait cw_25

def arm_squad(sq):
    sq.set_objective(obj_uppercitadel_m6)

# The wait on a squad (ours, see act_moon_m6_reactor_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_entry_trooper_a:
        cw_0.mark()
    if sq == sq_entry_trooper_b:
        cw_1.mark()
    if sq == sq_hall_dreg_a:
        cw_2.mark()
    if sq == sq_hall_dreg_b:
        cw_3.mark()
    if sq == sq_hall_dreg_c:
        cw_4.mark()
    if sq == sq_hall_vandal_a:
        cw_5.mark()
    if sq == sq_hall_vandal_b:
        cw_6.mark()
    if sq == sq_hall_captain:
        cw_7.mark()
    if sq == sq_ledge_dreg_a:
        cw_8.mark()
    if sq == sq_ledge_dreg_b:
        cw_9.mark()
    if sq == sq_ledge_dreg_c:
        cw_10.mark()
    if sq == sq_ledge_dreg_d:
        cw_11.mark()
    if sq == sq_ledge_vandal_a:
        cw_12.mark()
    if sq == sq_ledge_vandal_b:
        cw_13.mark()
    if sq == sq_ledge_vandal_c:
        cw_14.mark()
    if sq == sq_ledge_servitor:
        cw_15.mark()
    if sq == sq_dropship_ledge:
        cw_16.mark()
    if sq == sq_dropship_window:
        cw_17.mark()
    if sq == sq_temple_shank_a:
        cw_18.mark()
    if sq == sq_temple_shank_b:
        cw_19.mark()
    if sq == sq_temple_shank_c:
        cw_20.mark()
    if sq == sq_temple_shank_d:
        cw_21.mark()
    if sq == sq_temple_vandal_a:
        cw_22.mark()
    if sq == sq_temple_vandal_b:
        cw_23.mark()
    if sq == sq_temple_vandal_c:
        cw_24.mark()
    if sq == sq_chain_wizard:
        cw_25.mark()
    pass

def squad_gone(sq):
    if sq == sq_entry_trooper_a:
        return cw_0.gone(sq_entry_trooper_a, "sq_entry_trooper_a", false, "")
    if sq == sq_entry_trooper_b:
        return cw_1.gone(sq_entry_trooper_b, "sq_entry_trooper_b", false, "")
    if sq == sq_hall_dreg_a:
        return cw_2.gone(sq_hall_dreg_a, "sq_hall_dreg_a", false, "")
    if sq == sq_hall_dreg_b:
        return cw_3.gone(sq_hall_dreg_b, "sq_hall_dreg_b", false, "")
    if sq == sq_hall_dreg_c:
        return cw_4.gone(sq_hall_dreg_c, "sq_hall_dreg_c", false, "")
    if sq == sq_hall_vandal_a:
        return cw_5.gone(sq_hall_vandal_a, "sq_hall_vandal_a", false, "")
    if sq == sq_hall_vandal_b:
        return cw_6.gone(sq_hall_vandal_b, "sq_hall_vandal_b", false, "")
    if sq == sq_hall_captain:
        return cw_7.gone(sq_hall_captain, "sq_hall_captain", false, "")
    if sq == sq_ledge_dreg_a:
        return cw_8.gone(sq_ledge_dreg_a, "sq_ledge_dreg_a", false, "")
    if sq == sq_ledge_dreg_b:
        return cw_9.gone(sq_ledge_dreg_b, "sq_ledge_dreg_b", false, "")
    if sq == sq_ledge_dreg_c:
        return cw_10.gone(sq_ledge_dreg_c, "sq_ledge_dreg_c", false, "")
    if sq == sq_ledge_dreg_d:
        return cw_11.gone(sq_ledge_dreg_d, "sq_ledge_dreg_d", false, "")
    if sq == sq_ledge_vandal_a:
        return cw_12.gone(sq_ledge_vandal_a, "sq_ledge_vandal_a", false, "")
    if sq == sq_ledge_vandal_b:
        return cw_13.gone(sq_ledge_vandal_b, "sq_ledge_vandal_b", false, "")
    if sq == sq_ledge_vandal_c:
        return cw_14.gone(sq_ledge_vandal_c, "sq_ledge_vandal_c", false, "")
    if sq == sq_ledge_servitor:
        return cw_15.gone(sq_ledge_servitor, "sq_ledge_servitor", false, "")
    if sq == sq_dropship_ledge:
        return cw_16.skip("sq_dropship_ledge")
    if sq == sq_dropship_window:
        return cw_17.skip("sq_dropship_window")
    if sq == sq_temple_shank_a:
        return cw_18.gone(sq_temple_shank_a, "sq_temple_shank_a", false, "")
    if sq == sq_temple_shank_b:
        return cw_19.gone(sq_temple_shank_b, "sq_temple_shank_b", false, "")
    if sq == sq_temple_shank_c:
        return cw_20.gone(sq_temple_shank_c, "sq_temple_shank_c", false, "")
    if sq == sq_temple_shank_d:
        return cw_21.gone(sq_temple_shank_d, "sq_temple_shank_d", false, "")
    if sq == sq_temple_vandal_a:
        return cw_22.gone(sq_temple_vandal_a, "sq_temple_vandal_a", false, "")
    if sq == sq_temple_vandal_b:
        return cw_23.gone(sq_temple_vandal_b, "sq_temple_vandal_b", false, "")
    if sq == sq_temple_vandal_c:
        return cw_24.gone(sq_temple_vandal_c, "sq_temple_vandal_c", false, "")
    if sq == sq_chain_wizard:
        return cw_25.gone(sq_chain_wizard, "sq_chain_wizard", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_entry_trooper_a, "sq_entry_trooper_a", false, "") or held
        held = cw_1.observe(sq_entry_trooper_b, "sq_entry_trooper_b", false, "") or held
        held = cw_2.observe(sq_hall_dreg_a, "sq_hall_dreg_a", false, "") or held
        held = cw_3.observe(sq_hall_dreg_b, "sq_hall_dreg_b", false, "") or held
        held = cw_4.observe(sq_hall_dreg_c, "sq_hall_dreg_c", false, "") or held
        held = cw_5.observe(sq_hall_vandal_a, "sq_hall_vandal_a", false, "") or held
        held = cw_6.observe(sq_hall_vandal_b, "sq_hall_vandal_b", false, "") or held
        held = cw_7.observe(sq_hall_captain, "sq_hall_captain", false, "") or held
        held = cw_8.observe(sq_ledge_dreg_a, "sq_ledge_dreg_a", false, "") or held
        held = cw_9.observe(sq_ledge_dreg_b, "sq_ledge_dreg_b", false, "") or held
        held = cw_10.observe(sq_ledge_dreg_c, "sq_ledge_dreg_c", false, "") or held
        held = cw_11.observe(sq_ledge_dreg_d, "sq_ledge_dreg_d", false, "") or held
        held = cw_12.observe(sq_ledge_vandal_a, "sq_ledge_vandal_a", false, "") or held
        held = cw_13.observe(sq_ledge_vandal_b, "sq_ledge_vandal_b", false, "") or held
        held = cw_14.observe(sq_ledge_vandal_c, "sq_ledge_vandal_c", false, "") or held
        held = cw_15.observe(sq_ledge_servitor, "sq_ledge_servitor", false, "") or held
        held = cw_18.observe(sq_temple_shank_a, "sq_temple_shank_a", false, "") or held
        held = cw_19.observe(sq_temple_shank_b, "sq_temple_shank_b", false, "") or held
        held = cw_20.observe(sq_temple_shank_c, "sq_temple_shank_c", false, "") or held
        held = cw_21.observe(sq_temple_shank_d, "sq_temple_shank_d", false, "") or held
        held = cw_22.observe(sq_temple_vandal_a, "sq_temple_vandal_a", false, "") or held
        held = cw_23.observe(sq_temple_vandal_b, "sq_temple_vandal_b", false, "") or held
        held = cw_24.observe(sq_temple_vandal_c, "sq_temple_vandal_c", false, "") or held
        held = cw_25.observe(sq_chain_wizard, "sq_chain_wizard", false, "") or held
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

def begin_fight():
    sc_fight.wake()

# The entry troopers first; the hall, the ledge (and its dropship), the window
# dropship and the temple at their volumes.
script sc_fight():
    fight([sq_entry_trooper_a, sq_entry_trooper_b], [])
    pt_hall.reset()
    sleep_until(pt_hall.is_triggered())
    fight([sq_hall_dreg_a, sq_hall_dreg_b, sq_hall_dreg_c, sq_hall_vandal_a, sq_hall_vandal_b, sq_hall_captain], [])
    pt_ledge.reset()
    sleep_until(pt_ledge.is_triggered())
    place_squads([sq_ledge_dreg_a, sq_ledge_dreg_b, sq_ledge_dreg_c, sq_ledge_dreg_d, sq_ledge_vandal_a, sq_ledge_vandal_b, sq_ledge_vandal_c], [])
    arm_squad(sq_ledge_servitor)
    sq_ledge_servitor.set_task("0xF880C6A3")  # ours (name match)
    carry_mark(sq_ledge_servitor)
    sq_ledge_servitor.place()
    sleep_until(squads_dead([sq_ledge_dreg_a, sq_ledge_dreg_b, sq_ledge_dreg_c, sq_ledge_dreg_d, sq_ledge_vandal_a, sq_ledge_vandal_b, sq_ledge_vandal_c, sq_ledge_servitor], []))
    pt_dropship_ledge.reset()
    sleep_until(pt_dropship_ledge.is_triggered())
    fight([sq_dropship_ledge], [])
    pt_window.reset()
    sleep_until(pt_window.is_triggered())
    pt_dropship_window.reset()
    sleep_until(pt_dropship_window.is_triggered())
    fight([sq_dropship_window], [])
    pt_temple.reset()
    sleep_until(pt_temple.is_triggered())
    place_squads([sq_temple_shank_a, sq_temple_shank_b, sq_temple_shank_c, sq_temple_shank_d, sq_temple_vandal_a, sq_temple_vandal_b, sq_temple_vandal_c], [])
    arm_squad(sq_chain_wizard)
    sq_chain_wizard.set_task("0x3668A9B2")  # ours (name match)
    carry_mark(sq_chain_wizard)
    sq_chain_wizard.place()
    sleep_until(squads_dead([sq_temple_shank_a, sq_temple_shank_b, sq_temple_shank_c, sq_temple_shank_d, sq_temple_vandal_a, sq_temple_vandal_b, sq_temple_vandal_c, sq_chain_wizard], []))
    fight_done = true

def cleared():
    return fight_done
