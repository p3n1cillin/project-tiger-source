<!-- SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project -->
<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
# raid_promise: the project's own Wrath of the Machine script (build 56578)

BullShcript source for the Wrath of the Machine raid (world `raid_promise`; activities 380, 381, 622
and 626). It is **ours**: written for this project from the rows of the content export and the
community's description of the raid (Destinypedia: Wrath of the Machine and Aksis pages, read 4 Dec 2026;
D1 parts only; the Aksis page's timers are uncited). It is not Bungie's script and nothing here is copied from one
(there is none for this world; where the scripting API allows one shape, such as
an objective's incoming, active and complete, or the mission skeleton, the code has that shape in our own
order). It is the raid's own folder: load it with `D1_SCRIPTS_DIR_FOR=raid_promise=<this folder>`.

## Offline verification

Run `node --test tools/script-host/test/raid_promise.test.mjs tools/script-host/test/server_farm.test.mjs` from the repository root.
The replay needs a built BullShcript checkout and local bundle exports.
The replay supplies client events and assists some waits. It cannot verify a native clear.

## Encounter assumptions

The Foundry and Siege Engine ship scripts build on Project Tiger source revision 3938a73.
Voltage deliveries, charge throws and shield breaks use that revision's incident mappings.
The Foundry credits a named station interaction by the same player within one second.
An unnamed interaction can identify a single active station within one metre of the
reported object position. The interaction alone cannot fill a meter. A local adapter can optionally supply a station name with the delivery.
The three dispenser objects are matched to station volumes by containment. An excess
delivery at a known full station cannot spill into another. In each polling interval
the script credits identified stations first. For an unlocated delivery it
uses the last station occupied by a full-Voltage carrier, as in #2524. That
hint is consumed once per batch. If the station is full or no zone was
reported, the first available meter gets the delivery. Death or departure clears the player's
pending station interaction. The Foundry opens with one group per lane and sends
reinforcements on the first delivery of each charge cycle. All 40 beacons return with
the meter reset after a damage window. A shield incident, a positive
shield reading followed by zero, or health loss after a throw can start a damage window.
The provisional 15% retreat threshold follows the [Gameranx boss guide](https://gameranx.com/features/id/75569/article/destiny-rise-of-iron-how-to-beat-all-wrath-of-the-machine-bosses/).
The three station filters track carriers, so they cannot distinguish Voltage
Eaters for a drain. The Eaters still receive their lane tasks. Individual
delivery attribution, Voltage expiry and the health threshold need native verification.
The local helper imports the hosted wipe settings. These also enable the reports
that the station filters and Siege Engine delivery checks need.

## Missing encounter reports

The following limits are provisional safeguards for build 56578. A report
can release the wait early. None of these timings has native verification.

| Waiting for | Fallback |
|---|---|
| Vosik shield break after charging | After 50 seconds open the damage window. Retreat still depends on health. |
| Three Siege Engine installations after the captain falls | After 120 seconds stop replacing parts, clear remaining parts and enable the rig. A fresh exit crossing is still required. |
| Vent destruction after the required Servitors fall | Close the exposed set after 60 seconds and continue the round. |
| Aksis shield after the Servitors fall | Open the stun window after 60 seconds. |
| Aksis defeat in final stand | Allow 30 seconds for squad confirmation. A boss never reported alive can be missed by the client. For a previously live boss, accept either confirmed defeat or the named actor's death. |

## Splicer’s Den

The [encounter guide](https://www.destinypedia.com/Wrath_of_the_Machine)
describes a missed monitor triggering density, a maximum of two lit rooms and a switch
inside each. The client must report the throw, screen destruction, boss shield change,
doorway target destruction and boss death. A lit room alone offers no protection.
The provisional windows are 2 seconds after a throw, 10 seconds to hit the monitor,
6 seconds between volleys, 15 seconds for damage and 10 seconds to reach shelter.
The script treats a shield incident or a positive-to-zero shield edge as a break.
The force_field object and d_force_field device are distinct rows. A native test
must still establish whether the object actually reports damage and the device seals
the room. Challenge-specific direct charge hits are not inferred from ordinary shots.

## Layout

| Path | What it is |
|---|---|
| `es/raid_promise/raid_promise.es` | the root: the ten phases in order, their regions, the lifetime start |
| `es/raid_promise/raid_promise/raid_promise_missionN.esp` | one file per phase (objective, triggers, the flow of the phase) |
| `es/raid_promise/raid_promise/raid_promise_<name>.es` | one file per encounter bundle (squads, objects, the encounter's flow) |
| `es/raid_promise/*.esu` | small classes for rows that come in groups (objective, chest, jump scare, cutscene, monitors, safe houses, turret, cannon captains, Servitors, pillars, the boss group) |

## The binder is written from the rows

The world's own group (`0x24c67333`, the FNV-1 of `raid_common`) holds the lifetime, the lifetime timer,
the scoreboard, `players[0..15]` and `hard_wipe_globals`. No script of this folder is its script. The
script host writes the binder in memory from the rows (`synthesiseLifetimeBinders` in
`tools/script-host/src/scripts.mjs`); nothing about the binder is stored in this repository.

## Provenance of each thing

Labels: **row** = a row of the 56578 content export (local only); **community** = Destinypedia, D1
parts, unverified; **restored** = follows the #506 scripts' usage, unverified; **ours** = an
arrangement we chose; **inferred** = a reading of ours with the way to confirm it; **open value** = a
number nothing gives us.

| What | Source |
|---|---|
| Bundle names `raid_promise`, `raid_promise_foundry`, `_nest_boss`, `_horizon`, `_guard`, `_guard_boss`, `raid_common` | row: each is the FNV-1 whose hash is the bundle's group id (checked in the test) |
| Region names `z_foundry` (slice set 168), `z_nest` (192), `z_horizon` (184), `z_guard` (176) | row: FNV-1 of the names equals the slice sets' region hashes (checked in the test) |
| Slice set 72 (region hash `0x7abd9857`, name not cracked), where both Guard encounter bundles load | row; the two Guard phases that need those bundles are written in the hash literal |
| The ten phase rows, their objectives, completion triggers and monitors, member names | row |
| The three chains' inner order (nest, nest boss, nest exit; horizon cinematic, horizon, trench; guard caves, guard, guard boss) | the rows' names |
| **The order between the chains: Foundry, Nest, Horizon, Guard** | community (the raid's boss order); **ours** here: the data does not give it and no capture exists |
| Start slice `z_foundry` | **ours**: the first phase's own region; the export's start slice is a stand-in (slice 0) |
| Which encounter bundle belongs to which phase | inferred by name (`raid_promise_foundry` with `foundry_phase`, and so on); the horizon cutscene row is in the horizon bundle, so the cutscene phase plays it |
| Guard caves written in `z_guard` and run until the third air lock's volume | ours: the phase has no complete trigger of its own |
| Boss of the Foundry and the Den is Vosik, of the war rig the Siege Engine, of the last fight Aksis | community: no row names any of them (`sq_machine`, `boss`) |
| Voltage charges, SIVA charges, cannon colours, safe rooms, Critical SIVA Density, pillars | community; only the pieces that have rows are written |
| Four Foundry waves (arrival and three charging cycles) | inferred from the counts |
| Rotating Den dispenser banks and monitors until a shield break or missed screen, with the second squad group below half health | bank order and half-health threshold provisional |
| The first stage of the war rig stepped through the seven progress triggers | ours: the trigger order is the rows' index order. A later trigger counts for the ones before it, and after the first one the next step comes by itself after 120 s |
| The Engine's cutscene starts when somebody is in `pm_cinematic_start`, or after 120 s, and is over 30 s after the first player saw it to its end, or after 180 s | the monitor is a row of the same bundle; that the film starts there is the community's account; the times are ours |
| A cannon Captain comes again 45 s after the last one fell while the Servitor of his colour stands. A Captain or Servitor the game has not reported alive after 60 s is not waited for | ours: a lost cannon left a Servitor nobody could bring down |
| Aksis cycles three lane sets. Each round waits for Servitor defeats and a fresh shield break or its timeout. Three stuns extend damage before density. Final stand begins at five percent. | Community sequence, provisional timings and row bindings, offline only |
| Two unused rooms offered per warning when available. A reported destroyed doorway object seals its room and excludes that volume from the wipe | doorway switch identity, device polarity and filter effects unverified in game |
| Foundry uses normal respawns | Keep the initial yard outside the hard wipe to avoid racing normal respawns. |
| Respawns after each clear | The Den and Aksis disarm the darkness zone when their encounters clear. The Engine requires the exit crossing after repair. Containment closes the last vent set. The client row and host countdown disarm together, and the next fight restores its own rule. Tested offline with delayed loot and cache collection. |
| Hard wipe armed in the nest boss, horizon, guard and guard boss phases | Retail flags remain unverified. |
| Wrath hard wipe | The script session discards player monitor counts, whole-team occupancy and safe-zone counts. The host accepts the next client occupancy even when identical to the previous attempt. The Den waits for fresh entry and the Engine needs new part pickups and checkpoint reports. Offline tests cover all four encounters. |
| `end_game(30)` | restored: follows the #506 scripts' usage, unverified |
| the 15 s limit on each objective line (`raid_promise_objective.esu`) | open value: a placeholder of ours |

## Phase to encounter mapping

| # | Phase row | Region | Encounter bundle (group) | Completes on |
|---|---|---|---|---|
| 1 | `foundry_phase` | z_foundry | `raid_promise_foundry` (0x9248431d) | `pt_complete_phase` once Vosik has left |
| 2 | `nest_phase` | z_nest | none (jump scares in the root) | `pm_complete_phase` |
| 3 | `nest_boss_phase` | z_nest | `raid_promise_nest_boss` (0x9d51e118) | `pt_complete_phase` after the boss falls and the chest stands |
| 4 | `nest_exit_phase` | z_nest | none (hallway squads and jump scares in the root) | `pt_complete_phase` |
| 5 | `horizon_cinematic_phase` | z_horizon | `raid_promise_horizon` (0x89ee93a7), the cutscene only | the cutscene is done, or its time is up |
| 6 | `horizon_phase` | z_horizon | `raid_promise_horizon` | `pt_encounter_complete`, then `pm_spawn_loot` and the chest |
| 7 | `horizon_trench_phase` | z_horizon | none | `pt_complete_phase` |
| 8 | `guard_caves_phase` | z_guard | none (maze squads and puzzle in the root) | the third air lock's monitor (ours) |
| 9 | `guard_phase` | 0x7abd9857 | `raid_promise_guard` (0xc51f1499) | fresh `pt_boss_start` after three containment rounds and the reward |
| 10 | `guard_boss_phase` | 0x7abd9857 | `raid_promise_guard_boss` (0x3b251237) | the boss falls: `set_activity_complete()` |

## Run it

```sh
node --test test/raid_promise.test.mjs      # in tools/script-host; the replay needs D1_BUNDLES_DIR
```

`D1_BUNDLES_DIR` is the content export folder holding `raid_promise.json`. The test compiles the
folder (no errors), checks the region and bundle hashes against the export's slice sets, then replays
from phase 0 with the lab assist at 20 s (`squad`, `trigger`, `interactable`, `cinematic`, `ready`,
`destructible`) and expects the ten phases once each, in order, `activity_complete` and `ended`, with
every member bound to a row, no failed thread and every assist logged. `D1_REPLAY_TIMES=1` prints the
time each phase began and the assists. The replay supplies deliveries, throws, Den shield and defeat reports, and Siege Engine pickup and release reports. Separate tests send client reports with assistance disabled.

## Not written (open items)

- Rows left unused: the root's phase-less rows (some devices, `ho_*falling`, sidewalk damage,
  rig danger volumes, kill volumes); unwired devices, hooks and filters; the object monitors (`om_*`); the squad groups (`sqg_*`),
  firing areas, performances and action points; the audio bundle `raid_promise_audio`; the
  resurrection prototype, the type-56 skiff flight paths and the Guard bundle's cannon objectives.
- The [containment walkthrough](https://www.destinypedia.com/Wrath_of_the_Machine)
  describes two, three and seven cores. The Guard bundle owns seven exhaust vent
  objects and devices. Their identity as cores and which ones light first are
  provisional. Both encounters share the elemental squads of the Guard Boss
  bundle. The host checks observed Servitor defeats and each exposed object's
  destruction independently. It opens the reward after the last set.
  A zero count leaves the scripted placement intact. Completed sets are
  removed before their next use so the host sends new placements. Tests
  check the repeated sets during the seven-core round, the transition
  into Aksis and a fourth shield cycle.
  The Foundry, Den and Aksis lane squads rotate independently. When a
  lane returns, the script removes and replaces its squad if the client
  reported it alive and then at zero for three seconds. Offline tests
  compare placement times for a cleared lane and a surviving lane.
  The three-second threshold and in-game respawns still need verification.
  Turrets return on a fifteen-second cooldown in Heroic layouts. The
  [Heroic guide](https://stevivor.com/guides/destiny-rise-iron-heroic-wrath-machine-raid-guide/)
  describes recurring turrets. Offline tests cover all four activity hashes.
  The matchmaking bots infer a cannon's element from the defeated Captain.
  They look for one new loose item within three metres, confirm its owner
  after requesting pickup, and aim at a matching live Servitor. A separate
  carrier can take a fresh Servitor drop to an exposed core or throw it at
  Aksis. The offline cannon simulation supplies the drops and checks aim.
  The five-bot containment test also replays simulated defeats and hits
  through the encounter scripts. The replay waits for each new placement
  before sending its client reports. See the bot mod's raidbench guide.
  Native item identity, cannon pickup, elemental damage, charge drops, spawn cadence,
  plate arrival wipes, charge lockout, and the chest shot to start the
  mobile boss still need native verification. The current script waits for
  a fresh start trigger and does not verify the weapon that broke a core.
- The difficulty chests, cache key use and challenge completion rules still need verification.
  The active encounter scripts receive the manifest hash with the sidecar hello.
  The [D1 activity table](https://hypernatrema.com/destiny/endgame/raids-d1) identifies
  380 as Normal, 381 as Heroic, 622 as Age of Triumph and 626 as the challenge edition.
  The last three use the large Den monitors and blockers. The Walker replaces the
  large captain wave at the ramp and can be bypassed, following the
  [Heroic guide](https://stevivor.com/guides/destiny-rise-iron-heroic-wrath-machine-raid-guide/).
  A missing hash retains the normal encounter layout. Exact hex strings prevent
  rounding in the script runtime. These choices have offline coverage only.
- The Perfection Complex assigns the boost filter to up to three standing players
  in party order. Each stun accepts a fresh named actor interaction from a selected
  living player. The import identifier is shared across bosses and is rejected.
  At teleport and during the five-second window, living members of the
  selected trio keep their assignments. The next standing players in roster
  order fill vacancies. Returning players cannot displace a replacement.
  This is a reconstruction rule. A substitution updates the player filter
  and eligible actor users together, preserving any prior plate interaction
  and the original deadline.
  The 56578 point sets have four interrupt markers and three combat markers.
  The script sends a point-targeted teleport before each interrupt, avoiding
  consecutive repeats, and uses the middle combat marker for retreat and final
  stand. Interpolation samples outnumber the selectable markers. Tests verify
  the outgoing commands only. Native interaction naming, ability execution,
  actual landing positions, challenge plates and the final deadline remain open. A missed interaction
  starts density after five seconds. The first two hits buy five seconds each
  and the third buys fifteen. The ten-second warning lights unused balconies.
  Only fresh balcony crossings exclude their volumes from the strike. The host
  consumes every balcony used. Tests simulate these events for all four hashes
  and the legacy layout. The assisted lifecycle test sends an explicit boss kill.
- The Server Farm requires simultaneous occupancy of the four puzzle starts.
  The two door commands respond to the corresponding crossings. Air lock traversal
  can continue without the puzzle. With a private 56578 layout in `D1_WRATH_FARM`
  the script host accepts a monitor interaction and four consecutive landings
  from distinct runners. A runner who dies or leaves between observations
  loses their hold. A missing runner must be seen outside again before
  making a fresh entry. A fresh position feed is required. Ordinary hosted sessions
  without that feed cannot solve the
  optional sequence. The display levels, orientation, cylinder height tolerance,
  15-second window and two-second hold are provisional. Opening the central
  control reveals a separate interactable monitor.
- The [monitor route](https://www.destinypedia.com/Channeling_the_Corruption)
  uses the Den after Vosik, the jumping section, the highway after the
  Siege Engine, the central Farm monitor and the final passage after Aksis.
  The first four activations persist within this session. Named reports or a
  unique placement within a metre identify an active screen. Regenerate old
  private sandbox maps and export a new layout to include the detached rows.
  The team needs all four before the last monitor can expose `o_meta_chest`.
  With all four, normal chests appear first and the script allows up to 90
  seconds for the current roster to use the additional cache. A departure
  removes that character from the wait. Without the codes there is no extra
  wait. The laser assignment and timer are provisional.

  The new activity host negotiates `wrath_cache` in the sidecar hello. Each
  roster member can report one claim per run. Rejoining the same active
  instance keeps the team's monitor activations and each character's claim.
  When a departed character returns with updated connection data, the host
  refreshes its original slot by character key. Restarting from a weekly
  checkpoint starts a new monitor sequence. With reward forwarding and a
  persistent player store running `D1_QUEST_STARTER=1`, the matching responder
  looks up the first step of Channeling the Corruption in the existing quest
  table. A held or completed line is left alone. If Quests is full, the
  responder saves a pending claim on that character without reserving an
  item ID. Once a slot opens, the connection can deliver the quest through
  its normal inventory updates, including after a store restart. A player
  does not need another cache interaction. This requires the original claim
  to have reached the persistent store.
  The claim is asynchronous and the room timer does not wait for
  a store acknowledgement. Older hosts and store-free bot runs can exercise
  the room without saving a quest. This covers the first quest step only.
- The Siege Engine intro waits for each listed character to finish or skip. A returning
  player must report again. Offline tests cover mixed responses, departures, rejoins
  and older hosts that report a single finish for the fireteam.
- The Siege Engine creates three carryable parts after the supply wave. The carry check
  covers the spawn area too. Each part filter therefore also requires the rig checkpoint
  volume (`tv_war_rig_cp`). The script requires a held-to-free report within 1.5 seconds
  and two successive positive checks in that volume. Reacquiring a part cancels
  its release. A keyed release by an earlier carrier cannot cancel a later pickup.
  When the client reports that an uninstalled part stopped standing and no
  active carrier remains for three seconds, the script recreates the part at
  the supply drop. This grace period is a reconstruction choice. A part with
  no standing reports is left alone. Recovery clears the old release and
  waits for stale checkpoint occupancy to clear. The host tracks pickups by
  incarnation so the same character can pick up the replacement.
  Dropping it in the checkpoint can still look like fitting it to a socket.
  Native socket positions still need verification. Repairs latch independently in any order and the
  exit needs a new crossing after repairs or their timeout. Either carry
  progress volume, a fitted part or clearing the escort can bring in reinforcements.
  Surviving escorts and the Heroic Walker do not prevent departure. Offline tests for
  all four activity hashes exercise duplicate deliveries and an early exit. The only named part rows have the hard
  suffix. Their normal-mode placement, the device travel, and the repair and record timers
  still need in-game confirmation. Device rows, hop-ons and object states must be enabled.
- The war rig's seven progress triggers are declared without their volumes (the rows pair them by
  index; an array member cannot be bound), as are the Server Farm's four puzzle monitors.
- The Guard bundle's slice set 72 name and where the party actually is during the Guard phases: both
  Guard encounter bundles load only there while `z_guard` (176) is the region the state names point at.
  Confirm in the lab which slice set the client reports; the phase regions may need to change.
- With weekly raid checkpoints enabled, finishing the Siege Engine saves the
  Perfection Complex at the trench before the drop into the Server Farm: the
  farm itself has only spawn points of the ways in, without ground below them
  (Project Golden Age's lab). This keeps containment mandatory on rejoin. Reaching the final Aksis phase advances the save to that fight.
  Previously saved final-boss checkpoints cannot distinguish a skipped fight
  from a genuine clear and remain valid. Monitor activations are session-local.
  Exact retail spawn positions and checkpoint placement remain unverified.

## The wait on a squad (ours)

**Ours, a stand-in: how long to wait on a squad the client never senses is not in the game's data.** The waits on squads in this world's encounter scripts (`squads_dead()` and `fight()`) go through one shared rule, written in `raid_promise_squadwait.esu` and in the `carry_clock` thread of each script that waits on squads.
- A squad counts as fallen only after the client reported it alive (`was_reported_alive()`: a count above 0 for this placement; the placed roster does not count, and a 0 reported before the squad spawned is not a kill) and its count (`alive_count()`, or `count_at_firing_area()` when a named member keeps the roster up) has then held at 0 for 3 s (`held_down()`, measured by the host from the client's own reports; a count above 0 in that time starts the 3 s again). A squad reported alive has no cap.
- A squad the client has not reported alive (never reported, or reported only at 0) more than 60 s after ITS OWN placement is carried on: the wait ends and the script writes one line, `raid_promise: the client never reported <squad> alive within 60 s of placing it, carrying on`, never earlier, never for a squad that is not placed, never twice; a new placement (after a hard wipe) starts the 60 s again. No squad is carried on until the client has reported at least one squad alive in this world (`reports_flowing()`); until then every wait holds and one line per 60 s says "no squad report from the game yet in this world: waits hold".
- Never carried on: a boss (a one-member squad whose row name ends in `boss`, `boss_squad`, `miniboss` or `ultra`, with none of cloud, trash, add, minion or wave in it; ours, the export has no boss flag) and the squads of the world's last kill wait before its end (computed by the generator from the phase scripts). They log what they wait for every 60 s. Also never carried on: the squads of the world's last kill wait(s) before its end (and, for a phase that ends on an interaction, the fight before it), and the named bosses of the footage of the original (carry.mjs NAMED_TARGETS; The Coming War's Taken knight, Syrok).
- Not waited on: a squad whose members are all transport archetypes (dropship, pilot, skiff, cloud) AND that is a vehicle (its archetypes include a dropship, skiff or cloud, or its name holds dropship, drop, skiff, cutter, hawk, cloud or harvester; a name with pike, tank, cyclops, minion or anchor never is (bar a harvester), nor is a boss that is not a skiff; a name with cloud always is). It is placed as before; the script says "not waited on (transport)" once per run. A squad with no member archetype in the export is not tracked: it keeps the plain count, released at once.
- Open, not seen: a squad re-placed after a hard wipe at the same count may not be re-reported by the client; a never-carried squad would then hold.
- Open, not changed: footage of the original shows a mission-end countdown of about 30 s after the complete banner (one observation); ours waits 3 s before set_activity_complete().
- Every wait writes a line when it starts and one naming what released it. The 3 s, 60 s and 60 s, the boss and transport rules and the carry-on itself are open values of ours. No clock completes a mission or an objective. A squad of this world that the scripts wait on in another way (a hand-written wait) is not covered. Offline results only: nothing here says how it plays in game.

## A party already past the spot (ours)

Ours: phases 1, 2, 3, 4, 6, 7, 8 ended on a spot on the way out. That wait now also ends when the client reports a later area past the spot (the host says which area bundles are active), so a party that ran or fell past the spot is not held. No timer, and no earlier fight or console wait is touched. Only waits in the phase scripts are covered, not those inside the encounter files. Offline results only: nothing here says how it plays in game.
