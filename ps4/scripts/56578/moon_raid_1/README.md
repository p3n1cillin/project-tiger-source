<!-- SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project -->
<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
# moon_raid_1: the project's own Crota's End scripts (build 56578)

BullShcript source for the Crota's End raid (world `moon_raid_1`; activities 15, 16, 620 and 624). They are **ours**: written for this project from the rows of
the content export and what the content says of the characters and objects behind them, the order of the encounters in the reference notes and the community's
description of the raid. They are not Bungie's scripts and nothing here is copied from one. It is the raid's own folder: load it with
`D1_SCRIPTS_DIR_FOR=moon_raid_1=<this folder>`.

**What has been seen.** The replay below runs the scripts from the bridge on, on the content export and with a made-up client: no emulator, no game, no player. In the
game (56578) the bridge, the hall and Ir Yut's part have each been played to their end once. What Ir Yut does when her song is over killed nobody there: open. Crota has
been fought and not beaten: he rises, goes from place to place, his Swordbearer comes, and the Oversoul is called when somebody falls. The three times it came down one
Guardian fell two or three seconds later, not the party: open.

## Layout

| Path | What it is |
|---|---|
| `es/moon_raid_1/moon_raid_1.es` | the root: the six phases in order, their slice regions, and what the two bosses' room needs from the root (crystal, throne, barriers, the Oversoul) |
| `es/moon_raid_1/moon_raid_1/moon_raid_1_missionN.esp` | one file per phase (objective, triggers, the flow of the phase) |
| `es/moon_raid_1/moon_raid_1/raid1_*.es` | one file per encounter bundle (squads, objects, the encounter's flow) |
| `es/moon_raid_1/moon_raid_1/moon_raid_1_audio.es` | the raid's cues, a bundle of its own |
| `es/moon_raid_1/*.esu` | small classes for rows that come in groups (objective, bridge pieces, plates with their totems, a totem, crystal, throne and Oversoul, barriers) |

Every file begins with what happens in it, what of that comes from the rows, what is ours and what is not written.

## The raid, phase by phase

| # | Phase row | Region (slice set) | Encounter bundle | What happens | Over when |
|---|---|---|---|---|---|
| 1 | `raid1_hellmouth_descent_phase` | hellmouth_raid (16) | none (rows of the root) | the bridge over the pit; its file says how much of it is written | `pt_bridge_complete` |
| 2 | `raid1_abyss_maze_phase` | abyss (0) | `raid1_abyss_maze` | the dark maze; its file says how much of it is written | `pt_phase_complete` |
| 3 | `raid1_lens_bridge_phase` | lens (32) | `raid1_lens_bridge` | plate and two totems hold the bridge; the Swordbearer's sword carries one over, who kills the Gatekeeper; again until nobody is left behind; two Ogres | somebody goes through the door (`pt_raid1_lens_bridge_complete`) |
| 4 | `raid1_lens_hall_phase` | lens (32) | `raid1_lens_hall` | thrall without end, two walls held by Shriekers, a chest behind a door that shuts | somebody is through (`pt_raid1_lens_hall_complete`) |
| 5 | `raid1_lens_council_phase` | lens (32) | `raid1_lens_council` | Ir Yut sings; two Wizards and two Shriekers shield her | she is dead |
| 6 | `raid1_lens_finale_phase` | lens (32) | `raid1_lens_finale` | Crota: swords, his shield, the Oversoul when somebody falls, the chalice | he is dead: `set_activity_complete()` |

Who falls in the hall gets up again. The bridge, Ir Yut's part and Crota's are darkness zones (`@hard_wipe()`): a wipe begins the phase again at its spawn
point (`set_respawn_point`). How the party gets from the Abyss to the bridge is not in the files from the bridge on.

**The host's part.** The scripts from the bridge on use what the Vault of Glass's do (hop-ons, squads that are taken away, object states, the hard wipe):
`D1_AH_SCRIPTS_ROWS_ACTIVITIES` has to name the four activities, as the full-game profile does. What the hall's chest pays (by the incident the chest names in the
content) and that the bridge is over when the hall begins stand in `activities/definitions/raids.json`, beside the raid's encounters.

## Where each thing comes from

**row** = a row of the 56578 content export, or what the content says of the thing a row names; **notes** = the reference notes in
`ps4/fixtures/56578/activities/sequences/raid-crotas-end.json` (times, slice sets, group hashes and trigger names of one run on another build);
**community** = Destinypedia and players' knowledge, unverified; **ours** = an arrangement we chose.

| What | Source |
|---|---|
| Bundle, region, phase and member names | row: the FNV-1 of each name is the hash there (checked in the test) |
| The phases' order | notes (the order of the triggers); the bundle lists them alphabetically |
| Which encounter belongs to which phase, and which squads, objects, volumes, timers and effects it has | row (by their names) |
| Where squads stand and what each of an objective's tasks is for | row: the places of the squads and of the tasks' firing areas |
| How many of a squad come | ours where a row has one cell and no count; `@member_counts` names the ones we set |
| Every number of seconds, every "no more than so many" | ours: open values, named constants at the top of each file. One is read from the notes' times: that the hall takes seconds, not minutes |
| What the sword is, who leaves it, that only it hurts a Gatekeeper, and Crota on his knee | row: it is in those characters and in the sword itself; no script does it |
| The Hellmouth and the Abyss | what the headers of their files say |
| The flow of the bridge, of Ir Yut's guards, of Crota's fight | community |
| Ir Yut is `sq_boss`, Crota is `sq_ultra_knight` | row: what they are made from |
| The two bosses' abilities by hash | the names `root` and `meteor_strike` are cracked; the one that ends Ir Yut's song (`0x0E4F575F`) is not |

## Open values worth a recording

In the order they would change the scripts most: how long a piece of the lens bridge takes and whether the far plate answers to fewer than three; the length of
Ir Yut's song and what starts it; the time between Swordbearers, how long Crota stays at each of his three places, and what makes him enrage; how many of each squad
come and when the next do.

## Not written

Each file ends its header with its own list. The larger things: the raid's last version (`sq_final_*`, `obj_finale`, `sq_ogres`, the Gatekeepers in Crota's room),
Crota's performances (`perf_ultra_knight` has no names in the rows), the wall across the chasm (`o_nutblocker`), the `tv_no_rezzing_*` volumes, `o_ghost_hall_door`.

## Doors, bridges and the way to the third part

One run of the live capture moves these, and the script orders them to 1 once they are made: the eight pieces of the Hellmouth's bridge, the seven of the
Abyss' bridge, and the Abyss' sigil controller and door controller. The builds are timed as in that run: the Hellmouth's 32 s after its sigil, the Abyss'
60 s after the plate. The run also powers the Abyss' pieces one by one, which we cannot order, so ours makes each of those then.

The Abyss ends at a wall. The server moves the party from there to the Bridge itself (`D1_AH_SCRIPTS_HOST_MOVES`), as the capture's server does.

The hall's chest door shuts a minute after the party came in in that run. Here it stays open, so nobody misses the chest or is shut in.

The Bridge asks for six, as in the original. With fewer in the party it asks for fewer (`near_hands`, `far_hands` in `raid1_lens_bridge.es`); that is ours.

## Run it

```sh
node --test test/moon_raid_1.test.mjs          # in tools/script-host; the replay needs D1_BUNDLES_DIR
```

`D1_BUNDLES_DIR` is the content export folder holding `moon_raid_1.json`. Without it the test compiles the folder and skips the replay with a note.
