# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_beagle\mission_beagle\bundle_2abcc44b.es
#
# The graveyard: the bundle 0x2abcc44b (slice set 56; no name found for it). Written: its six
# squads (three cutter squads and their dudes). Not written: the graveyard objective: nothing says
# what places it.

@activity_bundle(0x2abcc44b)
bool cutters_done = false
squad sq_cutter_1
squad sq_cutter_1_dudes
squad sq_cutter_2
squad sq_cutter_2_dudes
squad sq_cutter_3
squad sq_cutter_3_dudes
squad_member sq_cutter_1__pilot
control_point_set cutter_1_enter
control_point_set cutter_1_exit
squad_member sq_cutter_2__pilot
control_point_set cutter_2_enter
control_point_set cutter_2_exit
squad_member sq_cutter_3__pilot
control_point_set cutter_3_enter
control_point_set cutter_3_exit
objective obj_graveyard
c_command_script __cs

def arm_squad(sq):
    sq.set_objective(obj_graveyard)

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

def begin_cutters():
    sc_cutters.wake()

script sc_cutters():
    sc_fly_sq_cutter_1.wake()
    sc_fly_sq_cutter_2.wake()
    sc_fly_sq_cutter_3.wake()
    cutters_done = true

def cutters_cleared():
    return cutters_done

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_sq_cutter_1():
    sq_cutter_1__pilot.place()
    __cs.clear()
    __cs.snap_to(cutter_1_enter, 0)
    __cs.ability("dropship", "enter_1")
    sq_cutter_1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_cutter_1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    arm_squad(sq_cutter_1_dudes)
    sq_cutter_1__pilot.drop_squad(sq_cutter_1_dudes)
    sleep(2)
    sleep_until_timeout(not sq_cutter_1__pilot.is_dropping(), 12)
    __cs.clear()
    __cs.move_to(cutter_1_exit, 0, false)
    __cs.ability("dropship", "exit_1")
    sq_cutter_1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_cutter_1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_cutter_1__pilot.remove()

script sc_fly_sq_cutter_2():
    sq_cutter_2__pilot.place()
    __cs.clear()
    __cs.snap_to(cutter_2_enter, 0)
    __cs.ability("dropship", "enter_1")
    sq_cutter_2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_cutter_2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    arm_squad(sq_cutter_2_dudes)
    sq_cutter_2__pilot.drop_squad(sq_cutter_2_dudes)
    sleep(2)
    sleep_until_timeout(not sq_cutter_2__pilot.is_dropping(), 12)
    __cs.clear()
    __cs.move_to(cutter_2_exit, 0, false)
    __cs.ability("dropship", "exit_1")
    sq_cutter_2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_cutter_2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_cutter_2__pilot.remove()

script sc_fly_sq_cutter_3():
    sq_cutter_3__pilot.place()
    __cs.clear()
    __cs.snap_to(cutter_3_enter, 0)
    __cs.ability("dropship", "enter_1")
    sq_cutter_3__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_cutter_3__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    arm_squad(sq_cutter_3_dudes)
    sq_cutter_3__pilot.drop_squad(sq_cutter_3_dudes)
    sleep(2)
    sleep_until_timeout(not sq_cutter_3__pilot.is_dropping(), 12)
    __cs.clear()
    __cs.move_to(cutter_3_exit, 0, false)
    __cs.ability("dropship", "exit_1")
    sq_cutter_3__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_cutter_3__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_cutter_3__pilot.remove()

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_cutter_1.area_entered()
