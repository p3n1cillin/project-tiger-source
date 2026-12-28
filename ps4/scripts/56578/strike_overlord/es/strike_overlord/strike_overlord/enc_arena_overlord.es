# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\strike_overlord\strike_overlord\enc_arena_overlord.es
#
# The doors of the crux arena (bundle 0x74c2d39e; its name was not found, so the file name is
# ours). The capture opens the arena door a few seconds after the turret objective is shown, and
# the boss door a second after that objective is done; the arena door is opened as the boss
# phase starts (inferred: the earliest moment that shuts nobody out). One run of the live
# capture shuts the arena door again half a second after the boss door opens; not written, so
# that nobody who comes back to life outside is shut out. Device rows (type 22); the positions
# and their order are one run of the live capture's.

@activity_bundle(0x74C2D39E)
device arena1_door_device
device boss1_door_device

def place_group(squads):
    for sq in squads:
        sq.place()

def group_dead(squads):
    for sq in squads:
        if sq.alive_count() > 0:
            return false
    return true

# Place a group and wait for it to be dead.
def fight(squads):
    place_group(squads)
    sleep_until(group_dead(squads))

def open_arena():
    arena1_door_device.set_device_position(1)

def open_boss():
    boss1_door_device.set_device_position(1)
