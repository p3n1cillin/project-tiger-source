# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_cosmo_m2_dome_c\act_cosmo_m2_dome_c\bundle_51f665ba.es
#
# The road's tank: in the bundle 0x51f665ba (no name found for it), served by one run of the live
# capture from the start until slice 72 is entered. Written: the tank (sq_tank) and the tank's
# skiff (sq_dropship_tank), which flies in, waits and leaves (ships.mjs). Not written: the ambient
# squad prefabs (amb_smpl_*, each a squad, an objective, a monitor and a volume), the skiff
# passenger, the placed object and its filter. Authored from the row names.

@activity_bundle(0x51f665ba)
squad sq_tank
squad sq_dropship_tank
squad_member sq_dropship_tank__dropship
control_point_set dropship_entry_path
control_point_set dropship_exit_path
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

def place_tank():
    sc_fly_sq_dropship_tank.wake()
    place_squads([sq_tank], [])

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_sq_dropship_tank():
    sq_dropship_tank__dropship.place()
    __cs.clear()
    __cs.snap_to(dropship_entry_path, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(dropship_entry_path, 1, false)
    __cs.move_to(dropship_entry_path, 2, true)
    __cs.set_channel_scalar("doors", 1)
    sq_dropship_tank__dropship.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_tank__dropship.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(dropship_exit_path, 0, false)
    __cs.move_to(dropship_exit_path, 1, false)
    __cs.ability("dropship", "exit_25")
    sq_dropship_tank__dropship.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_tank__dropship.get_command_script_state() != e_command_script_state.executing, 40)
    sq_dropship_tank__dropship.remove()
