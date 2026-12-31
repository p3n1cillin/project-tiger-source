# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_cosmo_m0_highway\act_cosmo_m0_highway\bundle_9243dffb.es
#
# The graveyard: the bundle 0x9243dffb (slice set 96; no name found for it). Written: the six
# squads one run of the live capture (Xbox 360, build 51539) shows change after the party enters
# slice 96, in that order: the first drop, the sniper, the second drop and its b squad, the
# upgrade squad and the exit shanks. Not written: the six squads that never change in that run
# (the four dropships, the tank dropship and the drop-down), the ketch objects, the signal flare,
# the gantry, the ten triggers, the skiff passenger, the objective and the cinematic: that run
# does not show them change or nothing says what places them.

@activity_bundle(0x9243dffb)
object o_ketch_gantry
object o_signal_flare
cinematic ci_ketch_arrival_cinematic
trigger_volume tv_exit_shanks
player_trigger pt_exit_shanks bind(tv_exit_shanks)
squad sq_fallen_dropship_1
squad sq_fallen_m0_drop_1
squad sq_fallen_dropship_3
squad sq_fallen_dropship_2
squad sq_fallen_dropship_4
squad sq_fallen_m0_drop_2
squad sq_fallen_m0_drop_2_b
squad sq_fallen_m0_sniper
squad sq_fallen_m0_upgrade
squad sq_fallen_m0_exit_shanks
squad_member sq_fallen_dropship_1__pilot
control_point_set cp_dropship_enter_1
control_point_set cp_dropship_exit_1
squad_member sq_fallen_dropship_2__pilot
control_point_set cp_dropship_enter_2
control_point_set cp_dropship_exit_2
squad_member sq_fallen_dropship_3__pilot
control_point_set cp_dropship_enter_3
control_point_set cp_dropship_exit_3
squad_member sq_fallen_dropship_4__pilot
control_point_set cp_dropship_enter_4
control_point_set cp_dropship_exit_4
c_command_script __cs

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

# The skiffs, who they bring and the clock: Project Golden Age's recording of the original.
def begin_graveyard():
    o_ketch_gantry.create()
    o_signal_flare.create()
    sc_ships.wake()
    sc_sniper.wake()
    sc_exit_shanks.wake()

script sc_ships():
    sleep(8.4)
    o_signal_flare.delete_object()
    o_ketch_gantry.delete_object()
    ci_ketch_arrival_cinematic.start()
    sc_fly_sq_fallen_dropship_1.wake()
    sleep(12)
    sc_fly_sq_fallen_dropship_3.wake()
    sc_fly_sq_fallen_dropship_2.wake()
    sc_fly_sq_fallen_dropship_4.wake()

script sc_sniper():
    sleep(26)
    place_squads([sq_fallen_m0_sniper], [])

script sc_exit_shanks():
    pt_exit_shanks.reset()
    sleep_until_timeout(pt_exit_shanks.is_triggered(), 60.5)
    place_squads([sq_fallen_m0_upgrade, sq_fallen_m0_exit_shanks], [])

# the party is at the far end: nobody has to be killed on the way (the same recording)
def crossed():
    return pt_exit_shanks.is_triggered()

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_sq_fallen_dropship_1():
    sq_fallen_dropship_1__pilot.place()
    __cs.clear()
    __cs.snap_to(cp_dropship_enter_1, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cp_dropship_enter_1, 1, true)
    __cs.set_channel_scalar("doors", 1)
    sq_fallen_dropship_1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_fallen_dropship_1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_fallen_dropship_1__pilot.drop_squad(sq_fallen_m0_drop_1)
    sleep(2)
    sleep_until_timeout(not sq_fallen_dropship_1__pilot.is_dropping(), 12)
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cp_dropship_exit_1, 0, false)
    __cs.ability("dropship", "exit_25")
    sq_fallen_dropship_1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_fallen_dropship_1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_fallen_dropship_1__pilot.remove()

script sc_fly_sq_fallen_dropship_2():
    sq_fallen_dropship_2__pilot.place()
    __cs.clear()
    __cs.snap_to(cp_dropship_enter_2, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cp_dropship_enter_2, 1, true)
    __cs.set_channel_scalar("doors", 1)
    sq_fallen_dropship_2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_fallen_dropship_2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cp_dropship_exit_2, 0, false)
    __cs.ability("dropship", "exit_25")
    sq_fallen_dropship_2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_fallen_dropship_2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_fallen_dropship_2__pilot.remove()

script sc_fly_sq_fallen_dropship_3():
    sq_fallen_dropship_3__pilot.place()
    __cs.clear()
    __cs.snap_to(cp_dropship_enter_3, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cp_dropship_enter_3, 1, true)
    __cs.set_channel_scalar("doors", 1)
    sq_fallen_dropship_3__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_fallen_dropship_3__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cp_dropship_exit_3, 0, false)
    __cs.ability("dropship", "exit_25")
    sq_fallen_dropship_3__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_fallen_dropship_3__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_fallen_dropship_3__pilot.remove()

script sc_fly_sq_fallen_dropship_4():
    sq_fallen_dropship_4__pilot.place()
    __cs.clear()
    __cs.snap_to(cp_dropship_enter_4, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cp_dropship_enter_4, 1, true)
    __cs.set_channel_scalar("doors", 1)
    sq_fallen_dropship_4__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_fallen_dropship_4__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_fallen_dropship_4__pilot.drop_squad(sq_fallen_m0_drop_2)
    sq_fallen_dropship_4__pilot.drop_squad(sq_fallen_m0_drop_2_b)
    sleep(2)
    sleep_until_timeout(not sq_fallen_dropship_4__pilot.is_dropping(), 12)
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cp_dropship_exit_4, 0, false)
    __cs.ability("dropship", "exit_25")
    sq_fallen_dropship_4__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_fallen_dropship_4__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_fallen_dropship_4__pilot.remove()

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_fallen_m0_drop_1.area_entered()
