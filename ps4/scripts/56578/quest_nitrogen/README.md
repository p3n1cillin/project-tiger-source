<!-- SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project -->
<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
# quest_nitrogen: the project's own Blood in the Garden script (build 56578)

BullShcript source for the quest Blood in the Garden (world `quest_nitrogen`; activity 253). It is **ours**: written for this
project from the rows of the content export. It is not Bungie's script: the repo holds no script for this world.
The activity host starts it with its own start-only stub otherwise. It is the mission's own folder: load it with `D1_SCRIPTS_DIR_FOR=quest_nitrogen=<this folder>`. It is
written the way the strikes were (#506, `tools/script-host/tools/strike-gen`) and the way the other story missions were (#515, #519, #530); the generator is
`tools/script-host/tools/story-gen` (`nitrogen.mjs`).

Offline results only: the replay below is a unit test (`tools/script-host/test/story_batch14.test.mjs`) on the content export, with no emulator, no
client and no player. Nothing here says the mission works in game.

## What the capture backs

There is one live capture of this world (Xbox 360, build 51539, batch 2026-11b); it backs only the world's identity and its start slice (slice set 8: `ps4/fixtures/56578/worlds/activities.tsv`, `start=8`, source `capture`). No objective timeline was taken from it (Xbox 360 layouts do not decode with the 56578 schema, and none was tried): the order of the phases and objectives, the squad assignments and every wait below are inferred from the row names, the bundle structure and the slice sets, and the way to confirm them is a lab run.

The world has 29 slice sets; the goto phase is played in `uppergarden` (200, the capture's start slice: the world table already starts the activity there) and the main phase in `lowergarden` (104).

Joining it: the join rule was not read for this folder.

## Layout

| Path | What it is |
|---|---|
| `es/quest_nitrogen/quest_nitrogen.es` | the root: the phases in order, their slice regions, the lifetime start |
| `es/quest_nitrogen/quest_nitrogen/quest_nitrogen_missionN.esp` | one file per phase (objectives, triggers, the flow of the phase) |
| `es/quest_nitrogen/quest_nitrogen/bundle_*.es` | one file per encounter bundle (one), named for its group id (no name found for any) |
| `es/quest_nitrogen/*.esu` | small classes for rows that come in groups (the objective classes) |

## The binder is written from the rows

The world's own group (`0x4786c0e0`, 21 rows: the lifetime, its timer, the scoreboard, `players[0..15]` and `hard_wipe_globals`; its name was not found among the names tried) is
not in this folder. The script host writes the binder in memory from the rows (`synthesiseLifetimeBinders` in
`tools/script-host/src/scripts.mjs`); the sidecar logs `synthesised a lifetime binder for bundle 0x4786c0e0`. No other file is needed to load this folder.

## Provenance of each thing

Labels: **row** = a row of the 56578 content export (a name, a type, an index); **inferred** = a reading of ours from the row names, the bundle structure and the slice sets the bundles are served in, with the way to confirm it (a lab run);
**ours** = an arrangement we chose; **open value** = a number that no row or source gives, a placeholder of ours (each is marked `# open value: ours` in the script).
The start slice is labelled capture (the world table's, from the live capture); nothing else is.

**The phases** are the two type-60 rows (`nitrogen_lower_garden_goto_phase`, `nitrogen_lower_garden_main_phase`); the order is ours, read from the names (the export lists the main phase first).

**The squads** are the garden bundle's (`0x1e92ac86`, served in slice set 104 only: 25 praetorian, 25 vip and 25 goblin squads, five reinforce spawner squads and the final boss). Five waves of five of each kind, each after the one before is dead, then the boss, are ours. The goto phase has no squad or other evidence besides its trigger, so its wait is the trigger alone (it would stall in game if the trigger never fires).

The squad and object rows the scripts place are rows of the 56578 export, in bundles served in the world's own slice sets; the bundles the world shares with other worlds or serves publicly are not mission content and are not written.

**No community source was consulted.** Every flow below is read from row names and is labelled ours or inferred.

## Bundle names

Every group id of the export is the FNV-1 of a file name. The phase bundle is the world's own name (`quest_nitrogen`: the FNV-1 of that name is the bundle's group id); no name was found for the encounter bundle, so it is a file named for its group id. The regions `uppergarden` and `lowergarden` equal the region hashes of slice sets 200 and 104.

| Bundle | Group id | What it holds |
|---|---|---|
| `quest_nitrogen` | `0x12face9e` | the two phase rows (type 60), the two objectives, the goto trigger, volume and nav point, kill volumes and the lower garden door (20 rows) |
| `bundle_1e92ac86` | `0x1e92ac86` | slice set 104: the lower garden, 81 squads, the boss, the door, a monitor and firing areas (200 rows) |

The regions `uppergarden` (slice set 200) and `lowergarden` (104) equal the region hashes of those slice sets.

## Phases and objectives

Order is inferred (above): the phase names (not the export's row order). The objectives of a phase are listed in the order of the phase files.

| # | Phase row | Region (slice set) | Objectives (row group) | Encounter | The phase |
|---|---|---|---|---|---|
| 1 | `nitrogen_lower_garden_goto_phase` | `uppergarden` (200, the start) | `nitrogen_goto_lower_garden_objective` | none | ready; the objective's trigger and volume (inferred) |
| 2 | `nitrogen_lower_garden_main_phase` | `lowergarden` (104) | `nitrogen_main_lower_garden_objective` | `bundle_1e92ac86` | five waves, then the boss (ours); a 3 s wait (open value, ours); `set_activity_complete()` and the lifetime's `end_game(30)` |

Regions: the world has 29 slice sets; the phases use two of them.

## Offline replay against the content export (synthetic, the offline replay's assist release (20 s, ours, a test value); script seconds)

`nitrogen_lower_garden_main_phase` begins at 23 s, `activity_complete` at about 153 s with 7 assist releases in that replay (the placeholder assist's own output; the first phase begins at 0 s and logs no phase message). Most of it is assist waits where a player would be the real wait. This is a unit test on the content export, not a play.
The test also checks that every declared member (92 of them) is a row of its bundle with the row type of its native type, that the phases begin once each in the order above, that the start region holds the start slice, that every squad and object the encounter scripts and the phase files declare is placed (its rows change in the replay; every element of an array and every member of a class instance), and that the objectives are announced in the order of the phase files.

## Values that are not content rows

- 15 s: how long an objective's incoming and completion lines may hold it (`*_objective*.esu`). Open value, placeholder of ours.
- 30 s: how long a boss's `is_alive()` is waited on before its death is (so a boss killed before it is seen standing does not hang a phase). Ours.
- 3 s: the pause before the end. Open value, ours.
- The waves' size and order, and whether the vip squads are enemies, are ours.

## Not observable (open)

Sequences, music and cinematic playback, trigger conditions, what causes a transition, counters, the objectives (there is no capture), failure and retry, checkpoints and rewards are in the rows only as names.
Open: everything about the order and the waves (the way to confirm it is a lab run); what the goto trigger does.
Everything the scripts do about them is ours and labelled so above. Where a section waits on a trigger or a monitor whose condition is inferred, it would stall in game if the trigger never fires.

## Not written

- The music, the objectives' own incoming and completion lines beyond waiting on them, the nav point beyond announcing it.
- The squads' member rows, the lower garden monitor, teleport point and location, the AI objective, the squad groups (the rows list no children), the phase's action point and kill volumes, the lower garden door of the phase bundle.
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
