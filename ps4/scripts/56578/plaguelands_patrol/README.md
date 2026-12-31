# plaguelands_patrol

Patrol the Plaguelands (activity 424), on the patrol's own host. The public areas' instances (`ambient_cosmo_plaguelands`) have the posts of the patrol beacons; this world puts one terminal at each post, in a bundle of its own for each public area that has beacons (5 of them, one with 2 beacons), so a beacon is dead outside of a patrol. It runs the missions they give: kill, collect and VIP missions, in turn. One phase that does not end: a patrol lasts until the player leaves it. One mission at a time.

| What | Basis |
| --- | --- |
| The terminals (`patrol_terminal*._terminal`), their bundles and slice sets | row |
| There from the start, usable by every player, with its marker | ours |
| No beacon can be used while a mission runs | how the game was (a player's account) |
| Nor has it a marker on the screen then | ours, so that it does not look usable |
| Lifetime 3 from the first list (`lifetime=3` in `ps4/fixtures/56578/scripts/patrol-activities.txt`) | as the patrols were served before |
| The answer about 2 s after the use, with an incident for the kind of mission; an objective record for each mission; a counter | capture (one recorded patrol of build 51539) |
| Which terminal has which mission, and that a beacon goes from one to the next | ours: an area's collect missions are for the enemies it has, its VIP missions the nearest |
| A mission a member drops is over for the fireteam | the game's own Abandon (`missions_dropped`) |
| The voice: one speaker, `cosmo_plaguelands_patrol_controller.patrol_audio.announcer_shiro`, where the older patrols have the three mentors and the factions | row; that it is put there at the first mission and left there: ours |
| Any enemy a member of the fireteam kills counts for a kill mission; 20 enemies | ours |
| What a collect mission's enemies drop, which of them and how often (7 of 10) | the loot row's content; the client drops the piece and says who took up which row's |
| 5 pieces to collect | ours |
| A VIP mission's target: one, in a private area, from when the mission is taken; its single order | row; that one squad row is the target: ours |
| It is dead when its squad is reported down with its area still loaded and a kill of the fireteam's within 2 seconds; one whose area streamed out stays pending and is placed again when a member is near | ours |
| 40 Vanguard reputation for a kill or collect mission, 50 for a VIP | the update of April 2016 (Game Informer, 3 April 2016) |
| 250 Glimmer for each of them | recordings of the original: most often 250 for a patrol mission (14 payments); that this kind pays it: ours |
| 300 XP for a kill or collect mission, 500 for a VIP | ours (measured by Project Golden Age) |
| The mission shown as complete for 5 seconds | the HUD's own mode 4 and how long it keeps it (56578) |
| A beacon has the icon of the mission it gives next: 2 kill, 4 collect, 1 VIP | the beacons' own kind of marker (`set_icon(18, kind)`); which number is which kind: the pictures (seen) |
| The same number in the objective's record, for the picture beside its text | an inference |
| The incidents of a mission taken and done: one for its kind, then `bounty_complete` and the one recorded for it | capture (two of them beside the recorded one, in the `.esu` files) |

| Slice set | Terminal | Missions, in turn |
| --- | --- | --- |
| 8 | `patrol_terminal` | `patrol_kill_enemy`, `patrol_loot_fallen_humanoid_bio_dampener`, `patrol_vip_bunker_wizard` |
| 8 | `patrol_terminal_1` | `patrol_kill_enemy_1`, `patrol_loot_fallen_humanoid_ether_synth`, `patrol_vip_grotto_captain` |
| 48 | `patrol_terminal` | `patrol_kill_enemy`, `patrol_loot_fallen_shank_servitor_stabilizer`, `patrol_vip_breach_vandal` |
| 48 | `patrol_terminal_1` | `patrol_kill_enemy_1`, `patrol_loot_fallen_humanoid_bio_dampener`, `patrol_vip_hangar_servitor` |
| 48 | `patrol_terminal_2` | `patrol_kill_enemy`, `patrol_loot_fallen_humanoid_ether_synth`, `patrol_vip_bunker_wizard` |
| 56 | `patrol_terminal` | `patrol_kill_enemy_1`, `patrol_loot_fallen_siva_offering`, `patrol_vip_grotto_captain` |
| 56 | `patrol_terminal_1` | `patrol_kill_enemy`, `patrol_loot_fallen_shank_servitor_stabilizer`, `patrol_vip_hangar_servitor` |
| 56 | `patrol_terminal_2` | `patrol_kill_enemy_1`, `patrol_loot_fallen_humanoid_bio_dampener`, `patrol_vip_grotto_captain` |
| 112 | `patrol_terminal` | `patrol_kill_enemy`, `patrol_loot_fallen_humanoid_ether_synth`, `patrol_vip_bunker_wizard` |
| 112 | `patrol_terminal_1` | `patrol_kill_enemy_1`, `patrol_loot_fallen_siva_offering`, `patrol_vip_breach_vandal` |
| 112 | `patrol_terminal_2` | `patrol_kill_enemy`, `patrol_loot_fallen_humanoid_bio_dampener`, `patrol_vip_hangar_servitor` |
| 136 | `patrol_terminal` | `patrol_kill_enemy_1`, `patrol_loot_fallen_shank_servitor_stabilizer`, `patrol_vip_grotto_captain` |
| 136 | `patrol_terminal_1` | `patrol_kill_enemy`, `patrol_loot_fallen_siva_offering`, `patrol_vip_bunker_wizard` |
| 136 | `patrol_terminal_2` | `patrol_kill_enemy_1`, `patrol_loot_fallen_humanoid_ether_synth`, `patrol_vip_breach_vandal` |

Not written: the scan missions (`patrol_gjally_scan`, the only scan row here, is not used; there are no `patrol_scan*` rows), `patrol_sighting_*`, `patrol_infestation_*` and `patrol_unknown_plaguelands` (the hidden one, which no beacon gives), the controller's `_intro_music`, the terminals' `interacting_player_filter`, the VIP target's `_player_monitor`, `_trigger_volume` and `_squad_group`.
