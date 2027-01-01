# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_fireworks\mission_fireworks.es
#
# Beauty in Delivery (world mission_fireworks; activity 460). The root starts nothing of its own:
# it declares the three phase rows of its bundle (named mission_fireworks: the FNV-1 of that name
# is the bundle's group id) in the order they are played, and each phase is the mission file
# beside it. Authored for this project from the rows of the content export. There is no live
# capture of this world (no run of the live capture, Xbox 360, build 51539, exists for it): the
# order of its phases, objectives and slices is inferred from the row names (the phases are
# approach, defend and finale, and the objectives are approach, locate, defend, gjallarhorn and
# finale); the way to confirm it is a lab run. Every start slice, objective order and squad
# assignment here is ours or inferred.. It is not Bungie's script (see the README beside the
# scripts). The bundle lists the phases in no order. The mission's checkpoints are not written.
#
#   mission_fireworks_mission1.esp  phase_approach approach the hill (the start)
#   mission_fireworks_mission2.esp  phase_defend   locate the hill, defend it
#   mission_fireworks_mission3.esp  phase_finale   Gjallarhorn, the finale, the end (inferred last)
#
# The encounter is the mission's own bundle (0x5a332d63, served in the world's one slice set); no
# name was found for it, so it is a file named for its group id. Which phase and objective a squad
# belongs to is ours (inferred from the row names; see the README).

@activity_bundle("mission_fireworks")
# The world has one slice set (0) and so one region, pvp_cosmobattle (the FNV-1 of that name
# equals the region hash). Every phase is in it.
# slices: inferred from the row names (no capture); test targets, not constants
@activity("mission_fireworks")
@start_slice("pvp_cosmobattle", "phase_approach")
@phase("phase_approach", "pvp_cosmobattle")
@phase("phase_defend", "pvp_cosmobattle")
@phase("phase_finale", "pvp_cosmobattle")

mission_fireworks_mission1 phase_approach
mission_fireworks_mission2 phase_defend
mission_fireworks_mission3 phase_finale

int moment = 0

@startup()
script ss_mission_fireworks():
    print("script startup")
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.pregame)

# The voice lines, which are rows of the phases. Known: the rows, their lengths, what each line says (the content's own subtitles), and
# the order and occasions in a published transcript of the original (destinypedia, Beauty in Delivery). Inferred: the moment each line
# is given here. Ours: the second between two lines, and that a line whose moment has gone by is left out. Nothing in the mission
# waits on a line. All of them are written.
# How far the mission is. It never goes back.
#   1  the party has landed
#   2  the Ghost is at the parts
#   3  the second of the four waves
#   4  the third
#   5  the last
#   6  they are beaten
#   7  the weapon is taken
#   8  the gap is clear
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
    say(phase_approach.s_boots_on_ground, 1, 1)  # where the last parts are
    say(phase_defend.s_defend_warning, 2, 3)     # it needs time
    say(phase_defend.s_defend_start, 2, 3)       # an Iron Lord does not fall
    say(phase_defend.s_defend_progress1, 3, 4)   # keep them out
    say(phase_defend.s_defend_progress2, 4, 5)   # so many
    say(phase_defend.s_defend_progress3, 5, 5)   # so loud
    say(phase_defend.s_defend_complete, 6, 6)    # it is done
    say(phase_finale.s_weapon_pickup, 7, 7)      # use it
    say(phase_finale.s_mission_complete, 8, 8)   # a fitting title, and back to the Iron Temple

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(c_player_script_utilities.all_players_are_ready())
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0x331a99c2", "music", "0x1")
# end of recorded sequences
