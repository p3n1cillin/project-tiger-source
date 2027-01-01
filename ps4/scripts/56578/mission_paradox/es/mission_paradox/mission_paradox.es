# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_paradox\mission_paradox.es
#
# Paradox (world mission_paradox; activity 259, and its secret variant, activity 260, which shares
# the world). The root starts nothing of its own: it declares the ten phase rows from its bundle
# (named mission_paradox: the FNV-1 of that name is the bundle's group id) in the order they are
# played, and each phase is the mission file beside it. Authored for this project from the rows of
# the content export; the start slice, the objective order and the slice sequence come from one
# run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture);
# the places of the chase, boss, scan and buffer phases are inferred; the flow inside a phase is
# read from row names and is ours or inferred wherever it says so. The two throne phases and the
# secret objectives belong to the secret variant and end at once in activity 259. It is not
# Bungie's script (see the README beside the scripts). The bundle lists the phases in no order.
# The mission's dialogue and music sequences, its cinematics and checkpoints are not written.
#
#   mission_paradox_mission1.esp  goto_baby_ruins_phase    open the vault, explore (the start)
#   mission_paradox_mission2.esp  goto_bridge_phase        go to the bridge
#   mission_paradox_mission3.esp  bridge_phase             destroy the Taken on the bridge
#   mission_paradox_mission4.esp  goto_pit_phase           go to the pit
#   mission_paradox_mission5.esp  pit_chase_phase          the pit waves, the chase (inferred)
#   mission_paradox_mission6.esp  pit_boss_phase           kill the boss (inferred)
#   mission_paradox_mission7.esp  pit_scan_phase           scan the remains (inferred)
#   mission_paradox_mission8.esp  throne_secret_phase      the time gate and the throne (Daily Heroic, all three Ghosts)
#   mission_paradox_mission9.esp  throne_chest_phase       the chest (Daily Heroic, all three Ghosts)
#   mission_paradox_mission10.esp  buffer_phase             the end (inferred last)
#
# The encounters are the mission's own bundles; none has a name found, so each is a file named for
# its group id. Which phase and objective a squad belongs to is ours; that one run of the live
# capture serves it, and in which order, is capture (see the README). The vault's bundle
# (0x795379bc) is written for its gate trigger alone (its squads never change in that run); the
# baby ruins' bundle (0xa83a643e) is not written.

@activity_bundle("mission_paradox")
# The regions are the slice sets' own (FNV-1 of the names equals the region hashes: baby_ruins is
# slice set 16, raid_bridge 128 and raid_pit 136; the start slice, 224, is a slice whose name was
# not found, so the script writes its region hash 0x4623E38F). One run of the live capture (Xbox
# 360, build 51539; label capture) shows the party start in slice 224 and move 224, 16, 128, 136.
# A phase's region here is the slice the phase is entered in: the first phase in 224, the walk to
# the bridge in 16, the bridge and the walk to the pit in 128, and the pit phases in 136. The
# capture is of one run: it gives the order and the slices, not timings, and no timing is taken
# from it.
# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants
@activity("mission_paradox")
@start_slice(0x4623E38F, "goto_baby_ruins_phase")
@phase("goto_baby_ruins_phase", 0x4623E38F)
@phase("goto_bridge_phase", "baby_ruins")
@phase("bridge_phase", "raid_bridge")
@phase("goto_pit_phase", "raid_bridge")
@phase("pit_chase_phase", "raid_pit")
@phase("pit_boss_phase", "raid_pit")
@phase("pit_scan_phase", "raid_pit")
@phase("throne_secret_phase", "raid_pit")
@phase("throne_chest_phase", "raid_pit")
@phase("buffer_phase", "raid_pit")

mission_paradox_mission1 goto_baby_ruins_phase
mission_paradox_mission2 goto_bridge_phase
mission_paradox_mission3 bridge_phase
mission_paradox_mission4 goto_pit_phase
mission_paradox_mission5 pit_chase_phase
mission_paradox_mission6 pit_boss_phase
mission_paradox_mission7 pit_scan_phase
mission_paradox_mission8 throne_secret_phase
mission_paradox_mission9 throne_chest_phase
mission_paradox_mission10 buffer_phase

static_array<object, 3> memory_objects
sequence memory_a_sequence
sequence memory_b_sequence
sequence memory_c_sequence
bool found_all = false
bool scanned = false
sequence dialog_11_sequence  # recorded sequences
sequence dialog_110_sequence  # recorded sequences
sequence dialog_130_sequence  # recorded sequences
encounter_handle bundle_f9440ab9  # recorded sequences
sequence dialog_80_sequence  # recorded sequences
sequence dialog_00_sequence  # recorded sequences

@startup()
script ss_mission_paradox():
    print("script startup")
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.pregame)

# Praedyth's three Ghosts, in the Daily Heroic (activity 260) only. They have to be found in their order (Kotaku, Gameranx and
# mein-MMO, October 2015), so each lies out once the one before it is taken: ours.
@startup()
script sc_memories():
    if memory_objects[0].is_activity(260):
        for i in range(0, 3):
            memory_objects[i].create()
            memory_objects[i].enable_all_players()
            sleep_until(memory_objects[i].is_active())
            memory_objects[i].delete_object()
            sleep(1)
            if i == 0:
                memory_a_sequence.cue_start()
            if i == 1:
                memory_b_sequence.cue_start()
            if i == 2:
                memory_c_sequence.cue_start()
        found_all = true

def ghosts_found():
    return found_all

# Whoever scans the remains first ends the mission there
def remains_scanned():
    scanned = true

def secret_open():
    return memory_objects[0].is_activity(260) and not scanned

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(c_player_script_utilities.all_players_are_ready())
    dialog_11_sequence.cue_start()
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0x36f21793", "music", "0x1")

@startup()
script seq_cue_2():
    sleep_until(bundle_f9440ab9.sniper_squad.area_entered())
    sleep(0.7)
    dialog_80_sequence.cue_start()

@startup()
script seq_cue_3():
    sleep_until(dialog_11_sequence.is_done())
    sleep(1.6)
    dialog_00_sequence.cue_start()
# end of recorded sequences
