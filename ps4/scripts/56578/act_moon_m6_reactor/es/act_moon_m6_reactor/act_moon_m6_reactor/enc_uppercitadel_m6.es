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
# the nav points. Stand-ins (ours): each wait on a player volume has a 45 s cap (an open value)
# that starts only once the previous group of the route is dead, or, for the first wait of a
# phase, when the phase's goto has been reached, so a volume that never reports cannot hold the
# route back and a group is never placed before the party has fought its way there; Frigoris and
# his minions are placed after the chamber squads are dead and pt_chamber, or its 45 s cap counted
# from that death.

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

def arm_squad(sq):
    sq.set_objective(obj_uppercitadel_m6)

def place_group(squads):
    for sq in squads:
        arm_squad(sq)
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
            arm_squad(sq)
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
    sleep_until_timeout(pt_hall.is_triggered(), 45)  # open value: ours; the cap counts from when the previous group is dead
    fight([sq_hall_dreg_a, sq_hall_dreg_b, sq_hall_dreg_c, sq_hall_vandal_a, sq_hall_vandal_b, sq_hall_captain], [])
    sleep_until_timeout(pt_ledge.is_triggered(), 45)  # open value: ours; the cap counts from when the previous group is dead
    place_squads([sq_ledge_dreg_a, sq_ledge_dreg_b, sq_ledge_dreg_c, sq_ledge_dreg_d, sq_ledge_vandal_a, sq_ledge_vandal_b, sq_ledge_vandal_c], [])
    arm_squad(sq_ledge_servitor)
    sq_ledge_servitor.set_task("0xF880C6A3")  # ours (name match)
    sq_ledge_servitor.place()
    sleep_until(squads_dead([sq_ledge_dreg_a, sq_ledge_dreg_b, sq_ledge_dreg_c, sq_ledge_dreg_d, sq_ledge_vandal_a, sq_ledge_vandal_b, sq_ledge_vandal_c, sq_ledge_servitor], []))
    sleep_until_timeout(pt_dropship_ledge.is_triggered(), 45)  # open value: ours; the cap counts from when the previous group is dead
    fight([sq_dropship_ledge], [])
    sleep_until_timeout(pt_window.is_triggered() and pt_dropship_window.is_triggered(), 45)  # open value: ours; one cap for the two volumes, counted from when the previous group is dead
    fight([sq_dropship_window], [])
    sleep_until_timeout(pt_temple.is_triggered(), 45)  # open value: ours; the cap counts from when the previous group is dead
    place_squads([sq_temple_shank_a, sq_temple_shank_b, sq_temple_shank_c, sq_temple_shank_d, sq_temple_vandal_a, sq_temple_vandal_b, sq_temple_vandal_c], [])
    arm_squad(sq_chain_wizard)
    sq_chain_wizard.set_task("0x3668A9B2")  # ours (name match)
    sq_chain_wizard.place()
    sleep_until(squads_dead([sq_temple_shank_a, sq_temple_shank_b, sq_temple_shank_c, sq_temple_shank_d, sq_temple_vandal_a, sq_temple_vandal_b, sq_temple_vandal_c, sq_chain_wizard], []))
    fight_done = true

def cleared():
    return fight_done
