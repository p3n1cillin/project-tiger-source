# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\patrol_deltas_com01\patrol_deltas_com01\bundle_706f79f3.es
#
# The Cosmodrome, slice set 64: the way between the Mothyards and the Terrestrial Complex, a private area, so the patrol's own host
# has it and no public instance does (ambient_cosmo's order for this door goes nowhere). The object is an unseen switch of the
# device group the shutter is in (dg_cosmo_dome_a_door01); untouched, the shutter is shut. Row: the names. Capture: every recording
# that has this row has it at 1.

@activity_bundle(0x706f79f3)
object o_door01

@startup()
script sc_door():
    o_door01.create()
    o_door01.set_device_position(1)
