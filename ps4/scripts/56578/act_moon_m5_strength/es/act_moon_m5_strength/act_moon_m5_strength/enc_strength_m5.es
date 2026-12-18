# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m5_strength\act_moon_m5_strength\enc_strength_m5.es
#
# Strength: the bundle enc_strength_m5 (slice set 88), as the 56578 reference script has it. Every
# squad is set to the bundle's one objective and placed on a task the reference names (all of them
# tasks of obj_strength_m5 in the export). Entering the bubble places the ledge, the hall and the
# annex troopers, then the cutter flies in (eight seconds), the cave floor is tasked, dropped from
# the cutter two seconds on, and the cutter leaves three seconds later; once the cutter is gone
# the tower and the bridge are placed and the wave is announced. Each thrall rush is placed a
# second after its own trigger. The reference waits for the bubble trigger (pt_bubble); here the
# sequence starts as the entry phase does (ours: the host drops a report of a volume crossed
# before the phase started). Not written: the cave thrall, the annex ogre and the intro and guard
# triggers (the reference does not place them). Its gate objects (o_gate_rush, o_gate_intro,
# o_gate_selection, o_gate_selection_b) are opened by the generic stand-in (the reference's
# chamber script moves them); o_m3_doors is left closed (nothing in the rows or the script says
# what it is).

@activity_bundle("enc_strength_m5")
squad sq_cave_ledge
squad sq_hall
squad sq_annex_troopers
squad sq_cave_floor
squad sq_tower
squad sq_bridge
squad sq_m5_thrall_a
squad sq_m5_thrall_b
squad sq_cutter
squad_member sq_cutter__pilot
control_point_set cps_cutter_1_entry
control_point_set cps_cutter_1_exit
sequence seq_wave_announce1
trigger_volume tv_thrall_rush
player_trigger pt_thrall_rush bind(tv_thrall_rush)
trigger_volume tv_thrall_rush_b
player_trigger pt_thrall_rush_b bind(tv_thrall_rush_b)
objective obj_strength_m5
object o_gate_rush
object o_gate_intro
object o_gate_selection
object o_gate_selection_b
c_command_script __cs

def arm_squad(sq):
    sq.set_objective(obj_strength_m5)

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
    o_gate_rush.create()
    o_gate_rush.set_device_position(1)
    o_gate_intro.create()
    o_gate_intro.set_device_position(1)
    o_gate_selection.create()
    o_gate_selection.set_device_position(1)
    o_gate_selection_b.create()
    o_gate_selection_b.set_device_position(1)

def place_on_task(sq, task):
    arm_squad(sq)
    sq.set_task(task)
    sq.place()

def cutter_enter():
    __cs.clear()
    __cs.snap_to(cps_cutter_1_entry, 0)
    __cs.ability("dropship", "enter_1")
    sq_cutter__pilot.place()
    sq_cutter__pilot.execute(__cs)

def cutter_leave():
    __cs.clear()
    __cs.move_to(cps_cutter_1_exit, 0, false)
    __cs.ability("dropship", "exit_1")
    sq_cutter__pilot.execute(__cs)

def place_entry():
    sc_bubble.wake()
    sc_thrall_rush.wake()
    sc_thrall_rush_b.wake()

script sc_bubble():
    place_on_task(sq_cave_ledge, "0xD9AB9511")
    place_on_task(sq_hall, "0xD8DFEE1D")
    place_on_task(sq_annex_troopers, "0x5CD5B2D1")
    cutter_enter()
    sleep(8)
    arm_squad(sq_cave_floor)
    sq_cave_floor.set_task("0x8231A2B3")
    sleep(2)
    sq_cutter__pilot.drop_squad(sq_cave_floor)
    sleep(3)
    cutter_leave()
    sleep_until(sq_cutter.alive_count() == 0)
    place_on_task(sq_tower, "0x0F2672E5")
    place_on_task(sq_bridge, "0x5DDC569C")
    seq_wave_announce1.start()

script sc_thrall_rush():
    pt_thrall_rush.reset()
    sleep_until(pt_thrall_rush.is_triggered())
    sleep(1)
    place_on_task(sq_m5_thrall_a, "0x9156048B")

script sc_thrall_rush_b():
    pt_thrall_rush_b.reset()
    sleep_until(pt_thrall_rush_b.is_triggered())
    sleep(1)
    place_on_task(sq_m5_thrall_b, "0x9156048B")
