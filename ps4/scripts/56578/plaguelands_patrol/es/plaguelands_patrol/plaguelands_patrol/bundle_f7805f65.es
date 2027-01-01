# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\plaguelands_patrol\plaguelands_patrol\bundle_f7805f65.es
#
# The Plaguelands: the terminals of a public area's 3 patrol beacons. Row: the names and how many. What the use of
# one starts is the root's (../plaguelands_patrol.es).

@activity_bundle(0xf7805f65)
plaguelands_patrol_terminal patrol_terminal
plaguelands_patrol_terminal patrol_terminal_1
plaguelands_patrol_terminal patrol_terminal_2

@startup()
script sc_patrol_terminals():
    patrol_terminal.arm()
    patrol_terminal_1.arm()
    patrol_terminal_2.arm()
