# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mars_portal_2_com01\mars_portal_2_com01\bundle_866b68df.es
#
# The bundle 0x866b68df, written only for the objects made as the mission starts.

@activity_bundle(0x866b68df)
object o_gate_teleport_large_start
object o_gate_teleport_start
object o_gate_teleport_start2
object o_gate_teleport_start3

# objects a recording of the original has from the moment the area loads: made as the mission starts
def make_area():
    o_gate_teleport_large_start.create()
    o_gate_teleport_start.create()
    o_gate_teleport_start2.create()
    o_gate_teleport_start3.create()
