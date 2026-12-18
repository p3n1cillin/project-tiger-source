# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m3_lowercitadel\act_moon_m3_lowercitadel\enc_wisdom_amb1.es
#
# The Hall of Wisdom: the bundle enc_wisdom_amb1 (slice set 104), as the 56578 reference's Wisdom
# script has it (that script is of the older build 41375; 56578 has none, so it is the only one:
# its squads are named alike in this export and the tasks it names are tasks of the export).
# Placed as the bubble loads: the landing's troopers and wizard, the hub's troopers and wizard,
# the bridge's troopers and the Nightmask (the Nightmask without a task). The bridge's thrall:
# when a player reaches pt_spawn_thrall (and not pt_dont_spawn_thrall first), a second later the
# cutter brings in the two thrall squads (their task is the bridge thrall task), the bridge
# wizards go in eight seconds after that, and each thrall squad is brought back (respawn) twice as
# it thins out to one, the cutter leaving after its drop. Not written: the landing and hub thrall
# and the reactor squads (the reference does not place them). The cutter's flight uses the 56578
# reference's command-script pattern (snap to the entry path, the dropship's enter and exit
# abilities, a drop, timed waits); the reference's older script waits on the flight's state
# instead.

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

def place_on_task(sq, task):
    arm_squad(sq)
    sq.set_task(task)
    sq.place()

def begin_hall():
    place_on_task(sq_landing_trooper, "0x97E383DA")
    place_on_task(sq_landing_wizard, "0x97E383DA")
    place_on_task(sq_hub_trooper, "0x268AB802")
    place_on_task(sq_hub_wizard, "0xCEA4A494")
    place_on_task(sq_bridge_trooper, "0x7B4421FA")
    arm_squad(sq_bridge_nightmask)
    sq_bridge_nightmask.place()
    sc_bridge_thrall.wake()

script sc_bridge_thrall():
    pt_spawn_thrall.reset()
    pt_dont_spawn_thrall.reset()
    sleep_until(pt_spawn_thrall.is_triggered() or pt_dont_spawn_thrall.is_triggered())
    if not pt_spawn_thrall.is_triggered():
        return
    sleep(1)
    sc_bridge_wizard.wake()
    for sq in [sq_bridge_thrall, sq_bridge_thrall_b]:
        arm_squad(sq)
        sq.set_task("0x6F994D3E")
    __cs.clear()
    __cs.snap_to(cps_cutter_1_entry, 0)
    __cs.ability("dropship", "enter_1")
    sq_cutter__pilot.place()
    sq_cutter__pilot.execute(__cs)
    sleep(10)
    sq_cutter__pilot.drop_squad(sq_bridge_thrall)
    sq_cutter__pilot.drop_squad(sq_bridge_thrall_b)
    sc_thrall_a_reinforce.wake()
    sc_thrall_b_reinforce.wake()
    sleep(3)
    __cs.clear()
    __cs.move_to(cps_cutter_1_exit, 0, false)
    __cs.ability("dropship", "exit_1")
    sq_cutter__pilot.execute(__cs)

script sc_bridge_wizard():
    sleep(8)
    place_on_task(sq_bridge_wizard, "0x7B4421FA")

script sc_thrall_a_reinforce():
    reinforce(sq_bridge_thrall)

script sc_thrall_b_reinforce():
    reinforce(sq_bridge_thrall_b)

def reinforce(sq):
    for i in range(2):
        sleep_until(sq.alive_count() <= 1)
        sq.respawn()
