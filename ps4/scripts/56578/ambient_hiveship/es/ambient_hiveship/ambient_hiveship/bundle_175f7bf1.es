# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\ambient_hiveship\ambient_hiveship\bundle_175f7bf1.es
#
# The Dreadnaught, slice set 8: its public events (bundle 0x175f7bf1): the fight of two factions,
# 2 variations. When one comes, and which, is the host's to say (event_times.rs). Ours: 60 s from
# its end until the patrol's enemies come back. Not written: the bundle's other events. Generated
# (tools/script-host/tools/story-gen/events.mjs). Row: the names. The order of things is ours. Not
# Bungie's script.

@activity_bundle(0x175f7bf1)
encounter_handle bundle_4e8d6ed0
static_array<ambient_hiveship_event_skirmish, 2> pf_event_skirmish

@startup()
script sc_public_events():
    for event in pf_event_skirmish:
        event.arm()
    while true:
        sleep(1)
        if pf_event_skirmish[0].pf_preset.po_event_skirmish_intro.is_due():
            bundle_4e8d6ed0.make_room()
            pf_event_skirmish[0].run()
            sleep(60)
            bundle_4e8d6ed0.event_is_over()
        if pf_event_skirmish[1].pf_preset.po_event_skirmish_intro.is_due():
            bundle_4e8d6ed0.make_room()
            pf_event_skirmish[1].run()
            sleep(60)
            bundle_4e8d6ed0.event_is_over()
