# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\hiveship_patrols_1\hiveship_patrols_1\bundle_5f241e51.es
#
# The Dreadnaught: the terminals of 3 of its patrol beacons. Row: the names and how many. The bundle
# is in every slice set. What the use of one starts is the root's (../hiveship_patrols_1.es).

@activity_bundle(0x5f241e51)
hiveship_patrols_1_terminal patrol_terminal
hiveship_patrols_1_terminal patrol_terminal_1
hiveship_patrols_1_terminal patrol_terminal_2

@startup()
script sc_patrol_terminals():
    patrol_terminal.arm()
    patrol_terminal_1.arm()
    patrol_terminal_2.arm()
