# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\quest_safari\quest_safari\bundle_82884527.es
#
# The bundle 0x82884527, written only for the enemies that stand when its area first loads.

@activity_bundle(0x82884527)
squad sq_door_a
squad sq_door_b
squad sq_door_c
squad sq_door_d
squad sq_new_vex

# objects a recording of the original has from the moment the area loads: made when it first does
def make_area():
    sq_door_a.place()
    sq_door_b.place()
    sq_door_c.place()
    sq_door_d.place()
    sq_new_vex.place()

@startup()
script sc_area():
    make_area()
