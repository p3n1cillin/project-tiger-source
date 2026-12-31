<!-- SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project -->
<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
# quest_apollo: the project's own Tenebrous Tunnels script (build 56578)

BullShcript source for the quest Tenebrous Tunnels (world `quest_apollo`; activity 225). It is **ours**: written for this
project from the rows of the content export. It is not Bungie's script: the repo holds no script for this world.
The activity host starts it with its own start-only stub otherwise. It is the mission's own folder: load it with `D1_SCRIPTS_DIR_FOR=quest_apollo=<this folder>`. It is
written the way the strikes were (#506, `tools/script-host/tools/strike-gen`) and the way the other story missions were (#515, #519, #530); the generator is
`tools/script-host/tools/story-gen` (`apollo.mjs`).

Offline results only: the replay below is a unit test (`tools/script-host/test/story_batch14.test.mjs`) on the content export, with no emulator, no
client and no player. Nothing here says the mission works in game.

## What the capture backs

There is one live capture of this world (Xbox 360, build 51539, batch 2026-11b); it backs only the world's identity and its start slice (slice set 8: `ps4/fixtures/56578/worlds/activities.tsv`, `start=8`, source `capture`). No objective timeline was taken from it (Xbox 360 layouts do not decode with the 56578 schema, and none was tried): the order of the phases and objectives, the squad assignments and every wait below are inferred from the row names, the bundle structure and the slice sets, and the way to confirm them is a lab run.

The world has 29 slice sets, each a region of its own; the five the phases use are `transit` (192, the capture's start slice), `lobby` (96), `subway` (176), `catacombs` (32) and `uppergarden` (200). The world table already starts the activity in slice set 192.

Joining it: the join rule was not read for this folder.

## Layout

| Path | What it is |
|---|---|
| `es/quest_apollo/quest_apollo.es` | the root: the phases in order, their slice regions, the lifetime start |
| `es/quest_apollo/quest_apollo/quest_apollo_missionN.esp` | one file per phase (objectives, triggers, the flow of the phase) |
| `es/quest_apollo/quest_apollo/bundle_*.es` | one file per encounter bundle (five), named for its group id (no name found for any) |
| `es/quest_apollo/*.esu` | small classes for rows that come in groups (the warp gate class and the objective classes) |

## The binder is written from the rows

The world's own group (`0x4786c0e0`, 21 rows: the lifetime, its timer, the scoreboard, `players[0..15]` and `hard_wipe_globals`; its name was not found among the names tried) is
not in this folder. The script host writes the binder in memory from the rows (`synthesiseLifetimeBinders` in
`tools/script-host/src/scripts.mjs`); the sidecar logs `synthesised a lifetime binder for bundle 0x4786c0e0`. No other file is needed to load this folder.

## Provenance of each thing

Labels: **row** = a row of the 56578 content export (a name, a type, an index); **inferred** = a reading of ours from the row names, the bundle structure and the slice sets the bundles are served in, with the way to confirm it (a lab run);
**ours** = an arrangement we chose; **open value** = a number that no row or source gives, a placeholder of ours (each is marked `# open value: ours` in the script).
The start slice is labelled capture (the world table's, from the live capture); nothing else is.

**The phases** are the seven type-60 rows (`transit_phase`, `lobby_a_phase`, `lobby_b_phase`, `subway_phase`, `catacombs_phase`, `uppergarden_phase`, `uppergarden_scan_phase`); the order is ours, read from the names and the story's geography (the export lists them in no order). The four objectives' rows carry no phase prefix, so which phase announces which is ours: `track_taken_objective` in transit, `chase_shade_objective` in the catacombs, `kill_taken_objective` in the upper garden and `scan_gate_objective` in the scan.

**The squads** are the five encounter bundles' (one per region, each served in its own slice set only): `0x4e9dfa65` (transit: three squads), `0xc9515940` (lobby: two encounters), `0xd2857cbb` (subway: ten squads), `0x19c643d9` (catacombs: the Shade and twelve chase squads) and `0xfa1c069f` (upper garden: the Shade, the boss, turrets, three waves and the warp gate's squad). The groups and their order are ours. Where a phase has a trigger, the wait is the trigger OR the phase's squads dead (ours), so no goto wait stalls on a trigger that never fires; the scan has no trigger or other evidence and is held for 10 s (open value, ours).

The squad and object rows the scripts place are rows of the 56578 export, in bundles served in the world's own slice sets; the bundles the world shares with other worlds or serves publicly are not mission content and are not written.

**No community source was consulted.** Every flow below is read from row names and is labelled ours or inferred.

## Bundle names

Every group id of the export is the FNV-1 of a file name. The phase bundle is the world's own name (`quest_apollo`: the FNV-1 of that name is the bundle's group id); no name was found for the five encounter bundles, so each is a file named for its group id. The regions are named for the phase rows and equal the region hashes of their slice sets.

| Bundle | Group id | What it holds |
|---|---|---|
| `quest_apollo` | `0x1364ecdd` | the phase rows (type 60), the four objectives, the phase triggers and volumes, nav points and dialogue sequences (50 rows) |
| `bundle_4e9dfa65` | `0x4e9dfa65` | slice set 192: transit, 3 squads (14 rows) |
| `bundle_c9515940` | `0xc9515940` | slice set 96: lobby, 15 squads, a polyp, two triggers (75 rows) |
| `bundle_d2857cbb` | `0xd2857cbb` | slice set 176: subway, 10 squads, a trigger (112 rows) |
| `bundle_19c643d9` | `0x19c643d9` | slice set 32: catacombs, the Shade and 12 squads, six triggers (84 rows) |
| `bundle_fa1c069f` | `0xfa1c069f` | slice set 200: upper garden, the Shade, the boss, turrets, three waves, the warp gate (91 rows) |

The regions `transit` (192), `lobby` (96), `subway` (176), `catacombs` (32) and `uppergarden` (200) equal the region hashes of those slice sets.

## Phases and objectives

Order is inferred (above): the phase names and the regions' geography. The objectives of a phase are listed in the order of the phase files.

| # | Phase row | Region (slice set) | Objectives (row group) | Encounter | The phase |
|---|---|---|---|---|---|
| 1 | `transit_phase` | `transit` (192, the start) | `track_taken_objective` | `bundle_4e9dfa65` | ready; the forward squads, then the rear squad; the trigger `lobby_trigger` or the squads dead |
| 2 | `lobby_a_phase` | `lobby` (96) | none | `bundle_c9515940` | the first encounter; `end_trigger` (bound to `end_volume`) or the squads dead |
| 3 | `lobby_b_phase` | `lobby` | none | `bundle_c9515940` | the second encounter; `subway_trigger` or the squads dead |
| 4 | `subway_phase` | `subway` (176) | none | `bundle_d2857cbb` | the lead thrall, primary and anchor, thrall squads; the two catacombs triggers or the squads dead |
| 5 | `catacombs_phase` | `catacombs` (32) | `chase_shade_objective` | `bundle_19c643d9` | the Shade and five chase groups, each after the one before is dead (ours) |
| 6 | `uppergarden_phase` | `uppergarden` (200) | `kill_taken_objective` | `bundle_fa1c069f` | the Shade and turrets, three waves, the boss |
| 7 | `uppergarden_scan_phase` | `uppergarden` | `scan_gate_objective` | `bundle_fa1c069f` | the warp gate's squad; a Ghost's scan of the gate; a 3 s wait (open value, ours); `set_activity_complete()` and the lifetime's `end_game(30)` |

Regions: the world has 29 slice sets; the phases use five of them.

## Offline replay against the content export (synthetic, the offline replay's assist release (20 s, ours, a test value); script seconds)

`lobby_a_phase` begins at 23 s, `lobby_b_phase` 44, `subway_phase` 64, `catacombs_phase` 85, `uppergarden_phase` 193, `uppergarden_scan_phase` 279, `activity_complete` at about 294 s with 20 assist releases in that replay (the placeholder assist's own output; the first phase begins at 0 s and logs no phase message). Most of it is assist waits where a player would be the real wait. This is a unit test on the content export, not a play.
The test also checks that every declared member (84 of them) is a row of its bundle with the row type of its native type, that the phases begin once each in the order above, that the start region holds the start slice, that every squad and object the encounter scripts and the phase files declare is placed (its rows change in the replay; every element of an array and every member of a class instance), and that the objectives are announced in the order of the phase files.

## Values that are not content rows

- 15 s: how long an objective's incoming and completion lines may hold it (`*_objective*.esu`). Open value, placeholder of ours.
- 30 s: how long a boss's `is_alive()` is waited on before its death is (so a boss killed before it is seen standing does not hang a phase). Ours.
- 300 s: the longest wait for the scan of the gate. Open value, ours.
- 3 s: the pause before the end. Open value, ours.
- The order and grouping of the squads, which objective belongs to which phase and what each trigger does are ours.
- Two bundles have a `shade_squad`, and the recording does not say which one `dialog_40_30_sequence` follows. Inferred: the upper garden's (`0xfa1c069f`). In the content the client holds that line back until a player is in `dialog_40_30_volume`, at the way into the upper garden.
- `dialog_40_10_sequence` is started when the chase's objective comes up, not when it is done. The start is ours: the recording has it as that objective is done. In the content the client holds the line back (its mode is "postpone") until a player is in `dialog_40_10_volume`, at the way into the catacombs, before every squad and trigger of the chase. That a held line waits for its place is inferred, and it was not heard in game.

## Not observable (open)

Sequences, music and cinematic playback, trigger conditions, what causes a transition, counters, the objectives (there is no capture), failure and retry, checkpoints and rewards are in the rows only as names.
Open: everything about the order and the groups (the way to confirm it is a lab run); the conditions of every trigger.
Everything the scripts do about them is ours and labelled so above. Where a section waits on a trigger or a monitor whose condition is inferred, it would stall in game if the trigger never fires.

## Not written

- The dialogue sequences and the music beyond the recorded cues (`tools/script-host/tools/strike-gen/sequences.tsv`), the objectives' own incoming and completion lines beyond waiting on them, the nav points.
- The lobby's polyp, the Taken effect objects, the AI objectives, the squad groups and utility prefabs, the Shade's teleport points and trigger, the chase and thrall triggers, the kill volumes and the background blights.
- The public events the world's other slice sets serve, the firing areas and influencer sets and the globals.
- Checkpoints and rewards: not in the rows.

## Running it

```sh
cd tools/script-host
D1_BUNDLES_DIR=<content export> D1_TIGER_DIR=<BullShcript checkout> node --test test/story_batch14.test.mjs
D1_BUNDLES_DIR=<content export> node tools/story-gen/gen.mjs        # regenerates this folder and its siblings, byte for byte
```

The compile tests need only BullShcript; the replays skip, saying so, without `D1_BUNDLES_DIR`.

## Waypoints

Where an objective has no navigation point row of its own, the phase scripts set its waypoint from another point row of
the phase, as listed in `tools/script-host/tools/strike-gen/markers.mjs` (the live capture's, or ours by analogy). Those
rows are written, whatever the text above says of nav and action points.
