<!-- SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project -->
<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
# King's Fall (`raid_epiphany`) mission scripts, build 56578

A project-authored BullShcript script for Destiny 1's King's Fall raid (activities 160, 161, 621 and
625, world `raid_epiphany`). It runs on the script-host sidecar ([`tools/script-host`](../../../../tools/script-host)).

## Provenance

- **Not Bungie's script.** No reference notes for this raid exist in Fukugen Daihon, and no
  file is copied here; where the scripting API allows only one shape (an objective's incoming, active,
  complete), the code has that shape in our own order. This one was written for this project from two inputs: the **row names of the game's
  own content** (the 56578 activity-bundle export, local only, never in this repository) and the
  **community's description of the D1 raid** (Destinypedia: King's Fall, Warpriest and Golgoroth pages,
  read 4 Dec 2026; D1 parts only, D2 changes excluded). Fukugen's scripts were read only for the
  conventions (decorators, phases, objectives, archetype classes); no text is taken from them.
- `raid_epiphany_objective.esu` uses only the player-objective and sequence API (set_incoming,
  set_active, set_complete, clear; start, is_done) in our own order. How long a line may hold the
  objective is unknown: its 15 s limit is our placeholder, marked as an open value.
- **The shared `story_common` binder is not in this folder.** The bundle's lifetime rows need it and it
  is functionally the reference notes' binder (the rows dictate it), so this repository does not carry
  it: the loader takes it from the local shared-scripts folder (`D1_SCRIPTS_DIR`). Nothing from that
  folder is in this repository.
- **Offline, and one whole run in game with the lab assist.** It compiles, and it replays from phase 0 to
  `activity_complete` in the sidecar against the content export with the lab assist releasing player-only
  waits. In game it ran whole once on 5 December (kfh3, run 20261205-094522Z): all nine phases in order to
  the results screen and CONTINUE, with the lab assist doing the encounter mechanics (synthetic: nobody
  played it), on a save with the unlock flags the client's permission gate asks for (+435, -3390, -307).
- The mechanics are the community's description, level-matched to the rows; where a
  number is not a content row it carries a `community (Destinypedia), unverified` comment.

## How the names were found

- Each encounter's bundle hash is `fnv1` of its file name. Candidate names of the form
  `raid_epiphany_<x>` were hashed against the export's 30 bundle hashes; nine match: the root
  (`raid_epiphany` is the phase bundle) and `ring_of_blood`, `platforming`, `control`, `knight_boss`,
  `chamber`, `ogre_boss`, `scepter`, `oryx_boss` and `traps`. The other 21 bundles (block, deck, hold,
  tower, canal gateways, shared object bundles) are not named by any candidate and are not scripted.
- The root declares the nine phase rows (type 60, in bundle `raid_epiphany`).

## Encounter to phase mapping

Order is from the D1 raid's flow, matched to the rows. Slice sets pair as the raid does: Totems and
Warpriest share a slice set, so do the maze and Golgoroth, and the Daughters and Oryx.

| # | Raid encounter | Phase row | Encounter bundle (slice set) | Evidence |
|---|---|---|---|---|
| 1 | Hall of Souls | `ring_of_blood_phase` | `raid_epiphany_ring_of_blood` (72) | six `epiphany_statue_lock` rows, statue defenders, portal defenders and teleporters, chest |
| 2 | Hive ship jumps | `platforming_phase` | `raid_epiphany_platforming` (16) | the phase row has no rows of its own; its bundle is the canal: cutter ships in stages, four door plates, a canal door, a secret door. The control phase has a `quarantine_canal` volume, so the canal precedes it |
| 3 | Totems | `control_phase` | `raid_epiphany_control` (64) | light and dark crystals with sentinels, aura monitors, light/dark spawners, a sigil plate, `t_damage_dark/light` |
| 4 | Warpriest | `knight_boss_phase` | `raid_epiphany_knight_boss` (64) | `sq_ultra_knight`, three monoliths with glyph plates, four waves, `enrage_timer`, `seq_roar` |
| 5 | Golgoroth's maze | `chamber_phase` | `raid_epiphany_chamber` (32) | `po_defeat_minibosses` and `sq_relic_knight[2]`; four plates and a chamber end; a sigil door that three object monitors (thrall, anchors, relic knights) govern. Weakest mapping: the maze itself has no row |
| 6 | Golgoroth | `ogre_boss_phase` | `raid_epiphany_ogre_boss` (32) | `sq_ultra_ogre`, six waves, `boss_pool`, `hardmode_pool[6]`, `enrage_timer`, dark artifact with six runes |
| 7 | Transept | `traps_phase` | `raid_epiphany_traps` (144) | six spine platforms, ram-rod traps, three ziggurat plates, a door to the transition. The scepter phase has a `quarantine_traps` volume, so traps directly precedes the Daughters. Reading the "traps" bundle as the Transept is ours |
| 8 | Daughters of Oryx | `scepter_phase` | `raid_epiphany_scepter` (120) | `sq_twin1/2`, four ziggurats and four rings of floating platforms, snipers |
| 9 | Oryx | `oryx_boss_phase` | `raid_epiphany_oryx_boss` (120) | `oryx.sq_dead_king`, `oryx.pocket_dimension.sq_oryx_incarnation`, portals, `aura_knight_spawner`, `chest_reward`, `chest_reward_alt_win` |

Regions: each phase's `@phase` region is the **region hash of the slice set** it plays in, from the
export (slice sets 72, 16, 64, 32, 144, 120), written as a hash literal; BullShcript takes `0x...`
for a slice name that never cracked, and the replay confirms each phase's slice hash equals the
export's. The region names (`block`, `deck`, `hold`, `tower`) are not used: the export's `block`,
`deck`, `hold` and `tower` slice sets hold none of the encounter bundles. The start slice is the Hall
of Souls' (slice set 72): that is the first phase's slice set, **not** confirmed as where the raid
starts.

## What each encounter does

Every wait is on something the rows can answer (a squad's `alive_count()`, a boss member's
`is_alive()` and `get_health_fraction()`, a player monitor or trigger, an interactable). Squads are
placed with their authored defaults.

1. **Hall of Souls.** Hallway squads and barriers stand; six statue locks, each two interactables,
   open in three rounds of two (each round brings its own defenders); then the portal teleporters
   appear, the portal defenders come through, and when they are dead the doors open and the chest
   rows appear. The phase ends at `pm_rob_complete`.
2. **Hive ship jumps.** Cutter ships appear in stages as the party reaches each (`pm_canal_cutter_*`),
   with Hive on each side (triggers, spawner archetypes); once the mid Hive is clear the last cutters
   appear; the canal door opens when all four door plates are held.
3. **Totems.** Door to the Basilica; the Hive and the two crystals; the light and dark sides each
   take a Brand (aura monitor) to the sigil plate and step off, ten times a side; each deposit lights
   the gate runes by its share; then the chest and the exit.
4. **Warpriest.** Three glyph plates held wake him; four waves (anchors, trash, backfill from the row
   counts); between waves the Oculus: a monolith is raised and the party must be behind it, then it is
   spent; then he must die. `@hard_wipe()` is armed; the enrage timer runs.
5. **Golgoroth's maze.** Thrall, anchors, artifact guards, then the relic knights at the sigil; first
   lock sequence; the four plates in order; the door sequence; the way out.
6. **Golgoroth.** Wakes when the party is at the dark artifact; thrall, wizards and the boss pool;
   six waves each with an exploder squad (one dark-artifact rune per wave); the Taken join below a
   quarter health; then he must die.
7. **Transept.** Six platforms along the spine with the ram rods at their points, the notch boss,
   three lure triggers each followed by a ziggurat plate, the door when the party is on the last one.
8. **Daughters.** Twins, turrets and snipers; four runs, one per ziggurat (plate held, ring built,
   a thrall squad); each run ends at the stolen-from Daughter's death or the minute; both twins must
   be dead after the last ring.
9. **Oryx.** Five platform cycles (a Light-Eater ogre and its adds, the aura knight, the party on the
   platform's sigil), the Blight and the Shade of Oryx at half health between the third and fourth,
   then Oryx must die. Then: the objective completes, `set_activity_complete()`, the chest rows, and
   the lifetime's `end_game(30)`.

## Values that are not content rows

All carry `community (Destinypedia), unverified` in the script:

- ten Brand deposits per side (Totems); three rounds of two statues (Hall of Souls); three plates
  (Transept); the one-minute run (Daughters); five Oryx phases and the Blight at half health; the
  Taken at a quarter health (Golgoroth); a ten-minute Warpriest timer (the sources disagree: "four
  shooting rounds" or "ten minutes"; both are used, the timer only runs).
- Counts taken from rows instead: six statue locks, three monoliths, four waves and four backfills,
  six waves and six runes, four door plates, four ziggurats, three lure triggers.
- Oryx cycles: five is the community's; four platforms come from the rows, so which platform the fifth
  cycle uses is our guess (it wraps to the first, whose squads are brought back with `respawn()`, which
  BullShcript's NATIVES.md describes as bringing a squad back up to the number placed, never placed
  twice). The aura knight likewise is placed once and respawned.
- Test budgets (assist 20 s, 3600 s limit) are ours. `end_game(30)` follows the #506 scripts' usage
  (unverified). Neither is a content or community value.
- Armed hard wipes (Warpriest, Golgoroth, Daughters, Oryx) are our guess; retail's flags are unknown.
- The order of squads within a round and which wave answers which round are ours, not data.

## Open items

- **Region names.** 15 of 19 slice sets have no cracked region name; hashes are used. State hashes of
  the slice sets match no phase name, so each phase's state in its slice is the compiler's
  (`fnv1(phase name)`) and has not been checked against the content.
- **Start slice and pre-raid content.** The block slice (courtyard, catacomb, mezzanine, sentries,
  taken blights), the deck and hold (Cabal ship rows), the tower gateway and the object bundles are not
  named by any bundle candidate and are not scripted.
- **Not written** (no unambiguous rows or no way to see them): statue relic keys and
  `o_receptacle_start`, the fire floor, Taken blight spawns (all `blight[]`, the Hard-mode and
  Taken-at-time features: no `taken_blight` archetype is loaded from this folder), `hardmode_pool[]`,
  light buckets, the lurk and psion turrets, the phylactery, the Warpriest's Brand and Oculus damage
  rules, Oryx's berserker knights (Hard), skivers, chimeras, lurks, missile barrage, dropship, portals and
  enrage timer, the Daughters' death squads and Taken Vandal, the knockback pads, the slam dunk and
  secret platforms, all `ho_*` hop-ons and `of_*` filters, and the doors (type 22 `d_*` rows have no
  native). Difficulty (Normal/Hard) is not read.
- **Row shadowing.** The runtime resolves a member in the encounter's own bundle first and then in the
  others, so `o_lure[]` (Transept) is shadowed by Oryx's scalar `o_lure`, and `sq_visage[]` by the
  Warpriest's `sq_visage`. Both are left undeclared in the other encounters.
- **Assist note.** `sleep_until_timeout` is never assisted by the sidecar, so the Daughters'
  minute is real script time in the replay.
- **Chest order.** The Oryx phase completes the activity first and creates the chest rows in the
  same tick (`chest_reward_alt_win` is not used: nothing says what an alternative win is).
- **Row names.** The scripts use the content's own row identifiers (squad, object,
  monitor names), which are game identifiers; they carry no values, assets or text.

## Loading it

`scripts.mjs` takes a folder with `es/<destination>/...` under it; this folder is such a folder
(destination `raid_epiphany`). The encounter and mission files sit one level below the root
(`es/raid_epiphany/raid_epiphany/`) on purpose: the root and the shared helper archetypes (`*.esu`)
are in `es/raid_epiphany/`, the encounters and phases in the activity folder, as the reference notes
lay out a world and an activity. The folder has no `story_common` binder: when an activity loads from a
`D1_SCRIPTS_DIR_FOR` folder and `D1_SCRIPTS_DIR` is set, the loader also takes the shared files this
folder lacks (`bs/activities/common/`, `es/utility_scripts/`) from `D1_SCRIPTS_DIR`, this folder winning
on a conflict, and logs which came from where. **`D1_SCRIPTS_DIR` is therefore required**, pointing at
the local shared-scripts folder.

```sh
D1_SCRIPTS_DIR=<fukugen 56578 folder> \
D1_SCRIPTS_DIR_FOR='raid_epiphany=<repo>/ps4/scripts/56578/raid_epiphany' \
D1_BUNDLES_DIR=<content export folder> \
D1_AH_SCRIPTS_ASSIST=20 \
  <the activity host, as for any other activity>
```

`D1_SCRIPTS_DIR_FOR` names the folder for activity `raid_epiphany` only. The activity ids 160, 161,
621 and 625 name this world; a lab run reaches it by remapping an activity onto 160 (the lab recipe
uses `164:160`).

## Tests

`node --test` in `tools/script-host` runs `test/raid_epiphany.test.mjs`: licence headers, the folder
compiles with no errors and starts `raid_epiphany` with nine phases in order, and, with
`D1_BUNDLES_DIR` and `D1_SCRIPTS_DIR` set (it skips with a printed reason otherwise), the offline replay with assist 20 seconds from
phase 0 to `activity_complete` through the nine phases in order, nothing unresolved, no failed
thread, every assist logged.

## The wait on a squad (ours)

**Ours, a stand-in: how long to wait on a squad the client never senses is not in the game's data.** The waits on squads in this world's encounter scripts (`squads_dead()` and `fight()`) go through one shared rule, written in `raid_epiphany_squadwait.esu` and in the `carry_clock` thread of each script that waits on squads.
- A squad counts as fallen only after the client reported it alive (`was_reported_alive()`: a count above 0 for this placement; the placed roster does not count, and a 0 reported before the squad spawned is not a kill) and its count (`alive_count()`, or `count_at_firing_area()` when a named member keeps the roster up) has then held at 0 for 3 s (`held_down()`, measured by the host from the client's own reports; a count above 0 in that time starts the 3 s again). A squad reported alive has no cap.
- A squad the client has not reported alive (never reported, or reported only at 0) more than 60 s after ITS OWN placement is carried on: the wait ends and the script writes one line, `raid_epiphany: the client never reported <squad> alive within 60 s of placing it, carrying on`, never earlier, never for a squad that is not placed, never twice; a new placement (after a hard wipe) starts the 60 s again. No squad is carried on until the client has reported at least one squad alive in this world (`reports_flowing()`); until then every wait holds and one line per 60 s says "no squad report from the game yet in this world: waits hold".
- Never carried on: a boss (a one-member squad whose row name ends in `boss`, `boss_squad`, `miniboss` or `ultra`, with none of cloud, trash, add, minion or wave in it; ours, the export has no boss flag) and the squads of the world's last kill wait before its end (computed by the generator from the phase scripts). They log what they wait for every 60 s. Also never carried on: the squads of the world's last kill wait(s) before its end (and, for a phase that ends on an interaction, the fight before it), and the named bosses of the footage of the original (carry.mjs NAMED_TARGETS; The Coming War's Taken knight, Syrok).
- Not waited on: a squad whose members are all transport archetypes (dropship, pilot, skiff, cloud) AND that is a vehicle (its archetypes include a dropship, skiff or cloud, or its name holds dropship, drop, skiff, cutter, hawk, cloud or harvester; a name with pike, tank, cyclops, minion or anchor never is (bar a harvester), nor is a boss that is not a skiff). It is placed as before; the script says "not waited on (transport)" once per run. A squad with no member archetype in the export is not tracked: it keeps the plain count, released at once.
- Open, not seen: a squad re-placed after a hard wipe at the same count may not be re-reported by the client; a never-carried squad would then hold.
- Open, not changed: footage of the original shows a mission-end countdown of about 30 s after the complete banner (one observation); ours waits 3 s before set_activity_complete().
- Every wait writes a line when it starts and one naming what released it. The 3 s, 60 s and 60 s, the boss and transport rules and the carry-on itself are open values of ours. No clock completes a mission or an objective. A squad of this world that the scripts wait on in another way (a hand-written wait) is not covered. Offline results only: nothing here says how it plays in game.

## A party already past the spot (ours)

Ours: phases 1, 2, 5, 7 ended on a spot on the way out. That wait now also ends when the client reports a later area past the spot (the host says which area bundles are active), so a party that ran or fell past the spot is not held. No timer, and no earlier fight or console wait is touched. Only waits in the phase scripts are covered, not those inside the encounter files. Offline results only: nothing here says how it plays in game.

## Volume switches taken from a recording of the original

Kill, damage and respawn zones (trigger groups), written by `tools/script-host/tools/strike-gen/recorded.mjs`, each with its
volume. The switch is recorded; the moment of ours that stands for it is ours. The host sends the volume in every activity
once its row settings are wanted (`D1_AH_SCRIPTS_HOP_ONS`).

- `raid_epiphany_ring_of_blood`, `sc_hall`: off `fire_floor.remove_fire_debuff_toggle`, `fire_floor.safe_area_back_toggle`, `fire_floor.safe_area_left_toggle`, `fire_floor.safe_area_right_toggle`, `fire_floor.safe_area_middle_toggle`, `fire_floor.safe_area_bottom_toggle`
- `raid_epiphany_ring_of_blood`, `sc_hall` after `teleporter_source.create()`: on `fire_floor.remove_fire_debuff_toggle`; off `fire_floor.fire_floor_back_toggle`, `fire_floor.fire_floor_left_toggle`, `fire_floor.fire_floor_right_toggle`, `fire_floor.fire_floor_middle_toggle`, `fire_floor.fire_floor_bottom_toggle`, `fire_floor.center_left_toggle`, `fire_floor.center_right_toggle`, `fire_floor.bottom_left_toggle`, `fire_floor.bottom_right_toggle`, `fire_floor.stairs_left_toggle`, `fire_floor.stairs_right_toggle`, `fire_floor.top_volume_toggle`
- phase 3, `main` after `sleep_until(light_deposits >= deposits_needed and dark_deposits >= deposits_needed)`: off `control_phase.t_damage_dark`, `control_phase.t_damage_light`
- `raid_epiphany_control`, `begin`: on `toggle_apply_dark`, `toggle_apply_light`
- `raid_epiphany_control`, `reveal_chest`: off `toggle_apply_dark`, `toggle_apply_light`
- `raid_epiphany_knight_boss`, `sc_warpriest` after `boss_dead = true`: off `t_phylactery_kill_volume`
- not ordered, a damage zone, and whether somebody stands in it at that moment is not known: `control_phase.t_damage_dark` on, `control_phase.t_damage_light` on, `t_phylactery_kill_volume` on
- not ordered, a fire floor the party walks on, whose cycle no script of ours runs: `fire_floor.fire_floor_back_toggle` on, `fire_floor.fire_floor_left_toggle` on, `fire_floor.fire_floor_right_toggle` on, `fire_floor.fire_floor_middle_toggle` on, `fire_floor.fire_floor_bottom_toggle` on, `fire_floor.center_left_toggle` on, `fire_floor.center_right_toggle` on, `fire_floor.bottom_left_toggle` on, `fire_floor.bottom_right_toggle` on, `fire_floor.stairs_left_toggle` on, `fire_floor.stairs_right_toggle` on, `fire_floor.top_volume_toggle` on
