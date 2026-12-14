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
# (the rows list no children) and the pt_wisdom trigger (no volume row). Stand-ins (ours): each
# wait on a player volume has a 45 s cap (an open value) that starts only once the previous group
# of the route is dead, or, for the first wait of a phase, when the phase's goto has been reached,
# so a volume that never reports cannot hold the route back and a group is never placed before the
# party has fought its way there; Frigoris and his minions are placed after the chamber squads are
# dead and pt_chamber, or its 45 s cap counted from that death.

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

def arm_squad(sq):
    sq.set_objective(obj_wisdom_m6)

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

def begin_way():
    sc_way.wake()

script sc_way():
    fight([sq_hub_dreg, sq_ledge_dreg_a, sq_ledge_dreg_b], [])
    sleep_until_timeout(pt_bridge.is_triggered(), 45)  # open value: ours; the cap counts from when the previous group is dead
    arm_squad(sq_bridge_anchor)
    sq_bridge_anchor.set_task("0xB59BA6DE")  # ours (name match)
    sq_bridge_anchor.place()
    sleep_until(squads_dead([sq_bridge_anchor], []))
    sleep_until_timeout(pt_neck.is_triggered(), 45)  # open value: ours; the cap counts from when the previous group is dead
    fight([sq_neck_trooper_a, sq_neck_trooper_b, sq_neck_knight], [])
    way_done = true

def way_cleared():
    return way_done

def begin_stretch():
    sc_stretch.wake()

script sc_stretch():
    fight([sq_slope_dreg_a, sq_slope_dreg_b, sq_slope_dreg_c], [])
    sleep_until_timeout(pt_reactor.is_triggered(), 45)  # open value: ours; the cap counts from when the previous group is dead
    place_squads([sq_reactor_trooper_a, sq_reactor_trooper_b, sq_reactor_trooper_c], [])
    arm_squad(sq_reactor_knight)
    sq_reactor_knight.set_task("0xAD74F9CF")  # ours (name match)
    sq_reactor_knight.place()
    arm_squad(sq_reactor_anchor)
    sq_reactor_anchor.set_task("0x7AA0FECB")  # ours (name match)
    sq_reactor_anchor.place()
    sleep_until(squads_dead([sq_reactor_knight, sq_reactor_trooper_a, sq_reactor_trooper_b, sq_reactor_trooper_c, sq_reactor_anchor], []))
    stretch_done = true

def stretch_cleared():
    return stretch_done
