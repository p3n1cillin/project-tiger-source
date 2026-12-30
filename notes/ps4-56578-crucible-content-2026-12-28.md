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
three zones out when play starts and scores a zone's owner. Unverified: nobody has seen it yet.
