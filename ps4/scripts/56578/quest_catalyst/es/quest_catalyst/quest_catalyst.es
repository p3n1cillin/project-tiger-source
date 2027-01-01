# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\quest_catalyst\quest_catalyst.es
#
# Entropy's Pinnacle (227, 228, 535). The way is destinypedia's (Entropy's Pinnacle): the juncture
# with its lift, the spire, the Echo of Oryx. Which rows belong to which step and the order of the
# waves are ours, inferred from the names and the slice membership.
#
#   quest_catalyst_mission1.esp  complex_phase                the way to the juncture (the start)
#   quest_catalyst_mission2.esp  lower_tower_phase            the juncture: the Taken hold the lift
#   quest_catalyst_mission3.esp  tower_blocks_phase           the climb over the vanishing platforms
#   quest_catalyst_mission4.esp  tower_platform_phase         destroy the Taken on the platforms
#   quest_catalyst_mission5.esp  tower_boss_phase             destroy the Echo, the end
#
# Entropy's Pinnacle (227, 228, 535). The way is destinypedia's (Entropy's Pinnacle): the juncture
# with its lift, the spire, the Echo of Oryx. Which rows belong to which step and the order of the
# waves are ours, inferred from the names and the slice membership.

@activity_bundle("quest_catalyst")
# The region hashes and the start slice are the world table's: slice set 24 is the start,
# lower_tower is 96 and tower 192.
@activity("quest_catalyst")
@start_slice(0x8e80d8be, "complex_phase")
@phase("complex_phase", 0x8e80d8be)
@phase("lower_tower_phase", "lower_tower")
@phase("tower_blocks_phase", "tower")
@phase("tower_platform_phase", "tower")
@phase("tower_boss_phase", "tower")

quest_catalyst_mission1 complex_phase
quest_catalyst_mission2 lower_tower_phase
quest_catalyst_mission3 tower_blocks_phase
quest_catalyst_mission4 tower_platform_phase
quest_catalyst_mission5 tower_boss_phase
sequence dialog_20_10_sequence  # recorded sequences
sequence dialog_20_20_sequence  # recorded sequences
encounter_handle bundle_588daa41  # recorded sequences
sequence dialog_20_30_sequence  # recorded sequences
encounter_handle bundle_c6348bb7  # recorded sequences
sequence dialog_20_40_sequence  # recorded sequences
sequence dialog_30_10_sequence  # recorded sequences

@startup()
script ss_quest_catalyst():
    print("script startup")
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.pregame)

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(c_player_script_utilities.all_players_are_ready())
    sleep(2.9)
    dialog_20_10_sequence.cue_start()
    dialog_20_20_sequence.cue_start()

@startup()
script seq_cue_2():
    sleep_until(bundle_588daa41.wave_1_sniper_squad.area_entered())
    sleep(1.2)
    dialog_20_30_sequence.cue_start()

@startup()
script seq_cue_3():
    sleep_until(bundle_c6348bb7.mid_squad.was_reported_alive())
    sleep_until(bundle_c6348bb7.mid_squad.alive_count() == 0)
    sleep(1)
    dialog_20_40_sequence.cue_start()

@startup()
script seq_cue_4():
    sleep_until(c_player_script_utilities.all_players_are_ready())
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xab4edcdd", "music", "0x1")
# end of recorded sequences
