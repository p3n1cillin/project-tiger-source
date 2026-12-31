<!-- SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project -->
<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
# quest_lithium: the project's own Knock Knock script (build 56578)

BullShcript source for the quest Knock Knock (world `quest_lithium`; activity 246). It is **ours**: written for this
project from the rows of the content export. It is not Bungie's script: the repo holds no script for this world.
The activity host starts it with its own start-only stub otherwise. It is the mission's own folder: load it with `D1_SCRIPTS_DIR_FOR=quest_lithium=<this folder>`. It is
written the way the strikes were (#506, `tools/script-host/tools/strike-gen`) and the way the other story missions were (#515, #519, #530); the generator is
`tools/script-host/tools/story-gen` (`lithium.mjs`).

Offline results only: the replay below is a unit test (`tools/script-host/test/story_batch14.test.mjs`) on the content export, with no emulator, no
client and no player. Nothing here says the mission works in game.

## What the capture backs

There is one live capture of this world (Xbox 360, build 51539, batch 2026-11b); it backs only the world's identity and its start slice (slice set 8: `ps4/fixtures/56578/worlds/activities.tsv`, `start=8`, source `capture`). No objective timeline was taken from it (Xbox 360 layouts do not decode with the 56578 schema, and none was tried): the order of the phases and objectives, the squad assignments and every wait below are inferred from the row names, the bundle structure and the slice sets, and the way to confirm them is a lab run.

The world has 29 slice sets. The first two phases are played in slice set 8, the capture's start slice (region hash `0x6d64aa42`, no name found: the script writes the hash); the third in `mesa` (112). Which region a goto phase is played in is not in the rows: ours.

Joining it: the join rule was not read for this folder.

## Layout

| Path | What it is |
|---|---|
| `es/quest_lithium/quest_lithium.es` | the root: the phases in order, their slice regions, the lifetime start |
| `es/quest_lithium/quest_lithium/quest_lithium_missionN.esp` | one file per phase (objectives, triggers, the flow of the phase) |
| `es/quest_lithium/quest_lithium/bundle_*.es` | one file per encounter bundle (one), named for its group id (no name found for any) |
| `es/quest_lithium/*.esu` | small classes for rows that come in groups (the three quest wave classes and the objective classes) |

## The binder is written from the rows

The world's own group (`0x4786c0e0`, 21 rows: the lifetime, its timer, the scoreboard, `players[0..15]` and `hard_wipe_globals`; its name was not found among the names tried) is
not in this folder. The script host writes the binder in memory from the rows (`synthesiseLifetimeBinders` in
`tools/script-host/src/scripts.mjs`); the sidecar logs `synthesised a lifetime binder for bundle 0x4786c0e0`. No other file is needed to load this folder.

## Provenance of each thing

Labels: **row** = a row of the 56578 content export (a name, a type, an index); **inferred** = a reading of ours from the row names, the bundle structure and the slice sets the bundles are served in, with the way to confirm it (a lab run);
**ours** = an arrangement we chose; **open value** = a number that no row or source gives, a placeholder of ours (each is marked `# open value: ours` in the script).
The start slice is labelled capture (the world table's, from the live capture); nothing else is.

**The phases** are the three type-60 rows (`lithium_rubicon_goto_phase`, `lithium_mesa_goto_phase`, `lithium_mesa_main_phase`); the order is ours, read from the names (the export lists them main, mesa goto, rubicon goto).

**The squads** are the mesa bundle's (`0x75bb76f0`, served in slice set 112 only: the boss `sq_spider_boss` and four waves of the quest encounter, dotted rows `quest_encounter_*.<array>[i]`). The waves go one after the other and the boss is placed once the phase's boss trigger has fired or the waves are dead, whichever is first (ours). The rubicon bundle (slice set 160, its own encounter and boss) is not placed: no phase row names it.

The squad and object rows the scripts place are rows of the 56578 export, in bundles served in the world's own slice sets; the bundles the world shares with other worlds or serves publicly are not mission content and are not written.

**No community source was consulted.** Every flow below is read from row names and is labelled ours or inferred.

## Bundle names

Every group id of the export is the FNV-1 of a file name. The phase bundle is the world's own name (`quest_lithium`: the FNV-1 of that name is the bundle's group id); no name was found for the mesa bundle, so it is a file named for its group id. The region `mesa` is the region hash of slice set 112; slice set 8's has no name we found.

| Bundle | Group id | What it holds |
|---|---|---|
| `quest_lithium` | `0xe879375c` | the phase rows (type 60), the three objectives, their triggers, volumes and nav points, the boss trigger and the mesa monitor (29 rows) |
| (`0x525631ef`) | `0x525631ef` | five sequences (msm_lit_*); not written |
| `bundle_75bb76f0` | `0x75bb76f0` | slice set 112: the mesa, the boss, four quest waves, spawners, dropships, door lock, firing areas (134 rows) |

The region `mesa` equals the region hash of slice set 112, and `0x6d64aa42` that of slice set 8.

## Phases and objectives

Order is inferred (above): the phase names (not the export's row order). The objectives of a phase are listed in the order of the phase files.

| # | Phase row | Region (slice set) | Objectives (row group) | Encounter | The phase |
|---|---|---|---|---|---|
| 1 | `lithium_rubicon_goto_phase` | `0x6d64aa42` (8, the start) | `lithium_goto_rubicon_objective` | none | ready; the objective's trigger and volume (inferred) |
| 2 | `lithium_mesa_goto_phase` | `0x6d64aa42` (8) | `lithium_goto_mesa_objective` | none | the objective's trigger and volume (inferred) |
| 3 | `lithium_mesa_main_phase` | `mesa` (112) | `lithium_main_mesa_objective` | `bundle_75bb76f0` | the four waves in order, then the boss on `pt_boss_trig_phase` or the waves dead (ours); a 3 s wait (open value, ours); `set_activity_complete()` and the lifetime's `end_game(30)` |

Regions: the world has 29 slice sets; the phases use two of them.

## Offline replay against the content export (synthetic, the offline replay's assist release (20 s, ours, a test value); script seconds)

`lithium_mesa_goto_phase` begins at 23 s, `lithium_mesa_main_phase` 46, `activity_complete` at about 93 s with 7 assist releases in that replay (the placeholder assist's own output; the first phase begins at 0 s and logs no phase message). Most of it is assist waits where a player would be the real wait. This is a unit test on the content export, not a play.
The test also checks that every declared member (34 of them) is a row of its bundle with the row type of its native type, that the phases begin once each in the order above, that the start region holds the start slice, that every squad and object the encounter scripts and the phase files declare is placed (its rows change in the replay; every element of an array and every member of a class instance), and that the objectives are announced in the order of the phase files.

## Values that are not content rows

- 15 s: how long an objective's incoming and completion lines may hold it (`*_objective*.esu`). Open value, placeholder of ours.
- 30 s: how long a boss's `is_alive()` is waited on before its death is (so a boss killed before it is seen standing does not hang a phase). Ours.
- 3 s: the pause before the end. Open value, ours.
- The order of the waves, the boss trigger's role and where the goto phases are played are ours.

## Not observable (open)

Sequences, music and cinematic playback, trigger conditions, what causes a transition, counters, the objectives (there is no capture), failure and retry, checkpoints and rewards are in the rows only as names.
Open: everything about the order and the slices (the way to confirm it is a lab run); what the two goto triggers and the boss trigger do; what completes the mesa in the real mission; whether the Rubicon encounter belongs to this mission.
Everything the scripts do about them is ours and labelled so above. Where a section waits on a trigger or a monitor whose condition is inferred, it would stall in game if the trigger never fires.

## Not written

- The sequences bundle and the music, the objectives' own incoming and completion lines beyond waiting on them, the nav points beyond announcing them.
- The rubicon bundle (slice set 160: its encounter, boss and shared prefab), the waves' spawner squads, the three dropship spawners, the door lock and its trigger, the AI objective, the mesa monitor, location and action point.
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
