# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_mutt\mission_mutt\bundle_87934d52.es
#
# The fortress: the bundle 0x87934d52 (slice set 48; no name found for it). Written: its 12 squads
# (the outside infantry and pike squads, the thunderdome entrance squads, the three fleeing and
# the waiting dropship squads and the entrance sniper), in the order of the names, one after the
# other, not waited on. The fleeing ships leave, the waiting one comes, waits and leaves
# (ships.mjs). The tower goes up as the party comes near (ours: the four explosions and their
# trigger are paired by their names). Not written: the cable object, the two objectives and the
# door explosion and music triggers: nothing says what places them.

@activity_bundle(0x87934d52)
bool fortress_done = false
trigger_volume tower_explosion_fx_start_volume
player_trigger tower_explosion_fx_start_trigger bind(tower_explosion_fx_start_volume)
sequence tower_explosion1_fx_sequence
sequence tower_explosion2_fx_sequence
sequence tower_explosion3_fx_sequence
sequence tower_explosion4_fx_sequence
squad outside_inf01_squad
squad outside_inf02_squad
squad outside_inf03_squad
squad outside_pike01_squad
squad outside_pike02_squad
squad thunderdome_entrance_inf01_squad
squad thunderdome_entrance_inf02_squad
squad fleeing_dropship01_squad
squad fleeing_dropship02_squad
squad fleeing_dropship03_squad
squad waiting_dropship01_squad
squad entrance_sniper01_squad
squad_member fleeing_dropship01_squad__dropship
control_point_set fleeing_dropship01_command
squad_member fleeing_dropship02_squad__dropship
control_point_set fleeing_dropship02_command
squad_member fleeing_dropship03_squad__dropship
control_point_set fleeing_dropship03_command
squad_member waiting_dropship01_squad__dropship
control_point_set waiting_dropship01_enter_command
control_point_set waiting_dropship01_exit_command
c_command_script __cs

def arm_squad(sq):
    pass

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

def begin_fortress():
    sc_fortress.wake()

script sc_fortress():
    place_squads([outside_inf01_squad, outside_inf02_squad, outside_inf03_squad, outside_pike01_squad, outside_pike02_squad], [])
    place_squads([thunderdome_entrance_inf01_squad, thunderdome_entrance_inf02_squad], [])
    sc_fly_fleeing_dropship01_squad.wake()
    sc_fly_fleeing_dropship02_squad.wake()
    sc_fly_fleeing_dropship03_squad.wake()
    sc_fly_waiting_dropship01_squad.wake()
    place_squads([entrance_sniper01_squad], [])
    fortress_done = true

def fortress_cleared():
    return fortress_done

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_fleeing_dropship01_squad():
    fleeing_dropship01_squad__dropship.place()
    __cs.clear()
    __cs.snap_to(fleeing_dropship01_command, 0)
    __cs.set_channel_scalar("doors", 0)
    __cs.ability("dropship", "0x63C56F3B")
    fleeing_dropship01_squad__dropship.execute(__cs)
    sleep(2)
    sleep_until_timeout(fleeing_dropship01_squad__dropship.get_command_script_state() != e_command_script_state.executing, 40)
    fleeing_dropship01_squad__dropship.remove()

script sc_fly_fleeing_dropship02_squad():
    fleeing_dropship02_squad__dropship.place()
    __cs.clear()
    __cs.snap_to(fleeing_dropship02_command, 0)
    __cs.set_channel_scalar("doors", 0)
    __cs.ability("dropship", "0x63C56F3B")
    fleeing_dropship02_squad__dropship.execute(__cs)
    sleep(2)
    sleep_until_timeout(fleeing_dropship02_squad__dropship.get_command_script_state() != e_command_script_state.executing, 40)
    fleeing_dropship02_squad__dropship.remove()

script sc_fly_fleeing_dropship03_squad():
    fleeing_dropship03_squad__dropship.place()
    __cs.clear()
    __cs.snap_to(fleeing_dropship03_command, 0)
    __cs.set_channel_scalar("doors", 0)
    __cs.ability("dropship", "0x63C56F3B")
    fleeing_dropship03_squad__dropship.execute(__cs)
    sleep(2)
    sleep_until_timeout(fleeing_dropship03_squad__dropship.get_command_script_state() != e_command_script_state.executing, 40)
    fleeing_dropship03_squad__dropship.remove()

script sc_fly_waiting_dropship01_squad():
    waiting_dropship01_squad__dropship.place()
    __cs.clear()
    __cs.snap_to(waiting_dropship01_enter_command, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    waiting_dropship01_squad__dropship.execute(__cs)
    sleep(2)
    sleep_until_timeout(waiting_dropship01_squad__dropship.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(waiting_dropship01_exit_command, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    waiting_dropship01_squad__dropship.execute(__cs)
    sleep(2)
    sleep_until_timeout(waiting_dropship01_squad__dropship.get_command_script_state() != e_command_script_state.executing, 40)
    waiting_dropship01_squad__dropship.remove()

# the tower's explosions (ours: paired with their trigger by the names)
def blow_tower():
    tower_explosion1_fx_sequence.cue_start()
    tower_explosion2_fx_sequence.cue_start()
    tower_explosion3_fx_sequence.cue_start()
    tower_explosion4_fx_sequence.cue_start()

# Every player of the party has been here (with one player: it has been here).
def passed():
    return outside_inf01_squad.area_passed()
