<!-- SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project -->
<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
# Restoration (activity 166, build 56578)

The `act_cosmo_m0_5_hangar` export supplies the objective, trigger, placement, filter, squad, task and sequence rows. The live build 51539 capture shows the opening interactions, travel from slice 56 to 104 and the six hangar squads that changed. The local Fukugen Daihon reference supplies the phase order, combat gates and pacing for build 56578. See [THIRD_PARTY.md](../../../../THIRD_PARTY.md).

| Phase | Progress required |
| --- | --- |
| `cosmo_m0_5_phase00_delta_s` | Use `obj_placement_m0_5_o1` at the crash, then `obj_placement_m0_5_o2` at the beacon. Each placement's exported object import identifier matches its captured activity flag. Use clears the corresponding flag. |
| `cosmo_m0_5_phase01_hangar` | Travel to the hangar and fire the location trigger on `obj_m0_5_goto_hangar`. Kill `sq_amb_fallen_north_2` and `sq_amb_fallen_south_1` after each appears. The travel objective clears when `sq_amb_fallen_ultra` appears. Kill the Ultra to finish the loot objective. |
| `cosmo_m0_5_phase02_hangar` | Clear `sq_amb_fallen_vandal_1`, `sq_amb_fallen_vandal_2` and `sq_amb_fallen_vandal_3`. Each squad must first register alive. After the last clear and the closing cue delay, the script calls `set_activity_complete()`. |

**Stand-in.** The reference finishes `obj_m0_5_loot` on the Ultra's loot pickup. The activity host has no Restoration pickup event for the sidecar, so the script uses the Ultra's death. The objective helpers retain a 15-second stand-in timeout for incoming and completion dialogue. Objective completion still requires the player actions above. The squad gates require a positive script-facing alive count before zero. The sidecar can initially answer from the requested roster, so the played check needs client squad reports to confirm the spawns and kills.

**Waits and what releases them (every stand-in is ours; no value is from the game).** No wait ends on a clock. The two placement uses, the hangar trigger, the two ambient squads, the Ultra and the three Vandals are each waited on until the player's own action or the client's report releases them. For each squad the script first waits for a count above 0, so a 0 the client reported before the squad spawned is not a kill. It then waits for its count to read 0, by credited kills or by the client's own raw count, and the 0 must hold 3 s (a squad that spawns in stages dips to 0). A squad the client reports stays waited on for as long as it stands. There is no cap on any squad. A script cannot tell a squad the client reported from one it never did, because both counts answer the placed roster until a report replaces it. A cap that applied only to an unreported squad cannot be written without a host change, and one applied to all would complete the mission on a timer for a squad the client does report. A squad the client never reports therefore holds the mission, and the script writes a line naming it every 60 s ("restoration: <squad> has not fallen yet"). Each use of a placement is also forgotten when the placement is armed, so a use of the second placement that came before it was armed does not release its wait. The 3 s hold and the 60 s line interval are open values of ours.

The opening scans use the reference's dialogue pacing (1.3 s to the first objective, another 1.3 s to the first line, 27.4 s after the first scan, and 7.8 s plus 2.9 s after the second). The Ultra arrives 2.2 s after the opening squads clear. The three Vandal placements follow at intervals of 5, 0.5 and 1.3 s. The reference also supplies the Ultra's task timing (1.8 and 0.1 s after the three Vandal placements), loot dialogue timing (2.1 plus 2.9 s after the Ultra appears), music masks (3, 7 and 15), ending cues (2.1 and 1.6 s) and 30 s results duration. The live capture corroborates the spawn order. The third opening objective and other ambient squads are outside this flow.

## Load and verify

Set `D1_SCRIPTS_DIR_FOR=act_cosmo_m0_5_hangar=<this folder>` in This PC's full-game profile or launcher configuration and have the operator set it on a test slot on the VPS. Both use `D1_AH_SCRIPTS_INTERACTABLE=1` for the opening placements. Leave `D1_AH_SCRIPTS_ASSIST` unset for played validation.

The offline tests bind the declarations against the export and replay through `activity_complete`. The player-event replay feeds interaction, trigger and squad reports directly to the sidecar. A second replay exercises the synthetic assist. In-game verification is pending.

```sh
cd tools/script-host
D1_BUNDLES_DIR=<content export> node tools/story-gen/gen.mjs
D1_BUNDLES_DIR=<content export> node --test test/story_batch9.test.mjs
```
