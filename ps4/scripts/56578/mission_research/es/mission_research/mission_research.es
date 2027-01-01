# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_research\mission_research.es
#
# A Symbol of Honor (world mission_research; activity 459). The root starts nothing of its own: it
# declares the four phase rows of its bundle (named mission_research: the FNV-1 of that name is
# the bundle's group id) in the order they are played, and each phase is the mission file beside
# it. Authored for this project from the rows of the content export. There is no live capture of
# this world (no run of the live capture, Xbox 360, build 51539, exists for it): the order of its
# phases, objectives and slices is inferred from the row names (the phases are prep, fight, fight2
# and boss, and their objectives are named console, library, workshop, activate_turrets and
# defend, defuse_bomb1, defuse_bomb2 and boss); the way to confirm it is a lab run. Every start
# slice, objective order and squad assignment here is ours or inferred.. It is not Bungie's script
# (see the README beside the scripts). The bundle lists the phases in no order. The mission's
# checkpoints are not written.
#
#   mission_research_mission1.esp  phase_prep     the preparations: console to defence (the start)
#   mission_research_mission2.esp  phase_fight    defuse the first bomb
#   mission_research_mission3.esp  phase_fight2   defuse the second bomb
#   mission_research_mission4.esp  phase_boss     the boss, the end (inferred last)
#
# The encounter is the mission's own bundle (0xc7ffb218, served in the world's one slice set); no
# name was found for it, so it is a file named for its group id. Which phase and objective a squad
# belongs to is ours (inferred from the row names; see the README).

@activity_bundle("mission_research")
# The world has one slice set (0) and so one region, pvp_city_battleground (the FNV-1 of that name
# equals the region hash). Every phase is in it.
# slices: inferred from the row names (no capture); test targets, not constants
@activity("mission_research")
@start_slice("pvp_city_battleground", "phase_prep")
@phase("phase_prep", "pvp_city_battleground")
@phase("phase_fight", "pvp_city_battleground")
@phase("phase_fight2", "pvp_city_battleground")
@phase("phase_boss", "pvp_city_battleground")

mission_research_mission1 phase_prep
mission_research_mission2 phase_fight
mission_research_mission3 phase_fight2
mission_research_mission4 phase_boss

int moment = 0

@startup()
script ss_mission_research():
    print("script startup")
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.pregame)

# The voice lines, which are rows of the phases. Known: the rows, their lengths, what each line says (the content's own subtitles), and
# the order and occasions in a published transcript of the original (destinypedia, A Symbol of Honor). Inferred: the moment each line
# is given here. Ours: the second between two lines, and that a line whose moment has gone by is left out. Nothing in the mission
# waits on a line. Not written: s_blueprint2 and s_workshop2, something else found in the same two places: the transcript has neither.
# How far the mission is. It never goes back.
#   1  the party has landed
#   2  the tower's database is scanned
#   3  in the archives
#   4  they are scanned
#   5  the weapons table is scanned, and the alarm sounds
#   6  the turrets are on
#   7  the bombs are there
#   8  at the first
#   9  the Ghost is at it
#  10  and still is, under fire
#  11  the first is done
#  12  the Ghost is at the second
#  13  the second is done
#  14  the captain is dead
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
    say(phase_prep.s_boots_on_ground, 1, 1)     # where to begin
    say(phase_prep.s_billboard_done, 2, 2)      # where the archives and the workshop are
    say(phase_prep.s_boots_walking, 2, 2)       # how many towers are left
    say(phase_prep.s_library_arrival, 3, 4)     # the right place
    say(phase_prep.s_blueprint, 4, 4)           # not this one
    say(phase_prep.s_blueprint3, 4, 4)          # there it is; on to the workshop
    say(phase_prep.s_workshop, 5, 5)            # parts of other launchers
    say(phase_prep.s_workshop3, 5, 5)           # the right parts
    say(phase_prep.s_ambush_start, 5, 5)        # the Fallen are here; the turrets
    say(phase_prep.s_activate_turrets, 6, 6)    # Fallen all around
    say(phase_fight.s_bomb_start, 7, 7)         # two bombs
    say(phase_fight.s_bomb1_prompt, 8, 8)       # at the first
    say(phase_fight.s_bomb1_start, 9, 10)       # it needs time
    say(phase_fight.s_bomb1_progress, 10, 10)   # under fire
    say(phase_fight.s_bomb1_finish, 11, 11)     # one down
    say(phase_fight2.s_bomb2_start, 12, 12)     # the same again
    say(phase_fight2.s_bombs_complete, 13, 13)  # both, and a captain comes
    say(phase_boss.s_boss_dead, 14, 14)         # now it is over
    say(phase_boss.s_mission_complete, 14, 14)  # back to the Iron Temple

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(c_player_script_utilities.all_players_are_ready())
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0x6eddcc47", "music", "0x1")
# end of recorded sequences
