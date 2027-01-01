# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_marathon_hunter\mission_marathon_hunter\bundle_f6c84b0c.es
#
# The voice lines: the bundle 0xf6c84b0c, served in every slice set (no name found for it). There
# is no recording of this mission. Known: the rows, their numbers and lengths, what each line says
# (the content's own subtitles), and the order and occasions in a published transcript of the
# original (destinypedia, A Ranger Found). Inferred from these: the moment each line is given
# here. Ours: the second between two lines, and that a line whose moment has gone by is left out.
# Nothing in the mission waits on a line. Not written: vnm_mah_010_30, which has no speech.

@activity_bundle(0xf6c84b0c)
sequence vnm_mah_010_20
sequence vnm_mah_030_10
sequence vnm_mah_030_20
int moment = 0

# How far the mission is. It never goes back.
#   1  the party is in the Garden
#   2  the bow is claimed
#   3  the Vex are beaten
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
    say(vnm_mah_010_20, 1, 1)  # what Tevis is like
    say(vnm_mah_030_10, 2, 2)  # the bow
    say(vnm_mah_030_20, 3, 3)  # well done, and home
