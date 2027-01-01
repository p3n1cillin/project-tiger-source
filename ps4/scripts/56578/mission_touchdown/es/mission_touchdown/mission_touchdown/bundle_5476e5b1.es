# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_touchdown\mission_touchdown\bundle_5476e5b1.es
#
# The voice lines: the bundle 0x5476e5b1, served in every slice set (no name found for it). Known:
# the rows, their numbers and lengths, what each line says (the content's own subtitles), and the
# order and occasions in two published transcripts of the original (destinypedia and Ishtar
# Collective, The Dreadnaught). Recorded, one run (sequences.tsv): the moments, where they agree
# with the transcripts. Inferred from the transcripts: that the lines on the channels go by how
# many are down, that the ammo comes as the ship has drawn the tank's fire, and that the thanks
# for the victory follow the tank's fall (that run has these two as squads of the last fight
# fall). Ours: the second between two lines, and that a line whose moment has gone by is left out.
# Nothing in the mission waits on a line. Not written: tch0050 and tch0180 (in neither transcript:
# nothing says when), tch0083 and tch0085 (the scene at the portal, which is not written), tch0040
# (no sound in the content); tch0030, tch0064 and tch0066 have no speech and keep their recorded
# cues.

@activity_bundle(0x5476e5b1)
sequence tch0010_ghost_dialogue
sequence tch0020_ghost_dialogue
sequence tch0023_ghost_dialogue
sequence tch0025_ghost_dialogue
sequence tch0015_ghost_dialogue
sequence tch0060_ghost_dialogue
sequence tch0070_ghost_dialogue
sequence tch0080_ghost_dialogue
sequence tch0100_ghost_dialogue
sequence tch0101_ghost_dialogue
sequence tch0120_ghost_dialogue
sequence tch0135_ghost_dialogue
sequence tch0140_ghost_dialogue
sequence tch0153_ghost_dialogue
sequence tch0170_ghost_dialogue
sequence tch0175_ghost_dialogue
int moment = 0
sequence tch0030_ghost_dialogue  # recorded sequences
sequence tch0064_ghost_dialogue  # recorded sequences
sequence tch0066_ghost_dialogue  # recorded sequences

# How far the mission is. It never goes back.
#   1  landed
#   2  the light in the hall leaves
#   3  the light at the chasm leaves
#   4  at the chasm: find a path
#   5  across it
#   6  the core in view
#   7  one channel is down
#   8  two are
#   9  all three are
#  10  the shroud is off, the way to the breach is open
#  11  at the Cabal ship
#  12  the link is deployed
#  13  the tank comes
#  14  the ship has drawn its fire
#  15  the tank is down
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

@startup()
script sc_voice():
    say(tch0010_ghost_dialogue, 1, 3)    # inside, find what powers the weapon
    say(tch0020_ghost_dialogue, 2, 3)    # the light: some kind of probe
    say(tch0023_ghost_dialogue, 3, 4)    # the bridge is gone
    say(tch0025_ghost_dialogue, 4, 4)    # let me take a look
    say(tch0015_ghost_dialogue, 5, 5)    # any luck with the weapon
    say(tch0060_ghost_dialogue, 6, 6)    # that energy powers it; there is a shield
    say(tch0070_ghost_dialogue, 7, 7)    # it is down, there are others
    say(tch0080_ghost_dialogue, 8, 8)    # the weapon cycles down, one more
    say(tch0100_ghost_dialogue, 9, 10)   # the weapon is down
    say(tch0101_ghost_dialogue, 10, 10)  # what next
    say(tch0120_ghost_dialogue, 11, 11)  # the Cabal ship
    say(tch0135_ghost_dialogue, 12, 13)  # the link is active
    say(tch0140_ghost_dialogue, 13, 14)  # Cayde, Zavala, and that tank
    say(tch0153_ghost_dialogue, 14, 14)  # ammo from the ship
    say(tch0170_ghost_dialogue, 15, 15)  # a Vanguard victory
    say(tch0175_ghost_dialogue, 15, 15)  # a bad idea that worked
