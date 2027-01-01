# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_memory\mission_memory.es
#
# A Khvostov Rising (world mission_memory; activity 458). The root starts nothing of its own: it
# declares the five phase rows of its bundle (named mission_memory: the FNV-1 of that name is the
# bundle's group id) in the order they are played, and each phase is the mission file beside it.
# Authored for this project from the rows of the content export. There is no live capture of this
# world (no run of the live capture, Xbox 360, build 51539, exists for it): the order of its
# phases, objectives and slices is inferred from the row names (the phase rows are hinthangar,
# hintgraveyard, hintbreach, combatbreach and hinthighway, the order is ours, read from the names
# and the mission's story order, and is not the export's row order (the export lists
# hintgraveyard, combatbreach, hinthangar, hinthighway, hintbreach), and the bundles of four
# regions (hangar, graveyard, breach and highway) are served in slice sets of those names); the
# way to confirm it is a lab run. Every start slice, objective order and squad assignment here is
# ours or inferred.. It is not Bungie's script (see the README beside the scripts). The bundle
# lists the phases in no order. There is no end phase row: the last phase completes the activity.
# The mission's dialogue and music sequences and checkpoints are not written.
#
#   mission_memory_mission1.esp  phase_hinthangar         the hangar (the start)
#   mission_memory_mission2.esp  phase_hintgraveyard      the graveyard, chase the captain
#   mission_memory_mission3.esp  phase_hintbreach         the breach, the fake boss
#   mission_memory_mission4.esp  phase_combatbreach       the ambush and the stash
#   mission_memory_mission5.esp  phase_hinthighway        the highway, storm the ketch, the rail (inferred last)
#
# The encounters are the mission's own bundles, one per region (the hangar's is served in slice
# set 80, the graveyard's in 56, the breach's in 16 and the highway's in 88; no other world serves
# any of them); no name was found for any, so each is a file named for its group id. Which phase
# and objective a squad belongs to is ours (inferred from the row names; see the README). The
# music bundle (0xf0e87875) and the bundles the world's other slice sets serve are not written.

@activity_bundle("mission_memory")
# The regions are the slice sets' own (FNV-1 of the name equals the region hash: hangar is slice
# set 80, graveyard 56, breach 16 and highway 88). The world has 26 slice sets: the others are
# served by none of the phases and are not written. The first phase starts in hangar, the region
# of the first phase in the order we read from the names (inferred; not the export's row order);
# combatbreach is placed in breach (inferred: its rows are the breach's triggers, a volume named
# breach_treasure and a stash). The world table's start (slice set 0, a stand-in) is not changed
# here, see the README.
# slices: inferred from the row names (no capture); test targets, not constants
@activity("mission_memory")
@start_slice("hangar", "phase_hinthangar")
@phase("phase_hinthangar", "hangar")
@phase("phase_hintgraveyard", "graveyard")
@phase("phase_hintbreach", "breach")
@phase("phase_combatbreach", "breach")
@phase("phase_hinthighway", "highway")

mission_memory_mission1 phase_hinthangar
mission_memory_mission2 phase_hintgraveyard
mission_memory_mission3 phase_hintbreach
mission_memory_mission4 phase_combatbreach
mission_memory_mission5 phase_hinthighway

int moment = 0

@startup()
script ss_mission_memory():
    print("script startup")
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.pregame)

# The voice lines, which are rows of the phases. Known: the rows, their lengths, what each line says (the content's own subtitles), and
# the order and occasions in a published transcript of the original (destinypedia, A Khvostov Rising). Inferred: the moment each line
# is given here. Ours: the second between two lines, and that a line whose moment has gone by is left out. Nothing in the mission
# waits on a line. All of them are written.
# How far the mission is. It never goes back.
#   1  the party is in the hangar
#   2  the Ghost has scanned it
#   3  in the graveyard
#   4  the Ghost has scanned it
#   5  the captain comes
#   6  he is beaten there
#   7  in the Breach
#   8  the Ghost has scanned the cloud
#   9  in the room farther on (pt_breach_room)
#  10  at the bars (pt_breach_bosstrigger)
#  11  the stash is reached
#  12  out on the highway
#  13  the Ketch is taken
#  14  at its rail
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
    say(phase_hinthangar.s_boots_on_ground, 1, 1)       # the first ship they took from here
    say(phase_hinthangar.s_pulse_hangar, 2, 2)          # no pin here
    say(phase_hintgraveyard.s_long_time_looking, 3, 3)  # their first day
    say(phase_hintgraveyard.s_pulse_graveyard, 4, 5)    # a captain has it
    say(phase_hintgraveyard.s_boss_warning, 5, 5)       # how strong he is
    say(phase_hintgraveyard.s_chase_complete, 6, 7)     # he got away, his trail did not
    say(phase_hintbreach.s_cloud_prompt, 7, 7)          # to the cloud
    say(phase_hintbreach.s_tracking_chatter, 8, 8)      # it is his trail
    say(phase_hintbreach.s_breach_room, 9, 9)           # this room again, and he is near
    say(phase_hintbreach.s_boss_found, 10, 10)          # there he is, shielded
    say(phase_combatbreach.s_ambush_complete, 11, 12)   # the pin fits; the Iron Temple hears of it
    say(phase_hinthighway.s_fragile_wall, 12, 12)       # a lucky day
    say(phase_hinthighway.s_phase_complete, 13, 14)     # a view, over there
    say(phase_hinthighway.s_rail_lean_start, 14, 14)    # what a Ghost is born with
    say(phase_hinthighway.s_rail_lean_mid, 14, 14)
    say(phase_hinthighway.s_rail_lean_end, 14, 14)
    say(phase_hinthighway.s_thankyou, 14, 14)           # in no transcript we read: by its first word

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(c_player_script_utilities.all_players_are_ready())
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xf0e87875", "music", "0x1")
# end of recorded sequences
