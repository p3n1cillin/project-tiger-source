# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\raid_promise\raid_promise.es
#
# Wrath of the Machine (world raid_promise; activities 380, 381, 622 and 626).
# The root handles the first four monitors and declares the ten phase rows of its
# bundle (716893059 is fnv1("raid_promise")) in the order the raid is played,
# and each phase is the mission file beside it. Authored for this project from
# the row names of the content export and the community's description of the D1
# raid; it is not Bungie's script (see the README beside the scripts).
#
# The bundle holds the ten phases in three chains and a single: Foundry; Nest
# (nest, nest boss, nest exit); Horizon (cinematic, horizon, trench); Guard
# (caves, guard, guard boss). Inside a chain the order is the rows' names. The
# order BETWEEN the chains is not in the data and there is no capture of this
# raid: Foundry, Nest, Horizon, Guard is the community's order (Destinypedia,
# unverified) and is OURS here.
#
#   raid_promise_mission1.esp   foundry_phase             the Foundry
#   raid_promise_mission2.esp   nest_phase                the way into the Splicer's Den
#   raid_promise_mission3.esp   nest_boss_phase           the Splicer's Den
#   raid_promise_mission4.esp   nest_exit_phase           the hallway out
#   raid_promise_mission5.esp   horizon_cinematic_phase   the cutscene
#   raid_promise_mission6.esp   horizon_phase             the war rig
#   raid_promise_mission7.esp   horizon_trench_phase      the trench
#   raid_promise_mission8.esp   guard_caves_phase         the Server Farm maze
#   raid_promise_mission9.esp   guard_phase               the way to Aksis
#   raid_promise_mission10.esp  guard_boss_phase          Aksis
#
# The encounters are raid_promise_<name>.es, each in the bundle named
# raid_promise_<name> (their group ids are the FNV-1 of those names).

@activity_bundle("raid_promise")
# The regions are the slice sets' own: FNV-1 of z_foundry, z_nest, z_horizon and
# z_guard equal the export's region hashes of slice sets 168, 192, 184 and 176.
# The two Guard encounter bundles load only in slice set 72, whose region name
# never cracked, so those two phases are written in its hash literal
# (0x7abd9857); the maze, whose rows are all in the root, is in z_guard.
# The start slice is the Foundry's own: our choice (the export's start slice is
# a stand-in), not confirmed as where the raid starts.
@activity("raid_promise")
@start_slice("z_foundry", "foundry_phase")
@phase("foundry_phase", "z_foundry")
@phase("nest_phase", "z_nest")
@phase("nest_boss_phase", "z_nest")
@phase("nest_exit_phase", "z_nest")
@phase("horizon_cinematic_phase", "z_horizon")
@phase("horizon_phase", "z_horizon")
@phase("horizon_trench_phase", "z_horizon")
@phase("guard_caves_phase", "z_guard")
@phase("guard_phase", 0x7ABD9857)
@phase("guard_boss_phase", 0x7ABD9857)

raid_promise_mission1 foundry_phase
raid_promise_mission2 nest_phase
raid_promise_mission3 nest_boss_phase
raid_promise_mission4 nest_exit_phase
raid_promise_mission5 horizon_cinematic_phase
raid_promise_mission6 horizon_phase
raid_promise_mission7 horizon_trench_phase
raid_promise_mission8 guard_caves_phase
raid_promise_mission9 guard_phase
raid_promise_mission10 guard_boss_phase

# The capsule belongs to the root bundle. The optional monitor appears
# only when the four landings have opened its enclosure.
object o_boss_room_monitor
object o_nest_exit_monitor
object o_horizon_monitor
device d_boss_room_monitor
device d_nest_exit_monitor
device d_horizon_monitor
interactable _den_screen
interactable _exit_screen
interactable _rig_screen
object o_binary_monitor
device d_binary_monitor
interactable _binary

def user_import():
    _den_screen.import_only_bind(o_boss_room_monitor)
    _exit_screen.import_only_bind(o_nest_exit_monitor)
    _rig_screen.import_only_bind(o_horizon_monitor)
    _binary.import_only_bind(o_binary_monitor)

script sc_den_screen():
    sleep_until(o_boss_room_monitor.monitor_phase("nest_boss_phase"))
    _den_screen.enable_all_players()
    o_boss_room_monitor.create()
    sleep_until(o_boss_room_monitor.monitor_lit("o_boss_room_monitor"))
    d_boss_room_monitor.set_device_position(1)

script sc_exit_screen():
    sleep_until(o_nest_exit_monitor.monitor_phase("nest_exit_phase"))
    _exit_screen.enable_all_players()
    o_nest_exit_monitor.create()
    sleep_until(o_nest_exit_monitor.monitor_lit("o_nest_exit_monitor"))
    d_nest_exit_monitor.set_device_position(1)

script sc_rig_screen():
    sleep_until(o_horizon_monitor.monitor_phase("horizon_phase"))
    _rig_screen.enable_all_players()
    o_horizon_monitor.create()
    sleep_until(o_horizon_monitor.monitor_lit("o_horizon_monitor"))
    d_horizon_monitor.set_device_position(1)

script sc_binary():
    sleep_until(o_binary_monitor.farm_solved())
    _binary.enable_all_players()
    o_binary_monitor.create()
    sleep_until(o_binary_monitor.farm_used())
    d_binary_monitor.set_device_position(1)

@startup()
script ss_raid_promise():
    print("script startup")
    sc_den_screen.wake()
    sc_exit_screen.wake()
    sc_rig_screen.wake()
    sc_binary.wake()
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.pregame)

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(c_player_script_utilities.all_players_are_ready())
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xee9c5f34", "music", "0x1")
# end of recorded sequences
