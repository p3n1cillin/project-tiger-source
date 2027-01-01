# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_rook\mission_rook.es
#
# Pretender to the Throne (339). The way is destinypedia's (Pretender to the Throne): from the
# Mausoleum to the Founts, the Taken there, then Malok, who gets away. That Malok comes once the
# first group is dead, and the other groups during his fight, is what footage of the original
# shows (one run). Which rows those groups are and what calls the second and the third are ours,
# inferred from the names. All eight of the dialogue bundle's lines play now: four at their
# recorded cues (tools/strike-gen/sequences.tsv), four as helpers the block's phase calls (the two
# nudges of the fight and two on Malok's music).
#
#   mission_rook_mission1.esp  phase_rook_goto_block        investigate the Taken threat (the start)
#   mission_rook_mission2.esp  phase_block_malok            eliminate the Taken, subdue Malok
#   mission_rook_mission3.esp  phase_block_post_boss        Malok is gone, the end
#
# Pretender to the Throne (339). The way is destinypedia's (Pretender to the Throne): from the
# Mausoleum to the Founts, the Taken there, then Malok, who gets away. That Malok comes once the
# first group is dead, and the other groups during his fight, is what footage of the original
# shows (one run). Which rows those groups are and what calls the second and the third are ours,
# inferred from the names. All eight of the dialogue bundle's lines play now: four at their
# recorded cues (tools/strike-gen/sequences.tsv), four as helpers the block's phase calls (the two
# nudges of the fight and two on Malok's music).

@activity_bundle("mission_rook")
# The region hashes and the start slice are the world table's: slice set 152 is the start, block
# is 0.
@activity("mission_rook")
@start_slice(0x7db16db9, "phase_rook_goto_block")
@phase("phase_rook_goto_block", 0x7db16db9)
@phase("phase_block_malok", "block")
@phase("phase_block_post_boss", "block")

mission_rook_mission1 phase_rook_goto_block
mission_rook_mission2 phase_block_malok
mission_rook_mission3 phase_block_post_boss
encounter_handle bundle_e4fea749  # recorded sequences

@startup()
script ss_mission_rook():
    print("script startup")
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.pregame)

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(c_player_script_utilities.all_players_are_ready())
    bundle_e4fea749.seq_hsm_rok_010_20.cue_start()
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xe4fea749", "music", "0x1")

@startup()
script seq_cue_2():
    sleep_until(c_lifetime_script_utilities.get_lifetime_sensor().is_over())
    bundle_e4fea749.seq_hsm_rok_010_90.cue_start()
# end of recorded sequences
