# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mars_portal_3_com01\mars_portal_3_com01\enc_variants.es
#
# Which of its two fights an area has in this run, the Vex's or the Taken's: never both. Recorded: one run of the original had the
# Taken in the lower garden and the Hypogeum and the Vex in the upper garden; content: one Taken area effect for each area's bundle.
# So the choice is made for each area. Ours: even odds. Kept in a file that writes no row: a team wipe builds every encounter
# anew that wrote one.

@activity_bundle("mars_portal3_activity_com01")
static_array<int, 3> drawn  # 0 not drawn yet, 1 Taken, 2 Vex

def taken(area):
    if drawn[area] == 0:
        drawn[area] = mathlib.random_int_inclusive(1, 2)
    return drawn[area] == 1

def lower():
    return taken(0)

def upper():
    return taken(1)

def hypogeum():
    return taken(2)
