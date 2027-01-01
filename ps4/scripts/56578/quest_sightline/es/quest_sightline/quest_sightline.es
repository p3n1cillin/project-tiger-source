# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\quest_sightline\quest_sightline.es
#
# Kings of Decay (266, 267, 544). The way is destinypedia's (Kings of Decay): Tsugoth in the
# Rocketyard, then the King's Watch command centre and the Echo of Oryx. Which rows belong to
# which step and the order of the waves are ours, inferred from the names and the slice
# membership.
#
#   quest_sightline_mission1.esp  rocketyard_phase             kill Tsugoth (the start)
#   quest_sightline_mission2.esp  command_entrance_phase       track the Taken signal
#   quest_sightline_mission3.esp  command_lookout_phase        destroy the Taken and the Echo, the end
#
# Kings of Decay (266, 267, 544). The way is destinypedia's (Kings of Decay): Tsugoth in the
# Rocketyard, then the King's Watch command centre and the Echo of Oryx. Which rows belong to
# which step and the order of the waves are ours, inferred from the names and the slice
# membership.

@activity_bundle("quest_sightline")
# The region hashes and the start slice are the world table's: rocketyard is slice set 160,
# command 32.
@activity("quest_sightline")
@start_slice("rocketyard", "rocketyard_phase")
@phase("rocketyard_phase", "rocketyard")
@phase("command_entrance_phase", "rocketyard")
@phase("command_lookout_phase", "command")

quest_sightline_mission1 rocketyard_phase
quest_sightline_mission2 command_entrance_phase
quest_sightline_mission3 command_lookout_phase
sequence dialog_20_10_sequence  # recorded sequences
sequence dialog_20_15_sequence  # recorded sequences
sequence dialog_30_10_sequence  # recorded sequences

@startup()
script ss_quest_sightline():
    print("script startup")
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.pregame)

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(c_player_script_utilities.all_players_are_ready())
    sleep(2.9)
    dialog_20_10_sequence.cue_start()

@startup()
script seq_cue_2():
    sleep_until(c_player_script_utilities.all_players_are_ready())
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xc5052fd1", "music", "0x1")
# end of recorded sequences
