# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mars_portal_1_com01\mars_portal_1_com01\enc_variants.es
#
# Which of its fights a room has in this run, the Cabal's, the Taken's or the Vex's: never two of them. Recorded: one run of the
# original had the Cabal in the office and the penthouse and the Vex turrets in the atrium, and neither the Taken nor the Vex
# objective of the penthouse. So the choice is made for each room. Ours: even odds. Kept in a file that writes no row: a team wipe
# builds every encounter anew that wrote one.

@activity_bundle("mars_portal1_activity_com01")
static_array<int, 3> drawn  # 0 not drawn yet, 1 Taken, 2 Cabal, 3 Vex

def draw(room, kinds):
    if drawn[room] == 0:
        drawn[room] = mathlib.random_int_inclusive(1, kinds)
    return drawn[room]

def office_taken():
    return draw(0, 2) == 1

def atrium_taken():
    return draw(1, 3) == 1

def atrium_vex():
    return draw(1, 3) == 3

def penthouse_taken():
    return draw(2, 3) == 1

def penthouse_vex():
    return draw(2, 3) == 3
