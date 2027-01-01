# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\ambient_cosmo_plaguelands\ambient_cosmo_plaguelands\bundle_b2b85b56.es
#
# The Plaguelands, slice set 112: its public events (bundle 0xb2b85b56): the Warsat, 1 variation.
# When one comes, and which, is the host's to say (event_times.rs). Ours: 60 s from its end until
# the patrol's enemies come back. Not written: the bundle's other events. Generated
# (tools/script-host/tools/story-gen/events.mjs). Row: the names. The order of things is ours. Not
# Bungie's script.

@activity_bundle(0xb2b85b56)
encounter_handle bundle_d60ec9fb
static_array<ambient_cosmo_plaguelands_event_warsat_only_3, 1> pf_event_countdown_dropship_only

@startup()
script sc_public_events():
    for event in pf_event_countdown_dropship_only:
        event.arm()
    while true:
        sleep(1)
        if pf_event_countdown_dropship_only[0].pf_preset.po_event_countdown.is_due():
            bundle_d60ec9fb.make_room()
            pf_event_countdown_dropship_only[0].run()
            sleep(60)
            bundle_d60ec9fb.event_is_over()
