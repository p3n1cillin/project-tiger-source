# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_hound\mission_hound\bundle_ed59edab.es
#
# The voice lines: the bundle 0xed59edab, served in every slice set (no name found for it). There
# is no recording of this mission. Known: the rows, their numbers and lengths, what each line says
# (the content's own subtitles), and the order and occasions in two published transcripts of the
# original (destinypedia and Ishtar Collective, The Plaguelands). Inferred from these: the moment
# each line is given here. Ours: the second between two lines, and that a line whose moment has
# gone by is left out. Where a trigger's number and both transcripts disagree (_030_020, _040_035)
# the transcripts are followed. Nothing in the mission waits on a line. Not written:
# cdm_hou_010_020, _040_010, _040_015, _040_020, _040_030 and _060_015 (no speech in the content),
# _070_020 and _070_030 (the tank wakes the guns again and that is stopped: our fight has no such
# step).

@activity_bundle(0xed59edab)
sequence cdm_hou_010_010_loading_sequence
sequence cdm_hou_020_010_boots_sequence
sequence cdm_hou_010_030_goscan_sequence
sequence cdm_hou_010_040_splicer_sequence
sequence cdm_hou_030_010_welderspace_sequence
sequence cdm_hou_030_030_sensorgrid_sequence
sequence cdm_hou_030_020_transition_sequence
sequence cdm_hou_040_040_greydown_sequence
sequence cdm_hou_030_025_virus_sequence
sequence cdm_hou_050_010_generators_sequence
sequence cdm_hou_050_020_1gendown_sequence
sequence cdm_hou_050_030_shielddown_sequence
sequence cdm_hou_040_035_beachhead_sequence
sequence cdm_hou_060_010_killdregs_sequence
sequence cdm_hou_060_020_1gundown_sequence
sequence cdm_hou_060_030_2gunsdown_sequence
sequence cdm_hou_060_040_3gunsdown_sequence
sequence cdm_hou_070_010_tankintro_sequence
sequence cdm_hou_070_040_tankdead_sequence
trigger_volume dialogue_hound_030_010_trigger_volume
player_trigger dialogue_hound_030_010_player_trigger bind(dialogue_hound_030_010_trigger_volume)
trigger_volume dialogue_hound_bluff_ext_trigger_volume
player_trigger dialogue_hound_bluff_ext_player_trigger bind(dialogue_hound_bluff_ext_trigger_volume)
trigger_volume dialogue_hound_bluff_030_25_trigger_volume
player_trigger dialogue_hound_bluff_030_25_player_trigger bind(dialogue_hound_bluff_030_25_trigger_volume)
trigger_volume dialogue_hound_bunker_060_010_trigger_volume
player_trigger dialogue_hound_bunker_060_010_player_trigger bind(dialogue_hound_bunker_060_010_trigger_volume)
int moment = 0

# How far the mission is. It never goes back.
#   0  the loading screen
#   1  the party has landed
#   2  before the dead Vandal (hound_10_30_dialogue)
#   3  a Ghost has scanned it
#   4  the way into the foundry (dialogue_hound_030_010)
#   5  in the foundry (hound_foundry_start_encounter)
#   6  the foundry is clear
#   7  out on the bluff (dialogue_hound_bluff_ext)
#   8  farther along it (dialogue_hound_bluff_030_25)
#   9  before the shield (bunker_dialogue_50_10)
#  10  one generator is gone
#  11  both are, the shield is open
#  12  up at the guns (dialogue_hound_bunker_060_010)
#  13  one gun is silent
#  14  two are
#  15  all three are
#  16  the tank comes
#  17  the tank is dead
def reach(n):
    if n > moment:
        moment = n

# Waits for the moment `first`, says the line and waits for its end. Once the mission is past `last` the line is left out.
def say(line, first, last):
    sleep_until(moment >= first)
    if moment <= last:
        line.cue_start()
        sleep_until_timeout(line.is_done(), 40)  # longer than any line
        sleep(1)

# The same for a row of several remarks. They lie in a block of a class of its own (0x80800850), are other ways to say the same, and
# the transcripts have one of them: so the game says one (inferred). The row has no length to wait for. The stop is ours: nothing
# goes on or repeats, whatever the row does.
def say_one(line, first, last, longest):
    sleep_until(moment >= first)
    if moment <= last:
        line.cue_start()
        sleep(longest + 1)
        line.cue_stop()

@startup()
script sc_voice():
    say(cdm_hou_010_010_loading_sequence, 0, 0)       # by its name
    say(cdm_hou_020_010_boots_sequence, 1, 1)
    say(cdm_hou_010_030_goscan_sequence, 2, 2)
    say(cdm_hou_010_040_splicer_sequence, 3, 3)
    say(cdm_hou_030_010_welderspace_sequence, 4, 5)
    say(cdm_hou_030_030_sensorgrid_sequence, 5, 5)
    say(cdm_hou_030_020_transition_sequence, 6, 6)
    say(cdm_hou_040_040_greydown_sequence, 7, 8)
    say_one(cdm_hou_030_025_virus_sequence, 8, 8, 9)  # one of three remarks on SIVA
    say(cdm_hou_050_010_generators_sequence, 9, 9)
    say(cdm_hou_050_020_1gendown_sequence, 10, 10)
    say(cdm_hou_050_030_shielddown_sequence, 11, 11)
    say(cdm_hou_040_035_beachhead_sequence, 11, 11)   # on the way up
    say(cdm_hou_060_010_killdregs_sequence, 12, 12)
    say(cdm_hou_060_020_1gundown_sequence, 13, 13)
    say(cdm_hou_060_030_2gunsdown_sequence, 14, 14)
    say(cdm_hou_060_040_3gunsdown_sequence, 15, 16)
    say(cdm_hou_070_010_tankintro_sequence, 16, 16)
    say(cdm_hou_070_040_tankdead_sequence, 17, 17)
