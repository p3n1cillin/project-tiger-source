# PS4 56578: what the Crucible's modes play for (28 December 2026)

Read from the owned 56578 executable and packages. **Seen in the game** (native, 28 and 30 December 2026, our Guardian and 5 to 11 lab bots, one
console): Control's zones and its panel (The Anomaly), Salvage's Relics and the probes that ran to their end (there), and a Rift's Spark: coming,
taken, lost with its runner and coming again (Rusted Lands), and ignited at the other side's Rift (The Anomaly). Everything else here is offline. The rows' names and places are in
[the content's Crucible](ps4-56578-crucible-content-2026-12-28.md); addresses are 56578's.

## The clients play most of it by themselves

A mode's objects have components, and the console that simulates the match runs them. All components that take an order of the match
host's in their object's command list, or report in its B (handlers of the two events in the component registry `0xBF5670`):

| Component | Order | Report | Handler |
|---|---|---|---|
| side | `0x808014E4` `{i8 team, i32 count}` | `0x808014B3` | `0x1DA250` |
| used by holding a button (`0x80802BB9`), and what is made from it: a Crest, a Spark, a probe | `0x80802140` | – | `0x3C67B0` |
| marker (`0x8080209B`) | `0x80802BA1` | – | `0x3C89F0` |
| clock (`0x8080215B`) | `0x808027E9` | – | `0x3CB930` |
| zone (`0x808026F4`) | `0x808029FE` | `0x8080244D` | `0x3E5DE0` |
| named effects (`0x808025E2`) | `0x80802665` | `0x808022CA` | `0x3E4490` |

A probe has an order and a report of its own (`0x3EA360`), but their types have no wire schema, so they cannot be sent: it is
steered by being put out, and heard by its incidents.

**Incidents.** What happens to these objects is said in udt 18, one body for the whole chain, and the body names the players:

| Selector | Body | After the 99 bits of the head |
|---|---|---|
| 3 player, 15 use of an object | `0x80800854`, `0x80802F35` | the player's record, 204 bits, the key first |
| 4 side | `0x80800DD4` | the team, 6 bits, biased by 3 |
| 6 capture | `0x80802E63` | the side it was, the side it is (6 bits each), 5 bits a count, that many player's records |
| 25 score | `0x80802E17` | the player's record, i32 the points |
| 37 Crest | `0x808010A5` | the keys of killer and victim, their sides, the record of who took it |

Selector 25 is how the original's servers put "+100" on a player's screen (`pvp_score_kill`, `pvp_score_capture`,
`pvp_probe_cancel_score`, ...). Nothing sends it yet.

**Names.** The content and the executable hold hashes. The names below were found by hashing words, and fit their values or places.

## The HUD's row

Kind 8 (`hud`), beside the lifetime. Its A is `0x808023BA`: `+4` up to eight `{name, f32}`, `+0x48` up to four `{name, row}`. The
mode's option `pvp_objective_hud` (`control`, `salvage`, `rift`) says which panel the client draws (`0x3DB790`), and the panel looks
at the objects this row names. Without the row a panel is empty. Salvage and Rift want exactly the names and counts below.

## Announcements

`pvp_game_type_*` and `pvp_game_start_*` with the names of the modes' scripts (`deathmatch`, `ffa`, `3v3`, `dominion`, `zone_control`,
`salvage`, `singularity`, `kill_confirmed`, `elimination`, `combined_arms`) are incidents without a body: a server's to say.

Who leads (`pvp_team_gained_the_lead`, `pvp_team_lost_the_lead`), `pvp_victory_imminent`, the clock's calls at 5:00, 1:00, 0:30 and 0:10 and
`pvp_game_over` (of a free-for-all `pvp_ffa_gained_the_lead` and `pvp_victory_imminent_ffa`, both found by their hash) are the server's too: no client raises them (Project Golden Age's reading). The ones about a side carry its team id, and each
client picks the line that is true for its player. The margin for "imminent" is the mode record's option `0x8D445B3A` (its reading too).

## The ammo crates

Every map has two heavy crates (`heavy_ammo_manager.heavy_ammo_spawner`), one in the middle (`.neutral_heavy_spawner`) and three to five
special ones (`special_ammo_manager.special_ammo`). The times are the mode records' own: `heavy_ammo_respawn_time` 300 s and
`heavy_ammo_warn_time` in most modes, 90 s in Mayhem; `special_ammo_initial_respawn_time` and `special_ammo_respawn_time` 60 s in most, in rounds 30
and then 30 or 45 s. [Recorded matches](crucible-modes/README.md) agree on the first ones. How often heavy comes is option `0x864BDD3B`, whose name is not
known. Guesses, Project Golden Age's: that a free-for-all and the small Clash modes get only the one in the middle. Ours: no heavy ammo in
rounds (the content does not say which round has it), and all special crates come back together, taken or not.

## Control

- A zone takes 10 s to fill, by one player; by two 1.5 times, by three and more twice as fast (`0x3E5CD3`, the speeds at `0x15B6210`). With
  both sides in it it stands still, with nobody it empties at half the speed. Taken, it says `pvp_dominion_zone_captured`; emptied, incident 1689; both name all who did it.
- The order's first word is the zone's letter, which the panel shows: A, B, C in the order of `dominion.zones[N]`.
- The panel `control` draws every row the HUD's row names, whatever their names.
- `pvp_dominion_zone_defense_kill` and `_offense_kill` come from the zone's own object: 25 each (`control_defense_score`,
  `control_offense_score`) for who made the kill.

## The scoreboard's own columns

A scoreboard definition lists a player's columns (`player_stats`): the first 30 are the same in every mode, then come 10 more and the
mode's own, with the incidents that count in them. The match host sends them now (`crucible.json`, `records.boards`).

## Supremacy

**The client does all of it.** The mode record names a pattern every Guardian is given when they spawn (record `+0x138`,
`kill_confirmed\spawn_hop_on`, attached at `0x3DDF30` from the spawn code `0x412800`). When its bearer dies, the console that
simulates them drops a Crest (`0x3ED760`), one kind for each class, of the victim's side, holding the keys of killer and victim.
Going over it takes it, without a button. The client says who (`0x3ED170`), and derives (`0x53B2F0`):

| Incident | When |
|---|---|
| 1200 | any Crest is taken; the first of the chain |
| 2807 `kill_confirmed_kill_secured` | an enemy's. In a Rumble everybody's but one's own |
| 617, and 337 | the same, killed by one of the taker's side, and by the taker |
| 2193 | an enemy's that another side killed |
| 2956, and 659 | one's own side's (denied), and one's own |
| 1653, 1767, 3087 | the same three for somebody nobody killed |

The match host has nothing to put out: it counts 2807. A Crest's worth is 1 (option `0xED33F095`), a kill 0; a denied one is worth
nothing to the side. The 1 goes to who takes it and to who made the kill, 2 for the side: so it is in
[recorded matches](crucible-modes/supremacy.md). The scoreboard's own columns: taken, denied, confirmed for the killer, confirmed by oneself, lost.

## Salvage

One of seven Relics lies out at a time. `salvage.capture_zone` and `salvage.probe` are one object each with seven places, and place N is
`relics[N]`'s on all 31 maps (within 4 m).

1. The Relic and the zone at its place are put out. The zone fills in 10 s (two 1.25, three
   1.5 times as fast) and locks itself: `pvp_salvage_zone_captured`, with who did it.
2. The probe is put out at the same place, with the side that took the Relic. It starts by itself (`0x3E9500`) and is done after the
   30 s its definition has: `pvp_salvage_probe_complete`, about nobody.
3. The other side holds Square beside it, 5 s (its definition; `0x3C56B0`): `pvp_salvage_probe_canceled`, about who did it. While somebody
   holds, its time stands still. Who may is the filter `salvage.probe_interaction_filter`, in the order `0x80802140`.
4. The host says `pvp_salvage_probe_success` of the side when it is done. After `pvp_salvage_time_between_spawns` the next Relic comes.

Panel `salvage`: one value, `hud_salvage_probe_result` (1 done, 2 stopped, 0 while something is out), and two rows,
`hud_salvage_capture_zone` and `hud_salvage_probe`.

| Option | Value | Used as |
|---|---|---|
| `pvp_salvage_initial_spawn_delay`, `pvp_salvage_time_between_spawns` | 10, 15 s | the waits |
| `pvp_salvage_base_capture_score` | 100 | the Relic taken |
| `pvp_salvage_locked_score` | 200 | the probe done, as in [recorded matches](crucible-modes/salvage.md), where everybody of the side has it |
| `pvp_probe_cancel_score` | 200 | the probe stopped |
| `pvp_salvage_probe_defense_score`, `_offense_score` | 25 | a kill beside the probe, for the one who made it |
| `pvp_salvage_time_to_lock` | 45 | the client's own time is 30 s, and an order for it cannot be sent: only after twice this the host gives up on a probe nobody has said the end of |

Ours: which Relic is next (any but the last one), and that a probe stays 5 s when it is over.

**Recorded matches differ**: in 3v3 (2016) a probe took 45 s and in the Doubles playlist on the last version 30 s, as here; stopping one brought
150, on a console with the older rules. With a probe running at 0:00 a match went on for 45 s more, and once a big lead ended it early: neither is here yet.

## Rift

`singularity.flag_object` is the Spark, `flag_capture_zones[N]` the Rift that lies where side N lands (on all 31 maps); the other side
ignites it.

1. The Spark is put out with a clock, for nobody to take, and the number 0 on its marker: the panel shows its coming by that. When it
   can be taken the number is 1. The host says `pvp_singularity_flag_available`.
2. Square held beside it, 1.5 s: the Spark gives the Guardian the pattern `energized` (strength, a shield, `runner_time_remaining`) and
   deletes itself. Incident 2986 names them.
3. Death or the end of their time takes the pattern off: `pvp_singularity_flag_drop`, about nobody.
4. A Rift is an effect that waits for somebody `energized` (`0x80802A9E`). It detonates by itself, in the client:
   `pvp_singularity_flag_in_zone`, about the runner. The host answers with `pvp_singularity_flag_capture` and the points.

Panel `rift`: three values, of which only the last one's name was found (`hud_carry_result`: 1 ignited, 2 lost), and two rows:
`hud_energized_player`, the runner's own bundle row (kind 12) while there is one, and none otherwise (the client does not look whether
another kind of row is behind it), and `hud_flag_object`.

| Option | Value | Used as |
|---|---|---|
| `initial_flag_spawn_delay`, `_warn_delay` | 25, 10 s | the first Spark: there after 25 s, seen after 10 |
| `flag_drop_respawn_delay`, `flag_capture_respawn_delay`, `_warn_delay` | 30, 15 s | the next one, the same way |
| `base_flag_capture_runner_score`, `_team_score` | 800, 0 | ignited |
| `base_flag_picked_up_score` | 300 | taken, for the one who did |
| `base_flag_holder_killed_score`, `base_flag_holder_kill_score` | 200, 50 | the runner's death, for who killed them; a kill the runner makes |
| `base_flag_runner_timeout_time` | 45 s | the client counts it; after twice this the host gives up on a runner nobody has said anything of |

**[Recorded matches](crucible-modes/rift.md) differ**: the panel there shows four dots on the runner's way, each worth 100 to their side, which nobody
counts here yet; taking the Spark brought about 100, and the runner's clock began at about 1:15. The waits agree.

Not put out: the four objectives, the runner's tracker (`ho_runner_tracker`, for everybody with the status `energized`), the monitors in
front of the Rifts and the spawn influences.

## Unverified

Whether several consoles each hear what only the simulating one says, a probe that is stopped, a Crest, and the two values of Rift's panel
without a name.
