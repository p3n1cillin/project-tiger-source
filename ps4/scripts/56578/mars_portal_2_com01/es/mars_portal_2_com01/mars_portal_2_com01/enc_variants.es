# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mars_portal_2_com01\mars_portal_2_com01\enc_variants.es
#
# Which of its two fights an area has in this run, the Cabal's or the Taken's: never both. Recorded: the original's run with the
# Taken has none of the Cabal objectives of those areas; content: one Taken area effect for each area's bundle, so the choice is
# made for each area. Ours: even odds. Kept in a file that writes no row: a team wipe builds every encounter anew that wrote one.

@activity_bundle("mars_portal2_activity_com01")
static_array<int, 3> drawn  # 0 not drawn yet, 1 Taken, 2 Cabal

def taken(area):
    if drawn[area] == 0:
        drawn[area] = mathlib.random_int_inclusive(1, 2)
    return drawn[area] == 1

def cave():
    return taken(0)

def outpost():
    return taken(1)

def tank():
    return taken(2)
