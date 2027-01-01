# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\ambient_hiveship\ambient_hiveship\bundle_ceeb875e.es
#
# The Dreadnaught, slice set 152: its public events (bundle 0xceeb875e): the fight of two
# factions, 1 variation. When one comes, and which, is the host's to say (event_times.rs). Ours:
# 60 s from its end until the patrol's enemies come back. Not written: the bundle's other events.
# Generated (tools/script-host/tools/story-gen/events.mjs). Row: the names. The order of things is
# ours. Not Bungie's script.

@activity_bundle(0xceeb875e)
encounter_handle bundle_40d0d5a7
static_array<ambient_hiveship_event_skirmish, 1> pf_event_skirmish

@startup()
script sc_public_events():
    for event in pf_event_skirmish:
        event.arm()
    while true:
        sleep(1)
        if pf_event_skirmish[0].pf_preset.po_event_skirmish_intro.is_due():
            bundle_40d0d5a7.make_room()
            pf_event_skirmish[0].run()
            sleep(60)
            bundle_40d0d5a7.event_is_over()
