# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_pitbull\mission_pitbull\bundle_3c1908b9.es
#
# The voice lines: the bundle 0x3c1908b9, served in every slice set (no name found for it). There
# is no recording of this mission. Known: the rows, their numbers and lengths, what each line says
# (the content's own subtitles), and the order and occasions in two published transcripts of the
# original (destinypedia and Ishtar Collective, Download Complete). Inferred from these: the
# moment each line is given here. Ours: the second between two lines, and that a line whose moment
# has gone by is left out. Line _040_011 has its volume at the shaft's door and is in neither
# transcript: it is given to a party that waits there (ours). Nothing in the mission waits on a
# line. All of them are written.

@activity_bundle(0x3c1908b9)
sequence msm_pit_010_010_sequence
sequence msm_pit_020_010_sequence
sequence msm_pit_030_010_sequence
sequence msm_pit_030_015_sequence
sequence msm_pit_030_030_sequence
sequence msm_pit_040_010_sequence
sequence msm_pit_040_013_sequence
sequence msm_pit_040_011_sequence
sequence msm_pit_040_012_sequence
sequence msm_pit_040_020_sequence
sequence msm_pit_040_030_sequence
sequence msm_pit_040_040_sequence
sequence msm_pit_040_050_sequence
int moment = 0

# How far the mission is. It never goes back.
#   0  the loading screen
#   1  the party has landed
#   2  at the way in (dialog_030_010_start_trigger), or already in the penthouse
#   3  the room of the terminal
#   4  the terminal is used
#   5  on the way down
#   6  the hall above the shaft
#   7  its door has been open for 10 s, and nobody has jumped
#   8  at the bottom of the shaft
#   9  the hall below is clear, the archive stands there
#  10  a Ghost has scanned it
#  11  the Cabal are dead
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
    say(msm_pit_010_010_sequence, 0, 0)         # both transcripts have it on the loading screen
    say(msm_pit_020_010_sequence, 1, 1)
    say(msm_pit_030_010_sequence, 2, 2)
    say(msm_pit_030_015_sequence, 3, 3)
    say(msm_pit_030_030_sequence, 4, 5)
    say(msm_pit_040_010_sequence, 5, 6)
    say(msm_pit_040_013_sequence, 6, 6)
    say_one(msm_pit_040_011_sequence, 7, 7, 3)  # one of two ways to say: jump
    say(msm_pit_040_012_sequence, 8, 8)
    say(msm_pit_040_020_sequence, 9, 9)
    say(msm_pit_040_030_sequence, 10, 10)
    say(msm_pit_040_040_sequence, 10, 10)       # right after: the Cabal are there
    say(msm_pit_040_050_sequence, 11, 11)
