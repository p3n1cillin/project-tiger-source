# hiveship_patrols_1

Patrol the Dreadnaught (activity 94): the patrol's own host. It puts the 9 terminals of the patrol beacons out (three in each
of the three beacon bundles), where the public areas' instances (ambient_hiveship) have the beacons' posts, lets every player
use them, and runs the missions they give: kill, collect, VIP and scan missions.

| What | Basis |
| --- | --- |
| The terminals (`patrol_terminal*._terminal` of class `hiveship_patrols_1_terminal`), their bundles (`bundle_5f241e51`, `bundle_1e3d5bdf`, `bundle_d4f4a38a`) and slice sets | row |
| The three bundles are in every slice set; the list of each public area with beacons (slice sets 8, 72 and 152) has one of them. The patrol starts on slice set 8 (`start=8` in `ps4/fixtures/56578/scripts/patrol-activities.txt`) | row |
| There from the start, usable by every player | ours |
| No beacon can be used while a mission runs | how the game was (a player's account) |
| Nor has it a marker on the screen then | ours, so that it does not look usable |
| Lifetime 3 from the first list (`lifetime=3` in `ps4/fixtures/56578/scripts/patrol-activities.txt`) | as the patrols were served before |
| Which terminal a use names | the identifier in the object's own content (`lab/script-runner/tools/objectids.py`) |
| The missions' objectives, nav points and player monitors | row |
| The answer 2 seconds after the use, with an incident for the kind of mission; an objective record for each; a counter | capture (a patrol of the Cosmodrome, build 51539) |
| Which terminal a use gives which mission, and that a beacon goes from one to the next | ours: a beacon's kill, collect, VIP and scan missions take turns, each of the nine its own order |
| A mission a member drops is over for the fireteam | the client's own incident `0x099bdf0c`; for all of them: ours |
| The voices, `hiveship_controller.patrol_audio.announcer_*` of the class of who took the mission | row; the client's lines name the speaker `patrol_announcer` and take the last one made (seen with all three there), so one is there at a time |
| In a fireteam, everybody hears that one | ours |
| The mission shown as complete for 5 seconds | the HUD's own mode 4 and how long it keeps it (56578) |
| 20 kills for a kill mission | ours |
| 5 pieces to collect | ours |
| A VIP mission's target: the row's own squad (`patrol_vip_*._squad`), the beacon's target, not one of a private area as on Mars; it is there from when the mission is taken | row; that it is there from the taking: ours |
| It is dead when its squad is reported down with its area still loaded and a kill of the fireteam's within 2 seconds; one whose area streamed out stays pending and is placed again when a member is near | ours |
| A scan mission's object, usable by every player; one use | row; one use: ours |
| 40 Vanguard reputation for a kill or collect mission, 50 for VIP or scan | the update of April 2016 (Game Informer, 3 April 2016) |
| 250 Glimmer for each | recordings of the original: most often 250 for a patrol mission (14 payments); that these four kinds pay it: ours |
| 300 XP for a kill, collect or scan mission, 500 for VIP | ours (measured by Project Golden Age) |
| The incidents of a mission taken: one of four, by its kind (kill `0xb3042d14`, VIP `0x00470974`, scan `0xcedbcb38`, the collect's read from the list of 56578) | capture (two of the kinds); which of the four: random (row) |
| The incidents of a mission done: `bounty_complete` and one for its kind (`0xb91e0757`, `0x994ceb7e`, `0xff9922d9`, `0x03e95200`), in one message | capture (kill, VIP, collect, race and survey; the scan's from its place in the client's list); what their body says of the mission is open (`d1-activity-host/src/completion.rs`) |
| A beacon has the icon of the mission it gives next: 1 VIP, 2 kill, 4 collect, 5 scan (`TAG_MARKER_COMMAND` in `row_encoders.rs`) | the pictures (seen) and a guide of the time (stevivor.com, September 2016); 1 for VIP is an inference |
| The same number in the objective's record, for the picture beside its text | an inference |
| The races (`patrol_race_core`, `patrol_race_wall`), the champion terminal's mission, `patrol_unknown`, `_nav_excl`, `_object`, `_placement._object_filter`, `interacting_player_filter` | not written |

| Bundle | Terminal | Missions, in turn |
| --- | --- | --- |
| `bundle_5f241e51` | `patrol_terminal` | `patrol_kill_any`, `patrol_loot_cabal_all_armor_a`, `patrol_scan_breach`, `patrol_vip_block_knight`, `patrol_kill_any_1`, `patrol_loot_hive_all_armor_a` |
| `bundle_5f241e51` | `patrol_terminal_1` | `patrol_scan_wall`, `patrol_vip_hold_psion`, `patrol_loot_cabal_legionary_armor`, `patrol_kill_any`, `patrol_loot_hive_acolyte_weapon`, `patrol_kill_any_2` |
| `bundle_5f241e51` | `patrol_terminal_2` | `patrol_loot_cabal_all_weapon`, `patrol_vip_hold_centurion`, `patrol_kill_any_1`, `patrol_scan_core`, `patrol_loot_hive_acolyte_armor`, `patrol_kill_any` |
| `bundle_1e3d5bdf` | `patrol_terminal` | `patrol_vip_block_knight`, `patrol_loot_cabal_multi_weapon`, `patrol_kill_any_2`, `patrol_scan_breach`, `patrol_loot_hive_all_armor_b`, `patrol_kill_any_1` |
| `bundle_1e3d5bdf` | `patrol_terminal_1` | `patrol_kill_any`, `patrol_loot_hive_all_armor_a`, `patrol_scan_wall`, `patrol_vip_hold_psion`, `patrol_loot_cabal_phalanx_armor`, `patrol_kill_any_2` |
| `bundle_1e3d5bdf` | `patrol_terminal_2` | `patrol_scan_core`, `patrol_loot_cabal_legionary_armor`, `patrol_kill_any_1`, `patrol_vip_block_knight`, `patrol_loot_hive_acolyte_weapon`, `patrol_kill_any` |
| `bundle_d4f4a38a` | `patrol_terminal` | `patrol_loot_hive_all_armor_b`, `patrol_kill_any`, `patrol_vip_hold_centurion`, `patrol_scan_breach`, `patrol_loot_cabal_multi_weapon`, `patrol_kill_any_1` |
| `bundle_d4f4a38a` | `patrol_terminal_1` | `patrol_kill_any_2`, `patrol_scan_wall`, `patrol_loot_cabal_all_armor_a`, `patrol_kill_any_1`, `patrol_vip_hold_psion`, `patrol_loot_hive_acolyte_armor` |
| `bundle_d4f4a38a` | `patrol_terminal_2` | `patrol_vip_block_knight`, `patrol_kill_any`, `patrol_loot_hive_all_armor_a`, `patrol_loot_cabal_phalanx_armor`, `patrol_kill_any_2`, `patrol_scan_core` |

Runner: `D1_BUNDLES_DIR=<content export> python3 tests/test_patrol_hiveship.py` (the world's own host in the Python
runner, `lab/script-runner`; tests 1 and 4 run against the export alone, tests 2 and 3 need `hiveship_patrols_1.ids.json`
beside it, `tools/objectids.py` made from your own game files).
