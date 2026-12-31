# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_mutt\mission_mutt\bundle_ebf366f3.es
#
# The voice lines: the bundle 0xebf366f3, served in every slice set (no name found for it). There
# is no recording of this mission. Known: the rows, their numbers and lengths, what each line says
# (the content's own subtitles), and the order and occasions in two published transcripts of the
# original (destinypedia and Ishtar Collective, The Iron Tomb). Inferred from these: the moment
# each line is given here. Ours: the second between two lines, and that a line whose moment has
# gone by is left out. The bundle has a volume for many of its lines
# (cdm_mut_<number>_filter_volume), which nothing reports: they agree with the places of our
# steps. Nothing in the mission waits on a line. Not written: cdm_mut_040_016 and _040_019 (in
# neither transcript: other ways to say what _040_014 says, and a warning), _040_020 and _040_021
# (no subtitle, in neither transcript), _070_020, _070_100, _070_110 and _070_120 (no speech in
# the content), _070_050 and _070_140 (no speech and no length).

@activity_bundle(0xebf366f3)
sequence cdm_mut_010_010_sequence
sequence cdm_mut_020_010_sequence
sequence cdm_mut_030_010_sequence
sequence cdm_mut_040_010_sequence
sequence cdm_mut_040_014_sequence
sequence cdm_mut_040_013_sequence
sequence cdm_mut_040_030_sequence
sequence cdm_mut_050_010_sequence
sequence cdm_mut_050_020_sequence
sequence cdm_mut_060_010_sequence
sequence cdm_mut_060_025_sequence
sequence cdm_mut_060_020_sequence
sequence cdm_mut_060_030_sequence
sequence cdm_mut_060_035_sequence
sequence cdm_mut_060_037_sequence
sequence cdm_mut_070_010_sequence
sequence cdm_mut_070_040_sequence
sequence cdm_mut_070_051_sequence
sequence cdm_mut_070_070_sequence
sequence cdm_mut_070_090_sequence
sequence cdm_mut_070_135_sequence
sequence cdm_mut_070_150_sequence
sequence cdm_mut_070_160_sequence
trigger_volume cdm_mut_040_010_start_volume
player_trigger cdm_mut_040_010_start_trigger bind(cdm_mut_040_010_start_volume)
int moment = 0
bool speaking = false

# How far the mission is. It never goes back.
#   0  the loading screen
#   1  the party has landed
#   2  at the ship (cdm_mut_040_010_start_trigger)
#   3  in the engine room (engines_fallen_spawn_trigger)
#   4  one cell is in
#   5  both are
#   6  off to the fortress
#   7  the tower goes up (tower_explosion_fx_start_trigger)
#   8  the pit
#   9  the tomb's ducts
#  10  they are clear
#  11  a Ghost has scanned the monitor
#  12  down the shaft
#  13  the last hallway (seraph_giant_door2_trigger)
#  14  the chamber
#  15  a Ghost has scanned the replicator
#  16  an axe is taken, the first Iron Lord comes
#  17  the Iron Lords are dead
#  18  the destruct is started
#  19  out
def reach(n):
    if n > moment:
        moment = n

# Waits for the moment `first`, says the line and waits for its end. Once the mission is past `last` the line is left out.
def say(line, first, last):
    speaking = moment >= first
    sleep_until(moment >= first)
    speaking = true
    if moment <= last:
        line.cue_start()
        sleep_until_timeout(line.is_done(), 40)  # longer than any line
        sleep(1)

def quiet():
    return not speaking

@startup()
script sc_voice():
    say(cdm_mut_010_010_sequence, 0, 0)    # both transcripts have it on the loading screen
    say(cdm_mut_020_010_sequence, 1, 1)
    say(cdm_mut_030_010_sequence, 1, 1)    # on the way to the ship
    say(cdm_mut_040_010_sequence, 2, 2)
    say(cdm_mut_040_014_sequence, 3, 3)
    say(cdm_mut_040_013_sequence, 4, 4)
    say(cdm_mut_040_030_sequence, 5, 6)
    say(cdm_mut_050_010_sequence, 6, 6)
    say(cdm_mut_050_020_sequence, 7, 7)
    say(cdm_mut_060_010_sequence, 8, 9)
    say(cdm_mut_060_025_sequence, 9, 9)
    say(cdm_mut_060_020_sequence, 10, 10)
    say(cdm_mut_060_030_sequence, 11, 11)
    say(cdm_mut_060_035_sequence, 12, 12)
    say(cdm_mut_060_037_sequence, 12, 12)
    say(cdm_mut_070_010_sequence, 13, 13)
    say(cdm_mut_070_040_sequence, 14, 14)
    say(cdm_mut_070_051_sequence, 15, 15)
    say(cdm_mut_070_070_sequence, 15, 15)  # one of the dead is taken from the ceiling
    say(cdm_mut_070_090_sequence, 16, 16)
    say(cdm_mut_070_135_sequence, 17, 17)
    say(cdm_mut_070_150_sequence, 18, 18)
    say(cdm_mut_070_160_sequence, 19, 19)
