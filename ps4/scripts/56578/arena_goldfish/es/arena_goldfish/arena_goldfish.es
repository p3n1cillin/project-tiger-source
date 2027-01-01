# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\arena_goldfish\arena_goldfish.es
#
# Prison of Elders: Taken (world arena_goldfish; activity 336). The root declares the three phase
# rows of its bundle (arena_goldfish: the FNV-1 of that name is the bundle's group id) in the
# order they are played, and each phase is the mission file beside it: the opening film, the 5
# rounds, the treasure room. The start is the prison region, slice set 8. Authored for this
# project from the rows of the content export and the Prison of Elders' played level; no capture
# shows this activity. It is not Bungie's script (see the README).

@activity_bundle("arena_goldfish")
@activity("arena_goldfish")
@start_slice("prison", "phase_prison_goldfish_intro")
@phase("phase_prison_goldfish_intro", "prison")
@phase("phase_prison_goldfish_main", "prison")
@phase("phase_prison_goldfish_treasure_room", "prison")

arena_goldfish_mission1 phase_prison_goldfish_intro
arena_goldfish_mission2 phase_prison_goldfish_main
arena_goldfish_mission3 phase_prison_goldfish_treasure_room

@startup()
script ss_arena_goldfish():
    print("script startup")
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.pregame)
