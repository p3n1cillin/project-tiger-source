# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\ambient_cosmo_plaguelands\ambient_cosmo_plaguelands\bundle_50b45965.es
#
# The Plaguelands, slice set 136: its public events (bundle 0x50b45965): the Fallen Walker, 1
# variation. When one comes, and which, is the host's to say (event_times.rs). Ours: 60 s from its
# end until the patrol's enemies come back. Not written: the bundle's other events. Generated
# (tools/script-host/tools/story-gen/events.mjs). Row: the names. The order of things is ours. Not
# Bungie's script.

@activity_bundle(0x50b45965)
encounter_handle bundle_9a3a8426
static_array<ambient_cosmo_plaguelands_event_walker, 1> pf_event_tank_drop

@startup()
script sc_public_events():
    for event in pf_event_tank_drop:
        event.arm()
    while true:
        sleep(1)
        if pf_event_tank_drop[0].pf_preset.po_event_tank.is_due():
            bundle_9a3a8426.make_room()
            pf_event_tank_drop[0].run()
            sleep(60)
            bundle_9a3a8426.event_is_over()
