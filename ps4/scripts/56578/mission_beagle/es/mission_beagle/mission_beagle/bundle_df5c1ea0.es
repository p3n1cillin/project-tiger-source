# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_beagle\mission_beagle\bundle_df5c1ea0.es
#
# The voice lines: the bundle 0xdf5c1ea0, served in every slice set (no name found for it). There
# is no recording of this mission. Known: the rows, their numbers and lengths, what each line says
# (the content's own subtitles), and the order and occasions in two published transcripts of the
# original (destinypedia and Ishtar Collective, The Walls Come Down). Inferred from these: the
# moment each line is given here. Ours: the second between two lines, and that a line whose moment
# has gone by is left out. The line on the cut metal is in neither transcript: it is given to the
# rocketyard's welder area by that trigger's name. Nothing in the mission waits on a line. Not
# written: seq_bea_030_10, _030_20, _040_30 and _050_30 (no sound in the content), _040_50 (no
# speech in it), _040_40 (no subtitle, in neither transcript: nothing says when).

@activity_bundle(0xdf5c1ea0)
sequence seq_bea_020_10
sequence seq_m0_018_gho
sequence seq_bea_020_20
sequence seq_bea_050_10
sequence seq_bea_040_10
sequence seq_bea_040_20
sequence seq_bea_050_20
sequence seq_bea_050_40
sequence seq_bea_060_10
sequence seq_bea_060_20
sequence seq_bea_060_25
sequence seq_bea_060_27
sequence seq_bea_060_30
sequence seq_bea_060_35
sequence seq_bea_060_40
int moment = 0

# How far the mission is. It never goes back.
#   1  the party has landed
#   2  the wall comes near (pt_approach_wall)
#   3  at the way into the wall (pt_dialog), or already in the breach
#   4  through the breach (pt_audio_fallen)
#   5  the graveyard
#   6  the pattern is scanned
#   7  the Hive ships come
#   8  in the rocketyard (pt_welderarea)
#   9  the Hive are dead
#  10  the sensor grid is scanned
#  11  the Splicers come
#  12  the Splicers are dead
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
    say(seq_bea_020_10, 1, 3)           # the Ketch and the hole in the wall
    say(seq_m0_018_gho, 2, 3)           # through that wall
    say(seq_bea_020_20, 3, 3)           # the size of the force
    say(seq_bea_050_10, 4, 4)           # Fallen, but not the one they look for
    say(seq_bea_040_10, 5, 5)           # the pattern: a closer look
    say(seq_bea_040_20, 6, 7)           # what it is
    say(seq_bea_050_20, 7, 7)           # the Hive
    say(seq_bea_050_40, 8, 8)           # the cuts in the metal
    say(seq_bea_060_10, 9, 9)           # the grid is silent, there is a station
    say(seq_bea_060_20, 10, 11)         # past repair
    say(seq_bea_060_25, 10, 11)         # its logs will do
    say(seq_bea_060_27, 11, 11)         # something comes
    say(seq_bea_060_30, 11, 11)         # these are different
    say_one(seq_bea_060_35, 11, 11, 5)  # one of three remarks on them
    say(seq_bea_060_40, 12, 12)         # the logs are saved, on to the temple
