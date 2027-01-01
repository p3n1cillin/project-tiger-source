# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\ambient_cosmo_plaguelands\ambient_cosmo_plaguelands\bundle_a42377f3.es
#
# The Plaguelands, slice set 56: its public events (bundle 0xa42377f3): the Warsat, 1, and the
# Fallen Walker, 2 variations. When one comes, and which, is the host's to say (event_times.rs).
# Ours: 60 s from its end until the patrol's enemies come back. Not written: the bundle's other
# events. Generated (tools/script-host/tools/story-gen/events.mjs). Row: the names. The order of
# things is ours. Not Bungie's script.

@activity_bundle(0xa42377f3)
encounter_handle bundle_892918fc
static_array<ambient_cosmo_plaguelands_event_warsat_only_3, 1> pf_event_countdown_dropship_only
static_array<ambient_cosmo_plaguelands_event_walker, 2> pf_event_tank_drop

@startup()
script sc_public_events():
    for event in pf_event_countdown_dropship_only:
        event.arm()
    for event in pf_event_tank_drop:
        event.arm()
    while true:
        sleep(1)
        if pf_event_countdown_dropship_only[0].pf_preset.po_event_countdown.is_due():
            bundle_892918fc.make_room()
            pf_event_countdown_dropship_only[0].run()
            sleep(60)
            bundle_892918fc.event_is_over()
        if pf_event_tank_drop[0].pf_preset.po_event_tank.is_due():
            bundle_892918fc.make_room()
            pf_event_tank_drop[0].run()
            sleep(60)
            bundle_892918fc.event_is_over()
        if pf_event_tank_drop[1].pf_preset.po_event_tank.is_due():
            bundle_892918fc.make_room()
            pf_event_tank_drop[1].run()
            sleep(60)
            bundle_892918fc.event_is_over()
