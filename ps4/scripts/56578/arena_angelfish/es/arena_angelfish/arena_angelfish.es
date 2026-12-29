# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\arena_angelfish\arena_angelfish.es
#
# Challenge of the Elders (world arena_angelfish; activities 337 and 338, which the playlists 333
# and 334 list once for every week). The root declares the four phase rows of its bundle
# (arena_angelfish: the FNV-1 of that name is the bundle's group id) in the order of their names,
# and each phase is the mission file beside it: the opening film and three rounds, one boss each.
# The start is the prison region, slice set 8. Authored for this project from the rows of the
# content export; no capture shows this activity. It is not Bungie's script (see the README).

@activity_bundle("arena_angelfish")
@activity("arena_angelfish")
@start_slice("prison", "phase_prison_angelfish_intro")
@phase("phase_prison_angelfish_intro", "prison")
@phase("phase_prison_angelfish_round1", "prison")
@phase("phase_prison_angelfish_round2", "prison")
@phase("phase_prison_angelfish_round3", "prison")

arena_angelfish_mission1 phase_prison_angelfish_intro
arena_angelfish_mission2 phase_prison_angelfish_round1
arena_angelfish_mission3 phase_prison_angelfish_round2
arena_angelfish_mission4 phase_prison_angelfish_round3

@startup()
script ss_arena_angelfish():
    print("script startup")
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.pregame)
