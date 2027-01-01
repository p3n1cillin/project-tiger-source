# PS4 56578: what the content says about the Crucible (28 December 2026)

Read from the owned 56578 packages and executable. **Offline**: nothing here was run in the game. The tables are written by
`d1-oracle content-tables` and `tools/ps4_setup/d1-crucible-rows.py`: identifiers and numbers only.

## Every playlist has its list

An activity definition (tag `0x80A63A73`, class `0x80801915`) points at `+0x18` to its playlist: a hash, then a list of entries
(class `0x8080175E`, 0x38 bytes):

| Offset | What |
|---|---|
| `+0x00` | an activity options tag of the entry's own, or -1 |
| `+0x04` | weight (float); 0: switched off. Bastion, First Light and Skyshock are off everywhere but in Combined Arms |
| `+0x08` | the activity: for the Crucible the map |
| `+0x10` | an unlock expression (class `0x80801776`): the entry is offered while it holds |
| `+0x20` | the mode's name hash, empty for "the playlist's own" (definition `+0xA4`) |
| `+0x28` | unlock flags that are set while it is played |

The client takes the mode from there: `0x3DD170` is given the activity, the playlist and the entry's place in the list, which
are the global activity state's `+0x680`, `+0x682` and `+0x684`. So a playlist of several modes is only right with the place of
the entry that is played. Freelance, Classic, Inferno 3v3 and 6v6, Doubles (Skirmish and Salvage for two) and the second year's Iron Banner Control have several. `activities/playlist-entries.tsv` holds all 82 lists, those of the strikes and Nightfalls too.

**When.** The content has a calendar (tag `0x80A5E24F`: `{i16 flag, u8 state, u64 time}`). Trials of Osiris has one flag for each
map and one weekend for each flag, from 30 September 2016 to 3 October 2017; Iron Banner Control of the second year picks its mode
the same way. `activities/playlist-flags.tsv` holds the dates of the flags the lists wait for. What happens after October 2017 is not
in the content: the host plays the last year again, 52 weeks at a time.

## Every mode has its record

Tag `0x80B1A070` (class `0x80802951`, 63 records of 0x140 bytes; `0x3DD280` finds one by name hash). `activities/mode-records.tsv`:

- `+0x1C`, a time in seconds, by its values the wait for the next life: 3.5 in Clash, Control, Rumble and Supremacy; 7 in Skirmish, Doubles,
  Salvage and Rift; 5 in Inferno Rumble; 0 in Mayhem; -1 in Elimination, Trials and Crimson Doubles. No code that reads it was found.
- `+0x28`, the spawn policy: `player_pvp`, `player_pvp_3v3`, `player_pvp_ffa`, `singularity`, ...
- `+0x40`, the scoreboard definition the mode plays by. This settles which of the 23 belongs to which mode: `pvp` Clash, `dominion`
  Control, `singularity` Rift, `pvp_kill_confirmed` Supremacy, `pvp_elimination` Elimination, Trials **and Crimson Doubles**, ...

No scoreboard definition adds to `score`: they count kills, captures, revives.

- `+0x128`, **the mode's own options**, 136 to 169 of them (`activities/mode-options.tsv`). The client builds an activity's table of options from
  them and from the list in the server's global activity state (`0x417B00`). They hold what `crucible.json` had to make up:

| Mode | `score_to_win` | `time_limit` | A side | Kill | Capture | Else |
|---|---|---|---|---|---|---|
| Clash, Iron Banner Clash | 10000 | 720 | 6 | 100 | | |
| Inferno Clash | 7500 | 600 | 6 | 100 | | |
| Control, Iron Banner Control | 20000 | 720 | 6 | 100 | 75, neutralize 25 | offense, defense 25 |
| Inferno Control | 15000 | 600 | 6 | 100 | 75, 25 | |
| Combined Arms | 15000 | 720 | 6 | 100 | 75, 25 | vehicles 50 to 75 |
| Zone Control | 1500 | 600 | 6 | 0 | 0 | 10 a zone, 300 for all three |
| Skirmish / Inferno | 5000 / 3500 | 720 / 600 | 3 | 100 | | revive 50 |
| Doubles, Inferno Doubles | 3500 | 720 | 2 | 100 | | |
| Salvage / Inferno | 7500 / 5000 | 720 | 3 | 100 | not named yet | |
| Rift | 20000 | 720 | 6 | 100 | runner 800, side 0 | runner defense 50 |
| Rumble / Inferno | 2500 / 1500 | 600 / 480 | 1 | 100 | | assist 25 |
| Mayhem Clash / Rumble | 110000 / 25000 | 420 | 6 / 1 | 1000 | | everything tenfold |
| Supremacy / Inferno / Mayhem / Rumble | 120 / 100 / 70 / 40 | 600 / 540 / 420 / 600 | 6, 1 | 0 | a Crest 1 | |
| Elimination, Trials, Crimson Doubles | 5 rounds | 90 a round | 3, 2 | 0 | | `use_round_scoring` |

  An assist is 50 in most, a precision, melee or grenade kill 10 more, a heavy one 15, one with a super 25, the leader 50. `force_respawn_timer` is 10 s, 5 in
  Supremacy, 1 in Mayhem, -1 in Elimination; `allow_resurrection` is on in the modes of three and two.

The names were found by trying words against the hashes (`base_kill_score`, `base_capture_score`, `base_neutralize_score`, `control_offense_score`,
`base_zone_control_score`, `base_flag_capture_runner_score`, `allow_resurrection`, `use_round_scoring`, ...); some 200 have none yet, among
them three of Control's (100, 200 and 50: `0xBF88B7AA`, `0x1ED4689F`, `0x3D34137D`) and Salvage's points. Who gets which points, the side or the player, is not said.

## What a player chooses in the lobby

Tag `0x80A5FF9F`: 59 options with their values (`activities/match-options.tsv`). The launch names what was chosen: in the activity
selection of the startup request (`0x8080198E` at `+0xC`) the count is at `+0x14` and the pairs `{u16 option, u16 value}` follow. The score and time
lists are the numbers of the preset tags that set `score_to_win` and `time_limit`; where a match is won by rounds they are 3, 5, 7, 10 and 60 to
420 s.

## Every map holds every mode

All 31 maps (without the four race tracks) carry the rows of every mode under the same names, in lists whose group and
indices differ (`scripts/crucible-rows.tsv`):

| Mode | Its script's name | Rows |
|---|---|---|
| Clash, Rumble, Skirmish | `slayer`, `slayer_ffa`, `slayer_3v3` | the HUD's objective |
| Control | `dominion` | `zones[0..2]`, the objective |
| Salvage | `salvage` | `relics[0..6]`, `probe`, `capture_zone`, the objective |
| Rift | `singularity` | `flag_object` (the Spark), `flag_capture_zones[0..1]`, four objectives |
| Supremacy | `kill_confirmed` | the objective; the Crests have no row |
| Elimination, Trials | `elimination` | `tiebreaker` zones, the objective, a fade |
| all | `heavy_ammo_manager`, `special_ammo_manager`, `pvp_controller` | the ammo crates, Shaxx, the landing scenes |

The scripts that ran them were the server's and are not in the content (the restored ones are start-only stubs).

## A zone

An object with the `Capturable` component runs by itself in the console that simulates the match. The host's order in the object's command
list is `0x808029FE` (locked, reset, who may fill it: 56578 `0x3E5DE0`); its report in the object's B is `0x8080244D`: `+0` the owner's team id (the Crucible's
start at 16), `+1` locked, `+4`, `+8` the two counts, `+0xC` how full it is (`0x3E5FD0`). With `D1_AH_CRUCIBLE_ZONES` the match host puts the
three zones out when play starts and scores a zone's owner. Seen in the game: two private Controls on The Anomaly (native, 30 December 2026).

## A round

Elimination, Trials and Crimson Doubles play in rounds, and between two rounds the game's world starts again: the same restart a raid's wipe
makes ([`WorldRestart`](../ps4/d1-server/crates/d1-activity-host/src/script_bridge.rs)). Addresses are 56578's, read offline.

- **The names say so.** Each map's `elimination` script has a `wipe_fade_sequence`; only the five round records have `quick_wipe_timer` (20),
  `team_wipe_auto_respawn` (on), `team_wipe_auto_respawn_timer` (0), `team_wipe_respawn_all_players` (on) and `minimum_seconds_to_respawn` (-1);
  `hard_wipe_ui_seconds` is 14 there, 15 in the raids and 5 elsewhere. The names were found by hashing word combinations and fit their values;
  that the 20 are tenths of a second, as the raid's countdown (70), is inferred.
- **The client's side** (`0x3D97E0`): on the restart's state 1 it fades out; `hard_wipe_ui_seconds` and one second later it waits for state 4 with
  the lifetime at 3 or 4, then asks for a first spawn for its own players without a body (`0x919450`) and fades in. Nobody is stood up before
  the host is back at state 0 (`0x3D5F30`, `0x415700`). A host that takes the 4 away too early leaves the player down and the screen black: with
  15 s in a raid's own rules and the 4 gone after 7.3 s, that would explain why nobody stood up under `D1_AH_OWN_RULES=1`. How far the client is
  stands in its udt 21 at `+0x200`, so the host now waits for it.
- **Nobody comes back by themselves**: the respawn time is -1 (`0x3DD790`, `0x412800`). A game that loads while the lifetime is 3 already leaves its
  player down as well (option `0x62DA8B8A`, in the round records alone). The map used to be served with lifetime 3 from its first list on, so by
  this reading nobody would stand in an Elimination at all (no run of one is on record); it is now served with 1, and the countdown waits until every player's game is in the world.
- **The sides change by themselves**: a first spawn picks among the landing points, and the policy (`0x80AAEC12`, `+0xC`) takes 900 off the one this
  player used last (`0x416410`). Unverified: whether that memory outlives the restart.
- **The board** (`0x80AAEC0C`): a side's `score` is its rounds; `round_won`, its last column, is 1 for who has just won, and by it the HUD names the
  winner (`0x4005C0`). How many of a side stand the client counts itself, and that somebody is the last one (`0x3D6080`).
- **What is said**: incidents 2450 `pvp_round_won` and 1329 `pvp_round_lost` name a side (body selector 4 = `0x80800DD4`: the head and an i8),
  164 `pvp_round_tied` nobody. They have no names in the catalogue; the hashes are these names'.
- **When its time is over**: `elimination.tiebreaker` is one zone, and on all 31 maps the very object of one of that map's Control zones (Skyshock calls its script `elimination_mangle`).
  Recorded matches of [Trials](crucible-modes/trials.md) and [Crimson Doubles](crucible-modes/doubles.md) show it open for 30 s when the round's
  time is over, and a round nobody took go to the side with more left. Inferred: that who takes it has the round. **Ours**: a round
  nobody took is drawn when both sides are level.
  The clock goes back to 0:30 there, and the feed says "Overtime!" and "Capture the Zone!". Those are the content's texts of incidents 2720
  (`pvp_sudden_death`) and 1882 (no name known), both about nobody, so a server's to say: a text library (`0x8080035A`; here `0x80AA3F16` and
  `0x80AAEC18`) keeps an incident's text under the incident's own hash. By the same way 2401 is "Mercy Rule Active" (`pvp_mercy_rule_activated`),
  and 3874 and 3873, about a side, say that Alpha or Bravo wins by decision. Nothing sends these three yet.
- **Open**: `0xD3320C25`, 7 in the round modes, 0 in Skirmish and Doubles, absent where nobody is revived.
  `minimum_seconds_to_resurrect` is 7; the client takes another number from the player's own record when the host gives one (`0x90A140`).

## Ammunition

Names of the options were found by trying words against their hashes; in every mode their values fit them (seconds):

| Option | Most modes | Rounds | Mayhem | Inferno |
|---|---|---|---|---|
| `special_ammo_initial_respawn_warn_time`, `..._respawn_time` | 44, 60 | 14, 30 | 14, 30 | 44 or 104, 60 or 120 |
| `special_ammo_respawn_warn_time`, `special_ammo_respawn_time` | 44, 60 | 29, 45 | 14, 30 | 44 or 104, 60 or 120 |
| `heavy_ammo_warn_time`, `heavy_ammo_respawn_time` | 285, 300 | 1, 17 | 75, 90 | 284, 300 |
| `neutral_heavy_ammo`, `heavy_ammo_score_threshold` | | yes, 3 | | |
| `0x864BDD3B` (name not found): how often the heavy ammunition comes | 1 or 0 | 1 or 0 | 100 | 0 |

- **The crates** are objects: three to five special ones a map, one place each; two heavy ones for the sides, two or three places each, and one in the
  middle. The heavy ones' places carry weights (`+0x90` of the row's definition, class `0x808005CB`): with a place below 0 in the row's A (`+4`) the console that
  simulates the match picks the best free one itself (`0x124A30`).
- **Using one** is the client's (component `0x8080211F`, `0x3EC510`): once, then it is used up. What it gives (class `0x80800576`) goes to whoever
  passes its content's filters (`s_object_filter_player`, `_faction_relationship` 2 and `_distance` in the executable's type names): players of one side,
  within 75 m of a special one and 20 m of a heavy one. The heavy one's also says `pvp_heavy_picked_up` (3377).
- **Shut or open.** The component is made of the interaction component `0x80802BB9`, which takes the interactable command `0x80802140` (`0x3C67B0`). The special crates have an
  effect for the time they are shut, the hop-on row `special_ammo_manager.ho_locked_effect` with two filters, one for the crates and one that stays empty.
- **The clock on the marker** is the countdown command `0x808027E9` (component `0x8080215B`), whose last bool shows it on the marker (`0x3CBA70`).
  The crates' own effects are called `warn` and `available`: so a crate stands there while it is still coming, with its clock on, and the clock is switched off as it opens.
- **Announcing it** is the host's: `pvp_special_ammo_warning` (1104), `pvp_special_ammo_spawn` (3793), `pvp_heavy_ammo_warning` (1797),
  `pvp_heavy_ammo_spawn` (1202). Their hashes are nowhere in the executable; none of them is about anybody. The voice is an
  object of its own, `pvp_controller.pvp_announcer_shaxx`, with the lines in its content (three more for the factions' people have next to none).
- **What comes back** is the object's B (`0x80800387`, `0x123DB0`): `+0` which one, `+4` it stands.

With `D1_AH_CRUCIBLE_ZONES` the match host does its part (`pvp_field.rs`). Ours, because the scripts that did it are not in the content: all
crates of a kind come in one wave, the next one a `respawn_time` after the last; the threshold is the rounds the leading side has won; the heavy
ammunition comes as often as `0x864BDD3B` says, in a match or in each round: once in most, as in [recorded matches](crucible-modes/README.md) on the last version, again and again in Mayhem, never in Inferno. Known from
the host's logs of two private matches (native): in a Rift on Rusted Lands (28 December 2026) the client reported four special crates standing from 44 s on and
two heavy ones from 285 s; one of each was gone once it was used, and that one alone came again with the next wave (the heavy one too, before it was made to come
once). In a Skirmish on The Anomaly (30 December 2026) the special ones were there at 60 s. Nobody has looked at how a crate and its clock are drawn, or at what a
player gets from one.
