# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\moon_portal_2\moon_portal_2\bundle_651ac41f.es
#
# The Circle of Bones: the bundle 0x651ac41f (slice set 40, lowercitadel), which the strike
# crosses in phase03. Three of its squads stand there: the arena's minions, the second minions
# once one of the first is left, and the Knights at the wormway. A tester found the room empty
# (#2003); that they stand there in this strike, which squads, their tasks and their order are
# ours, after act_moon_m3_lowercitadel, which plays in the same room. No wait of the strike is
# on them, so the party may run past. Not written: the arena's ultra (its key is that
# mission's), the two halls beside the way, the drops.

@activity_bundle(0x651ac41f)
objective obj_lowercitadel_amb1
squad sq_arena_minions
squad sq_arena_minions_2
squad sq_wormway
static_array<object, 10> dynamics

def begin_crossing():
    sc_crossing.wake()

script sc_crossing():
    sq_arena_minions.set_objective(obj_lowercitadel_amb1)
    sq_arena_minions.set_task("0xF071D9A4")
    sq_arena_minions.place()
    sq_wormway.set_objective(obj_lowercitadel_amb1)
    sq_wormway.set_task("0xF25CEA8D")
    sq_wormway.place()
    sleep_until(sq_arena_minions.was_reported_alive() and sq_arena_minions.alive_count() <= 1)
    sq_arena_minions_2.set_objective(obj_lowercitadel_amb1)
    sq_arena_minions_2.set_task("0xF071D9A4")
    sq_arena_minions_2.place()

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_arena_minions.area_entered()

# Every player of the party has been here (with one player: it has been here).
def passed():
    return sq_arena_minions.area_passed()

# objects a recording of the original has from the moment the area loads: made when it first does
def make_area():
    dynamics[0].create()
    dynamics[1].create()
    dynamics[2].create()
    dynamics[3].create()
    dynamics[4].create()
    dynamics[5].create()
    dynamics[6].create()
    dynamics[7].create()
    dynamics[8].create()
    dynamics[9].create()

@startup()
script sc_area():
    make_area()
