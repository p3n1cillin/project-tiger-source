# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\venus_portal_2_redux\venus_portal_2_redux\enc_variants.es
#
# Which of its fights a room has in this run, the Fallen's, the Vex's or the Taken's: never two of them. Recorded: one run of the
# original had the Taken area effect in the den, the back of the dock and the Technogod's room and not in the dock, and in the
# last of them the Taken objectives alone. So the choice is made for each room. Ours: even odds. Kept in a file that writes no
# row: a team wipe builds every encounter anew that wrote one.

@activity_bundle("venus_portal_2_redux")
static_array<int, 4> drawn  # 0 not drawn yet, 1 Taken, 2 Fallen, 3 Vex

def draw(room, kinds):
    if drawn[room] == 0:
        drawn[room] = mathlib.random_int_inclusive(1, kinds)
    return drawn[room]

def den_taken():
    return draw(0, 2) == 1

def dock():
    return draw(1, 3)

def back():
    return draw(2, 3)

def technogod_taken():
    return draw(3, 2) == 1
