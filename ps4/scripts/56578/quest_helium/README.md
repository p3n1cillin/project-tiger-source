<!-- SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project -->
<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
# quest_helium: the project's own Shadow Call script (build 56578)

BullShcript source for the quest Shadow Call (world `quest_helium`; activity 243). It is **ours**: written for this
project from the rows of the content export. It is not Bungie's script: the repo holds no script for this world.
The activity host starts it with its own start-only stub otherwise. It is the mission's own folder: load it with `D1_SCRIPTS_DIR_FOR=quest_helium=<this folder>`. It is
written the way the strikes were (#506, `tools/script-host/tools/strike-gen`) and the way the other story missions were (#515, #519, #530); the generator is
`tools/script-host/tools/story-gen` (`helium.mjs`).

Offline results only: the replay below is a unit test (`tools/script-host/test/story_batch14.test.mjs`) on the content export, with no emulator, no
client and no player. Nothing here says the mission works in game.

## What the capture backs

There is one live capture of this world (Xbox 360, build 51539, batch 2026-11b); it backs only the world's identity and its start slice (slice set 8: `ps4/fixtures/56578/worlds/activities.tsv`, `start=8`, source `capture`). No objective timeline was taken from it (Xbox 360 layouts do not decode with the 56578 schema, and none was tried): the order of the phases and objectives, the squad assignments and every wait below are inferred from the row names, the bundle structure and the slice sets, and the way to confirm them is a lab run.

The world has 22 slice sets; the one phase is played in slice set 8, the capture's start slice, whose region hash (`0x69f9e3f6`) has no name we found, so the script writes the hash. The world table already starts the activity there.

Joining it: the join rule was not read for this folder.

## Layout

| Path | What it is |
|---|---|
| `es/quest_helium/quest_helium.es` | the root: the phases in order, their slice regions, the lifetime start |
| `es/quest_helium/quest_helium/quest_helium_missionN.esp` | one file per phase (objectives, triggers, the flow of the phase) |
| `es/quest_helium/quest_helium/bundle_*.es` | one file per encounter bundle (one), named for its group id (no name found for any) |
| `es/quest_helium/*.esu` | small classes for rows that come in groups (the objective class) |

## The binder is written from the rows

The world's own group (`0x4786c0e0`, 21 rows: the lifetime, its timer, the scoreboard, `players[0..15]` and `hard_wipe_globals`; its name was not found among the names tried) is
not in this folder. The script host writes the binder in memory from the rows (`synthesiseLifetimeBinders` in
`tools/script-host/src/scripts.mjs`); the sidecar logs `synthesised a lifetime binder for bundle 0x4786c0e0`. No other file is needed to load this folder.

## Provenance of each thing

Labels: **row** = a row of the 56578 content export (a name, a type, an index); **inferred** = a reading of ours from the row names, the bundle structure and the slice sets the bundles are served in, with the way to confirm it (a lab run);
**ours** = an arrangement we chose; **open value** = a number that no row or source gives, a placeholder of ours (each is marked `# open value: ours` in the script).
The start slice is labelled capture (the world table's, from the live capture); nothing else is.

**The phase** is the one type-60 row (`helium_ball_main_phase`) and its objective `helium_main_ball_objective` (rows: the objective, an incoming and a completion line, no trigger). The phase is the whole mission.

**The squads** are the ball bundle's (`0x45b25feb`, served in slice set 8 only: 19 Taken and Hive squads, the two bosses among them). Which squad belongs to which floor and the order of the six groups are ours (inferred from the names); each group is placed once the one before is dead. None of the bundle's floor triggers is waited on, so the phase cannot stall on a trigger that never fires.

The squad and object rows the scripts place are rows of the 56578 export, in bundles served in the world's own slice sets; the bundles the world shares with other worlds or serves publicly are not mission content and are not written.

**No community source was consulted.** Every flow below is read from row names and is labelled ours or inferred.

## Bundle names

Every group id of the export is the FNV-1 of a file name. The phase bundle is the world's own name (`quest_helium`: the FNV-1 of that name is the bundle's group id); no name was found for the encounter bundle, so it is a file named for its group id. The region of slice set 8 has no name we found: the script writes its hash.

| Bundle | Group id | What it holds |
|---|---|---|
| `quest_helium` | `0x683d842a` | the phase row (type 60), the objective, the gantry arm object and the marked-void hop-on (8 rows) |
| (`0xbe7daf71`) | `0xbe7daf71` | three dialogue sequences (cdm_hel_*); not written |
| `bundle_45b25feb` | `0x45b25feb` | slice set 8: the ball, 19 squads, the floor triggers and their volumes, firing areas (158 rows) |

The region `0x69f9e3f6` is the region hash of slice set 8 (no name found).

## Phases and objectives

Order is inferred (above): one phase, six squad groups in the order of the names. The objectives of a phase are listed in the order of the phase files.

| # | Phase row | Region (slice set) | Objectives (row group) | Encounter | The phase |
|---|---|---|---|---|---|
| 1 | `helium_ball_main_phase` | `0x69f9e3f6` (8, the start) | `helium_main_ball_objective` | `bundle_45b25feb` | ready; the six groups, each after the one before is dead (ours); a 3 s wait (open value, ours); `set_activity_complete()` and the lifetime's `end_game(30)` |

Regions: the world has 22 slice sets; the phase uses one of them.

## Offline replay against the content export (synthetic, the offline replay's assist release (20 s, ours, a test value); script seconds)

`activity_complete` at about 130 s with 6 assist releases in that replay (the placeholder assist's own output; the first phase begins at 0 s and logs no phase message). Most of it is assist waits where a player would be the real wait. This is a unit test on the content export, not a play.
The test also checks that every declared member (23 of them) is a row of its bundle with the row type of its native type, that the phases begin once each in the order above, that the start region holds the start slice, that every squad and object the encounter scripts and the phase files declare is placed (its rows change in the replay; every element of an array and every member of a class instance), and that the objectives are announced in the order of the phase files.

## Values that are not content rows

- 15 s: how long an objective's incoming and completion lines may hold it (`*_objective*.esu`). Open value, placeholder of ours.
- 30 s: how long a boss's `is_alive()` is waited on before its death is (so a boss killed before it is seen standing does not hang a phase). Ours.
- 3 s: the pause before the end. Open value, ours.
- The groups of squads, their order and which squads are the bosses are ours.

## Not observable (open)

Sequences, music and cinematic playback, trigger conditions, what causes a transition, counters, the objectives (there is no capture), failure and retry, checkpoints and rewards are in the rows only as names.
Open: everything about the order and the groups (the way to confirm it is a lab run); what the floor triggers do; what completes the objective in the real mission.
Everything the scripts do about them is ours and labelled so above. Where a section waits on a trigger or a monitor whose condition is inferred, it would stall in game if the trigger never fires.

## Not written

- The dialogue bundle and the music, the objective's own incoming and completion lines beyond waiting on them.
- The gantry arm object, the marked-void hop-on, the bundle's chest and spawn objects, the Hive announce sequence, the floor triggers and volumes, the boss cell member, the seven wizard prefabs, the four thrall squad groups, the AI objective, the ball location, the action point and the kill volume.
- The public events the world's other slice sets serve, the firing areas and influencer sets and the globals.
- Checkpoints and rewards: not in the rows.

## Running it

```sh
cd tools/script-host
D1_BUNDLES_DIR=<content export> D1_TIGER_DIR=<BullShcript checkout> node --test test/story_batch14.test.mjs
D1_BUNDLES_DIR=<content export> node tools/story-gen/gen.mjs        # regenerates this folder and its siblings, byte for byte
```

The compile tests need only BullShcript; the replays skip, saying so, without `D1_BUNDLES_DIR`.
