# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m3_lowercitadel\act_moon_m3_lowercitadel\enc_wisdom_amb1.es
#
# The Hall of Wisdom: the bundle enc_wisdom_amb1 (slice set 104). The squads, their tasks and the
# order are taken from the 56578 reference script's Wisdom encounter (an older build's: 56578 has
# none; the squads are named alike in this export and every task named is a task of its
# objective), written here from tables. As the phase starts the landing, hub and bridge squads go
# in on their tasks and the Nightmask without one. The bridge thrall: once a player reaches
# pt_spawn_thrall (and not pt_dont_spawn_thrall first), a second later a cutter brings the two
# thrall squads in on the thrall task, the bridge wizards follow eight seconds after that, each
# thrall squad is topped up twice as it thins to one, and the cutter leaves. The cutter flies a
# command script: arrive at the entry path, drop, depart. Every wait the client might never
# satisfy has a cap (open value, ours). Not written: the landing and hub thrall and the reactor
# squads (the reference places none).

@activity_bundle("enc_wisdom_amb1")
squad sq_landing_trooper
squad sq_landing_wizard
squad sq_hub_trooper
squad sq_hub_wizard
squad sq_bridge_trooper
squad sq_bridge_nightmask
squad sq_bridge_thrall
squad sq_bridge_thrall_b
squad sq_bridge_wizard
squad sq_cutter
squad_member sq_cutter__pilot
control_point_set cps_cutter_1_entry
control_point_set cps_cutter_1_exit
trigger_volume tv_spawn_thrall
player_trigger pt_spawn_thrall bind(tv_spawn_thrall)
trigger_volume tv_dont_spawn_thrall
player_trigger pt_dont_spawn_thrall bind(tv_dont_spawn_thrall)
objective obj_wisdom_amb1
c_command_script __cs

def arm_squad(sq):
    sq.set_objective(obj_wisdom_amb1)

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

def field(sq, task):
    arm_squad(sq)
    sq.set_task(task)
    sq.place()

def cutter_arrive(pilot, point):
    __cs.clear()
    __cs.snap_to(point, 0)
    __cs.ability("dropship", "enter_1")
    pilot.place()
    pilot.execute(__cs)

def cutter_depart(pilot, point):
    __cs.clear()
    __cs.move_to(point, 0, false)
    __cs.ability("dropship", "exit_1")
    pilot.execute(__cs)

def begin_hall():
    field(sq_landing_trooper, "0x97E383DA")
    field(sq_landing_wizard, "0x97E383DA")
    field(sq_hub_trooper, "0x268AB802")
    field(sq_hub_wizard, "0xCEA4A494")
    field(sq_bridge_trooper, "0x7B4421FA")
    arm_squad(sq_bridge_nightmask)
    sq_bridge_nightmask.place()
    bridge_party.wake()

script bridge_party():
    pt_spawn_thrall.reset()
    pt_dont_spawn_thrall.reset()
    sleep_until_timeout(pt_spawn_thrall.is_triggered() or pt_dont_spawn_thrall.is_triggered(), 120)  # open value: ours
    if pt_spawn_thrall.is_triggered() and not pt_dont_spawn_thrall.is_triggered():
        sleep(1)
        bridge_casters.wake()
        for sq in [sq_bridge_thrall, sq_bridge_thrall_b]:
            arm_squad(sq)
            sq.set_task("0x6F994D3E")
        cutter_arrive(sq_cutter__pilot, cps_cutter_1_entry)
        sleep(10)
        sq_cutter__pilot.drop_squad(sq_bridge_thrall)
        sq_cutter__pilot.drop_squad(sq_bridge_thrall_b)
        top_up_a.wake()
        top_up_b.wake()
        sleep(3)
        cutter_depart(sq_cutter__pilot, cps_cutter_1_exit)

script bridge_casters():
    sleep(8)
    field(sq_bridge_wizard, "0x7B4421FA")

script top_up_a():
    top_up(sq_bridge_thrall)

script top_up_b():
    top_up(sq_bridge_thrall_b)

def top_up(sq):
    for i in range(2):
        sleep_until_timeout(sq.alive_count() <= 1, 120)  # open value: ours
        sq.respawn()
