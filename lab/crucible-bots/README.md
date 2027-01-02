<!-- SPDX-License-Identifier: GPL-2.0-or-later -->

# Crucible bots (lab, 56578)

Bot Guardians that play Crucible against you and each other, offline, on the project's local servers.
**Off unless you run it by hand.** Nothing here is part of a profile, the launcher or the servers: the
scripts attach to a running game and change only that game's memory, so closing the game undoes them.

Status: early. A 6v6 (you plus 11 bots) runs on Rusted Lands and the bots fight. Aim, navigation away from Rusted
Lands and grenade use are still weak, and every address below was found in live lab sessions on one PC. They are
56578 (01.33) addresses and need
re-deriving and review before anything here is trusted or wired into the launcher.

## How bots join a match

1. **Player record.** `phantom.add_bot` calls the client's own add-player function on the game thread
   (a short code cave, `phantom.call_live`) with a record built from player 0's (`build_record`).
2. **Character.** `phantom.dress` copies player 0's character data range into the bot's record and calls
   the game's set-definition function, so the bot wears your character's gear.
3. **Body.** `phantom.spawn_body` builds a biped for the record at a position (`at=`) or an offset from
   you. A dead bot's body is rebuilt the same way, **no sooner than about 6 s after death**: rebuilding at
   once crashed the client (0x65B7F2) in two lab runs.
4. **Teams.** (With a host that names teams, Alpha is 16 and Bravo 17; `brain.game_team` goes by yours.) `firetest.set_body_team` writes the body-team byte (array at `[eboot+0x25D9CC0]`, indexed by
   biped handle & 0x1FFF). You are team 0; bot *i* is `i % 2`. The game then blocks friendly fire itself.
5. **Localize.** A bot's record +0x620 set to the local identity (`firetest.localize`) makes the game take
   the bot for you: a grenade or melee needs that for a moment (`ability_swap`). Shooting does not.

## What drives them

- **Actions.** Each tick a cave copies player 0's action into every bot slot of the per-player update
  block (`eboot+0x26C70E0`, `+0x20 + i*0xE0`), then applies the bot's overrides (`actions.py`):
  - flags at +4: fire 0x800000, jump 0x10, crouch 0x1;
  - yaw +8 and pitch +0xC in radians (pitch positive is down);
  - move stick +0x20/+0x24;
  - weapon slot +0x80 (0 primary, 1 special, 2 heavy);
  - the bot's own eye position +0xA0..+0xAC, without which its shots come from your camera;
  - reload: +0x78 held about 0.5 s;
  - one byte for each ability slot: grenade +0x34, super +0x35, melee +0x36, jump +0x37, sprint +0x38; the Ghost is +0x3A, an emote +0x3C. Read in the executable (56578).
    Before, the bots hit out with +0x35: a super that is not charged presses the melee by itself (0x5AB90B), and one that is charged was spent on the punch. The super's byte
    was seen in the game with bots, the melee's not yet: `CB_OLD_ABILITY_BYTES=1` brings the old ones back. `bodylab/p0flags.log` has your own presses, to compare
    (R1: `+0x34:0x0->0x10000`, L1+R1: `0x100`).
- **Brain** (`brain.py`, `Brain.step`, 15 Hz):
  - target choice and head aim with lead;
  - a fire gate, plus trigger pulsing for semi-automatic weapons;
  - reloads, switching primary and special, heavy about once a minute;
  - rushing to melee inside a few metres, grenades, crouch and jump.
  - Each bot gives up for 3–6 s on a target it has pulled at 10 times without a hit, assuming it is
    behind a wall.
- **Real ammo.** The held weapon (unit +0x83C) has its reserve at +0x2490 and its magazine at +0x2494.
  `firetest.refill` tops these up, so bots no longer dry-fire.
- **Hit feedback** (`dmghook.py`). The HUD's damage handlers (dealt: 0x73F3D0; received: 0x73F6B0) are
  patched to copy each damage event into a ring buffer. Each event carries:
  - hit position and direction;
  - damage;
  - precision multiplier (about 2.16 on a headshot, 1.0 on the body);
  - victim or attacker biped.

  `run_team` pairs these into (attacker, victim, crit).
- **Learning.**
  - `Learner`: an evolution strategy over the aim and fight knobs, scored on kills, hits, crits and
    deaths.
  - `AimCal`: a pitch-offset bandit for each range band.
  - Crit height: learned from precision hits by anyone, including you.
  - Learned state goes to `bodylab/brain-memory.json` (git-ignored).
- **Spawns** (`spawnmap.py`).
  - Learns spawn points (position and facing) from where real players respawn.
  - Bots pick spawns far from enemies and near friends.
  - At the start of a match a bot in somebody's way (an enemy within 15 m, or right in a teammate) is dropped once and comes back at one of them.
  - New bodies are built one at a time, for whoever has been down longest: 10 s apart, 5 s with more than six bots (`CB_REBUILD_GAP`).
  - `spawnscan.py N` finds a map's spawns quickly: it drops you N times and parks an enemy bot on each
    spawn already used.
- **`noafk.py`** turns off the inactivity kick. It also puts in a guard for a null component read
  (0x82C6D9) that crashed the game once bots fired real ammo.

## Private Matches (`matchbots.py`)

`matchbots.py` watches the client and fills each Private Match with bots, by game type:

1. **Game type.** When the client enters a `pvp_` world it reads the launched activity hash from the run
   folder's `launched-activity.txt` (the responder's activity follow writes it) and looks the playlist up in
   `ps4/fixtures/56578/activities/crucible.json`: teams, team size, players. Control gets 11 bots (6v6),
   Skirmish 5 (3v3), Rumble 5 (free-for-all).
2. **Map and limits.** The lobby's choice never reaches the servers (the game sends it to its fireteam over the
   platform session, which the emulator does not carry), so `pmmap.py` reads it from the client while the
   lobby is open: u16 pairs {game type, map} followed by the options as {option, value index} pairs, and the
   content's option value lists (score and time limits). Nothing is kept by address: each read finds them by
   value and structure. It writes `crucible-lobby.txt` (`HASH MAP score=N time=S` per game type) in the run
   folder. Nothing reads that file yet; an activity host that does can follow separately.
3. **Bots.** Then it turns the inactivity kick off (`noafk.py`), adds the bots (`bodylab.py --do bots:N`) and
   runs the brains for the time limit plus 10 minutes. It asks `brainsrun.py` for a free-for-all
   (`CB_TEAM_MODE=ffa`) and the map's routes (`map=`, `navscan.py`); with the brain on `main` those are not
   there yet, so Rumble plays as two teams and the bots walk without routes. A later pull request brings them.

`py -3 lab/crucible-bots/bodylab/matchbots.py` keeps watching; `matchbots.py once` handles one match.
Started by the native game it leaves the Crucible to the servers, This PC's as well as ours: they say which match gets bots after a minute
(`D1_PVP_BOT_FILL`, `bodylab/server_fill.py`), and the Director's choice is for strikes, raids and the rest.
`D1_RUN_STAGING` (run folders) and `D1_SHAD_LOG` (the game's log) override the default locations. On Linux and macOS the run folder
is found through the file the running game writes to, else in `D1_DATA`.

The match HUD, clock and scores in a native Private Match come from the activity host (#1009), not from here,
and the `crucible-bot-join` / `crucible-bot-report` control lines only do something on a host with #1009.

This is a lab tool: every bot lives inside your one client, so a match simulates a 6v6 rather than exercising
Crucible matchmaking. Bots that join through `d1-mp`/shadnet matchmaking would test that, later.

## The walking map (`navmaps.py`)

The game has a walking map of its own for every place its enemies walk: patrol zones, strikes, raids, the Tower, some Crucible maps. When the bots come to a world they have no map
of, `matchbots.py` has `navmaps.py` read it from your packages (some seconds, once for each world). It is made from game data, stays on your PC and is git-ignored
(`bodylab/navmesh-<world>.json`). It needs `d1-oracle`, which a session has.

Where the game has none (most Crucible maps) it is as before: a scan of the running game, else the floor the bots have learned. `bodylab/navmesh-<world>.tried` says so; delete it to
have the packages read again.

Known gap: the game's enemies stay in their areas, so its map ends at doorways. The planner steps over a gap of up to 4 m there, and that guess leads into a wall at times.

## The map the bots feel out (`lidar.py`, off unless `CB_LIDAR=1`)

The walking maps say where there is floor, not what stands on it. With `CB_LIDAR=1` the bots, and your Guardian, look all round them with the game's own rays, as a LIDAR does, and
share what they find:

- **The sweep.** Rays go out at three heights and a little up and down, each a golden angle on from the last. A direction the map knows already is not asked again, but every eighth is, because
  doors open. Beside them, rays straight down find the floor within 4.5 m, and where there is none.
- **The map.** Cubes of half a metre that count for and against: a hit makes one full, a ray that goes through empties it, so a door that has opened is forgotten after a few looks. Each full
  cube keeps the surface that was met in it, and only a ray that goes through that surface counts against it.
- **What it answers.** Is the line from here to there clear, blocked, or not known? Is what blocks it the level or a thing (a door, worth one "use")? Where does the floor end? Where is the
  nearest place on foot that none of these eyes sees, and does one have to crouch there?
- **What the bots do with it so far.** Only one thing: whoever breaks off a fight goes behind the nearest cover on this map, corner by corner; without one it is as before.
- **What it costs.** At most `CB_LIDAR_RATE` rays a second for all bots together, in what their own questions leave of each batch of 64, and 0.1 to 0.2 ms of Python a ray.

The level's walls are kept for the next run in `bodylab/lidar-<world>.json`: made from your game, on your PC, git-ignored; delete it and they look again. The cost was measured and the answers
were held against walls offline only. Nobody has seen it in the game yet.

## The zones of Control (`modeplaces.py`)

In Control and Zone Control the bots go for the map's own three zones. Where they are is read once for each map from your packages (`bodylab/modeplaces.py WORLD`, about
3 s; `bodylab/places-<map>.json` stays on your PC), and whose they are from the log of the match's host on this PC. Without the first they make three places up, as before;
without the second, and with the servers' zones switched off (`D1_AH_CRUCIBLE_ZONES`), they reckon whose a zone is by who stands in it.

## Who they are (`people.py`)

`matchbots.py people` makes every bot somebody, out of a cast of 1,000 made-up players (`names.py`). One brain plays them all; a person is what differs:

| Kind | Wants | Reaction (median) | Plays |
|---|---|---|---|
| grinder | to play with you | 0.35 to 0.45 s | stays near you, average aim |
| sherpa | everybody to get through | 0.3 to 0.4 s | calm, first at whoever is down |
| sweat | to win | about 0.27 s | exact, goes for the head, goes their own way, stubborn when it goes badly |
| casual | to have fun | about 0.5 s | loose aim, wanders, runs when it hurts |

- **Reaction.** It counts from the moment somebody comes into sight, is never twice the same, shorter when they knew where to look, longer when surprised, and slower
  after a bad run. Until then neither the lock-on nor the trigger works. The aim has an error of its own, which settles on a target. The medians are from
  five matches (56578, d1native on Windows, 27 Dec); all the numbers behind them are ours, not measurements of players.
- **Name and guns.** The name goes into the record a bot joins with. The guns (`GUNS`) go into its gear list with the item tables' own stats and dyes, and the game's own
  function makes the body's configuration from it (`phantom.build_own`). They have no perks yet, and class and subclass are still yours. `CB_PEOPLE_GUNS=0`: your guns.
- **Armour.** Five pieces and a shader (`looks.py`), drawn by the name's own seed out of pools for each class and kind: a sweat has an exotic of Year 3 with armour of the
  Trials and the Iron Banner, a sherpa what drops in the raids, a grinder what the Vanguard, the factions and the strikes give, a casual whatever they picked up. Never
  more than one exotic. The same name always wears the same; only where two in one place would look alike does the later one change (about two in a hundred, with 16 people
  out of a thousand). `how_many` counts the looks in the pools: 1.2 to 65 million for each kind in each class. It is for your class, the one they all have. `CB_PEOPLE_LOOKS=0`:
  your armour. How a body comes by its armour was read in the code of 56578 (`phantom.py`, above `SHADER`). Seen in Skirmishes with five of them, all Titans: everybody
  in armour and colours of their own, after a respawn too. Hunters and Warlocks have not been seen.
- **What they remember.** Matches with you and against you, in `people.json` in `%LOCALAPPDATA%\matchmaking-bots`. About half of the seats go to people you
  have met, and who has often been on your side turns up more, sits with you more and stays closer. Delete the file and they start over.
- `people` includes `keys`: the host scores each bot. For the score on the HUD the host has to give each bot a seat of its own (`MatchRegistry::seat_for`): without that they
  all sat on the player's, and it stayed at 0.

Seen in a Skirmish with five of them: names, reactions, teams, guns with their own magazines, armour, and the score. Not seen: strikes and raids with `people`, more than five, and
whether they feel right to play with.

## Your friends list (`friends.py`)

Twelve of them are in the game's own roster, as friends: on or off, doing something, and you invite them with the game's own "Invite to Fireteam".

1. **Turn it on** in two places, both off by default: `"friends": true` in `mod.json` (or `CB_FRIENDS=1` for one run; both with `people`), and `D1_BOT_FRIENDS=<a file, for example
   friends.json in %LOCALAPPDATA%\matchmaking-bots>` for the responder, which needs `D1_MP=1`. `D1_ROSTER_ACTIVITY=1` lets their Player Details page name what they do.
2. **Who.** Up to seven people you have played with, and new ones for the rest; kept in `friend-list.json` beside `people.json`. They are on by their own hours. In between they are in
   orbit, in the Tower, on patrol, in a strike, in a raid or in the Crucible, by what their kind likes.
3. **Asked.** They answer after some seconds, later when they have a match to finish. Whether they come depends on their kind, on how often you have played together, on what they
   are doing, and on how long they are still on. `bodylab/matchbots.txt` says what they said; the game shows nothing of a no, as it does with people.
4. **With you.** They are in the platform's session of your fireteam, and their roster card has your fireteam's number, by which the game tells who belongs to you. In the next
   activity they are the first bots beside you (outside the Crucible only with `"pve_bots": true`). They stay until their evening is over, and never go in the middle of something. `python bodylab/friends.py leave NAME` (or `all`)
   sends them home, `... come NAME` brings them without an invitation, and without words it lists everybody.
5. **In the orbit's roster.** The game fills "Fireteam" there from its own session, which no server can write to. `"friends_in_orbit": true` (or `CB_FRIENDS_IN_ORBIT=1`) puts them on
   that list in the game's memory (`together.py orbit`) and takes them off as soon as you leave orbit. Off. A bot's
   entry there is a copy of yours, and yours changes with the destination you pick, so they get a new copy then: with the old one Launch stays red ("Synchronizing your Fireteam...").
   What the list and the roster make of it is also run offline with the game's own code (`tests/test_crucible_bots_together.py`).

Seen in the game (56578, d1native on Windows, 29 Dec, one person): twelve friends with level, Light and emblem; invited with the game's own button, some come and some are busy; two of them
in orbit's roster, each with a ship beside the player's; a destination picked, the launch, and both beside the player on patrol. Not there yet: taking one out with the game's own option; on
patrol they have the player's level over their heads, and in orbit the player's ship.

They exist on your PC only. The responder refuses the setting unless every address it listens on is this machine's loopback and nothing about it is a hosted set's, and it drops
them for good before it answers a second player. The tool does nothing unless the live session's `server.env` names the file.

## Bots every player sees (`together.py`)

The bots above live inside one client: nobody else sees them. With `"pve_bots": true` and `"shared_bots": true` in `mod.json`, `matchbots.py` fills strikes, raids,
missions and patrols with players of the fireteam's own session instead, as many as the fireteam is short of. The servers need two
settings: `D1_AH_SHARED_INSTANCES=1` for the activity host and `D1_BOT_CARDS=1` for the responder (both off by default).

1. The activity host lists them as members of the activity, with the machine id of the console that holds the session: that console plays
   them. `fireteam-bots N` in its control file says how many seats the fireteam has in all (0: no bots); the host lists N less the
   fireteam's players, at most 11, so a player who joins takes a bot's place in that list. They go when that console leaves, and an
   instance somebody else holds (a public area) lists none. The line does not say which console ordered: the first connection in an
   instance to read the control file takes it, and the holder of that instance's simulation is taken to play the bots. With more
   than one person or instance on the server that can be the wrong console, so order with only your own fireteam on it.
2. That console puts them on the session's player list with the game's "find or add player" (`together.c`). The game sends the list to the
   others, and to whoever joins later, and every game makes the players itself.
3. The console that holds the session builds their bodies and runs the brains.
4. The responder answers for their accounts with the cards of the server's own player, under the bots' keys and the names "Bot 1", "Bot 2"
   (`bot_cards.rs`), so that the others can show a Guardian with gear.

A game takes one player of a console and no more, and each game sees to that itself. So **every** game of the fireteam needs the change
(`together.py join`; `matchbots.py` makes it), not only the one that plays the bots. Only for one's own server.

By hand, in an activity, on the PC of whoever holds the session (the first one in): `together.py 3` (three bots), then `brainsrun.py` as above.
`together.py 0` takes them out, `together.py look` says who is on the list.

**Seen in the game:** with one person in Crota's End (56578, tester release 0.1.38, emulator 0f031901), `matchbots.py` filled the raid with five bots;
all five had bodies, moved with their brains and were still there minutes later, and in an earlier run `together.py 0` took the bots' bodies away. **Not tried yet:** a second person in the fireteam, so how the others see the bots move is open, and whether a
friend can get into a session whose player list the bots have filled (their place is freed in the server's list, not yet in the game's);
joining in orbit (they join when the activity has loaded); the Crucible, which still has the bots of one client.
`tests/test_crucible_bots_together.py` runs the game's own session code on made-up sessions: every console has the same list.

## Running it

You need Python 3 with numpy, a client of the project and the local servers, set up as in `tools/ps4_setup/README.md`
(Linux: `linux/d1-linux.sh`). `bodylab/guest.py` is the only file that knows which system and which client it is; everything
else asks it. The addresses are the same in both clients.

| | With the emulator | Without it (`native/`) |
|---|---|---|
| Windows | played, before `guest.py`; with it only tried against a stand-in for the game | played: a Skirmish on The Anomaly with five bots (27 Dec) |
| Linux | written; not tried in the game | every hook goes into the real program and it runs on, tried without a level; no match yet |
| macOS | written; never run. Needs `sudo`, and an emulator that lets itself be opened | yes, when the game starts them (its settings); not from a terminal |

- **Linux** lets a program look into another one only when it started it. The bots say so and name the command that allows it
  until the next restart: `sudo sysctl kernel.yama.ptrace_scope=0`. They stop the game for about a millisecond at a time to
  put their code in: every thread stands still, and one that is in the middle of the bytes to change is let out first.
- Pictures of the window (`shot.py`) are made on Windows only.
- Type `python3` where `py -3` is written, on Linux and macOS.


1. Start a session on local servers and load into a Crucible map. The lab used Rusted Lands (135).
2. Add the bots, then run a match:

   ```sh
   py -3 lab/crucible-bots/bodylab/bodylab.py --attach --do "bots:11"
   py -3 lab/crucible-bots/bodylab/brainsrun.py 900
   ```

   `brainsrun.py` localizes every bot and runs the brains for that many seconds. It writes
   `bodylab/brainsrun.txt`, which ends with hits, crits, kill credits, look error and the aim calibration.
   Writing `stop` to `bodylab/brain-control.txt` ends it early.
3. Optional: `py -3 lab/crucible-bots/bodylab/spawnscan.py 20` records the map's spawn points.

`matchbots.py` does this by itself for every match you start, for as long as it runs. When a round goes wrong it writes why to `bodylab/matchbots.txt` and starts over; a
brain run that ended with an error is written down with its last lines. A brain run that a closed game left behind is told to end before the next one begins (and ended
after twelve seconds), and none of its helper programs opens a window over the game.

**Rounds** (Elimination, Crimson Doubles; `bodylab/rounds.py`). Nobody comes back by themselves there, so the bots don't either: who falls lies there, a teammate sets
out from however far to get it up, and when the next round begins everybody without a body gets one, 1.5 s apart. When rounds begin and end is read in the log of the
match's host on this PC; a hosted server says it in `pvp_fill` of `discord-status.json` (`bodylab/hostlog.py`), with the bots' sides and what there is
to play for: Control's zones, the Relic that is out in Salvage, the Spark and the Rift its runner goes for, the zone that decides a round. No bot takes the Spark on
purpose. With a host that says neither, the bots come back within a round.

### In a strike (PvE)

`brainsrun.py SECONDS pveonly follow map=WORLD route=RUN[:T0:T1][+RUN2...]` puts the bots on one team with you
against the strike's enemies. `route=` names recordings of a player's run (`training/runs/RUN/track.csv`, one point
every 3 m, gaps filled from the nav mesh); the bots follow it ahead of you and respawn on the nav mesh beside it.
Options: `withyou` (you play alongside: your Guardian is never moved and nothing is used for you), `nosynth` (the
bots' shots never write enemy health; only the game's own damage counts), `unlimited` (every gun stays topped up),
`hitlog` (every hit to `bodylab/hitlog.csv`). The recordings come from a recorder that is not in this folder yet.
Optional lab files, each set by an environment variable and skipped when unset:

- `CB_BUNDLES_DIR`: a folder holding the lab's own content export `<world>.json`; the bots read squad row names from it
  to know which squads the script waits on. Unset = no lookup.
- `CB_HAZARDS_FILE`: a JSON file of no-go circles (metres) the bots steer around while phases 1 and 2 run, for example
  a world's laser webs: `{"<world>": [[x, y, radius], ...]}`. Unset or unreadable = no hazards.

When the script arms an interaction for the local Guardian, `brain.py` starts a helper, `useat.py`, which is not in this
folder yet; without it the brain logs that and does nothing.

### Matchmade activities and PvE fill (`matchbots.py`, `session.py`, `routes.py`)

Both parts below are off unless mod.json turns them on: `"pve_bots": true` (bots, `brainsrun.py` and `recorder.py`
in PvE worlds) and `"team_gap": true` (memory writes: the team byte, every 0.25 s while it holds). With neither set,
`matchbots.py` does what it did before: Crucible matches only, and no writes outside them.

`matchbots.py` can also fill matchmade playlists and PvE activities. `session.py` reads which activity the client launched
(the run folder's `launched-activity.txt`, else the activity host's own log line) and what kind it is (the world
table's activity types, then the world's name). In a raid or an arena the bots play on your team and stay with you: no route,
and they fight within `raid_leash_m` (40) or `arena_leash_m` (30) metres of you (mod.json; `"raid_route": true` gives a raid
its route back). One watcher runs at a time: a newer `matchbots.py` makes an older one quit. In a strike or Nightfall the
bots play on your team and follow a route from `routes.py`: `routes.json` beside it (`{"<world>": "RUN[:T0:T1][+...]"}`, by hand), else the longest walk in
that world among your own recordings (`training/runs/*/track.csv`). Recordings and routes stay on your own PC.
Without a route they play as in a raid (`strike_leash_m`, `story_leash_m`, `patrol_leash_m`: 40).
With a leash, a bot more than 35 m from you for 8 s is put beside you. The bots also learn which body part a hit lands on
and keep that in `lab/body-tags.txt` on your PC (`CB_LEARN_BODY_TAGS=0` turns it off). Plates are read from the script
host's call trace, which stops after 4000 calls: later in a long raid the bots no longer see a plate change.

In a raid the bots can also hold places for you, such as the three plates of the Vault of Glass opening (`holds.py`;
mod.json `holds` names the rows). It needs two things, and without them no bot holds anything:

- `D1_SCRIPTS_TRACE_CALLS=1` in the servers' environment before the session starts: the script host then logs which
  objects the script puts in the world, and a plate is held while its own object is there.
- The volumes' boxes from your own packages: `python3 tools/ps4_setup/d1-mission-objects.py venus_raid_1`.

### In the Vault of Glass (`raid.py`, `raid/`)

In `venus_raid_1` the bots know the raid itself and `holds.py` rests: one job per bot for each part's own mechanic. Two to a plate;
the lit Confluxes shared out; teams of two that stand where they see their Oracles (`eyes.py` asks the game's own rays); the
Templar's rings and his shield's moment; the pillars, the block and the two times behind the gates; Atheon's sendings. In the
Gorgons' Labyrinth and at the jump they wait and leave it to you (mod.json `raid_solo`, `["gorgons", "jump"]` unless set). When you
are down in a darkness zone, one gets you up. `coach.py` hears how each job went. The numbers in it are ours.

It needs "the whole Vault of Glass" (#1540) and the host that goes with it (#1539): the raid's scripts, `D1_AH_SCRIPTS_ROWS_ACTIVITIES`,
`D1_AH_HARD_WIPE_BY_SCRIPTS`, and a script bridge that takes `respawn_open` and `monitor_all` from the sidecar. A build without them has
no use for the way in below. And it needs:

- the raid's way in, set in the servers' environment before the session starts. It writes what stands where to
  `content/generated/raid.json`, counts the bots in the raid's volumes, and says when the party is dead (the client reports a bot's
  death as yours):

  ```
  D1_AH_SCRIPTS_SIDECAR=node <repository>/lab/crucible-bots/raid/sidecar.mjs
  D1_AH_HARD_WIPE_BY_SCRIPTS=1
  ```
- your own places and walking map, made from your own packages (game data: they stay on your PC, `.gitignore` keeps them out). `ORACLE`
  is `d1-oracle`, `EXPORT` the content export of the world:

  ```sh
  cd lab/crucible-bots/raid
  python3 bundletags.py ORACLE PACKAGES EBOOT CACHE EXPORT.json TAGS BUNDLE...            # the raid's bundles, by group id
  python3 raid_places.py TAGS EXPORT.json ../content/generated/bundles-export/venus_raid_1.places.json
  python3 point_sets.py TAGS ../content/generated/bundles-export/venus_raid_1.paths.json WRAPPED_TAG...     # the Gorgons' rounds
  python3 nav_from_packages.py ORACLE PACKAGES EBOOT CACHE ../../../tools/ps4_setup/d1-navmesh.py ../bodylab/navmesh-venus_raid_1.json ps4_venus_destination
  ```

Without the way in or without the places, `raid.py` gives nobody a job and `holds.py` has the plates, as in any other place.

### In Crota's End (`crota.py`, `hands.py`, `carry.py`)

In `moon_raid_1` each bot has a job for each part, too:

| Part | What they do |
|---|---|
| The Hellmouth, the Abyss | On the plate until the bridge stands; from lamp to lamp before you, never long at one (mod.json `raid_lead`, `false`: beside you) |
| The bridge | One on the plate, one at each totem, the others at the Swordbearer. One takes his sword over and kills the Gatekeeper; three over there hold the far plate for who is left |
| The hall | With you, the Shriekers first |
| Ir Yut | Two to each side, to its Wizard and its Shrieker; then all at her |
| Crota | Boomers, then the Swordbearer. One takes the sword, the others break his shield as it gets to him. The Oversoul is up: everybody at that |

What you do nobody else does: a plate you stand on, a totem you are at, the sword when you go for it. When you stand about for a while they go on without you, as far
as a part can be done that way.

**How a bot takes a sword.** The game offers what lies on the ground only to the player at the screen. So a bot goes to the sword, holds Square as you would, and then
its own body's action system is asked for it with the same request the console sends (`bodyops.c`, `TAKE`, made by the game's own thread). Whether it may have it is the
game's own answer. `carry.py` reads from the game where the swords lie, who has one and for how long.

It needs what the Vault needs (above), with your own files for `moon_raid_1`, and one more: `<world>.squadmap.json` from `lab/script-runner/tools/squadmap.py`, for where the
squads come from and where they stand. No place of the raid is written down in the code. The lamps of the Abyss have no tool yet: without them (`extra.route` in the places
file) the bots stay beside you there.

### In King's Fall, the Hall of Souls (`oryx.py`)

In `raid_epiphany` the bots know the first part, the six statues. Two of them go for the Relics, one to each side, and each has somebody with him who clears his way, out
and home again; the others hold the steps. At the statue the first waits for the second. Take a Relic yourself, and the bot that wanted it stays with the others. When all
six hum they lead you to the Portal. In the parts after it they stay with you.

A Relic is taken as the sword is: Square held, then the console's own request, from the bot's own body. The game says itself who has it. The raid's way in
(`raid/raid_hands.mjs`) puts the bot's key on that report, and reports for him that he used the statue.

It needs King's Fall's scripts and the host that goes with them, and your own files for `raid_epiphany`. Some Relics lie where nobody can walk. How to leap for them has no
tool here yet: without it (`extra.leaps` in the places file: take-off, highest point, landing) no bot gets those: take them yourself. `CB_BOT_KEYS=1` gives every bot a
name of its own; in a mission the host is then asked for a player bundle for each, so that what the raid puts on one player stays on the bot that earned it.

What came with it for every mode:

- **Eye height.** The bots' shots leave from the eye. How high that is was read once from your body when they started, and a Guardian who crouched just then sent every
  shot over the heads. It is now a number to begin with (`CB_EYE`) that their own hits correct as they play.
- **Weak spots.** Where each kind of enemy has its weak spot is learned from the critical hits, yours as well. Until then a few heights are tried, never above the head.
- **What blows up** (Cursed Thrall) is shot while it is far off, and not at all when it is upon a bot.
- **Edges.** In a raid nobody steps off the floor the walking map knows, sideways or backwards in a fight either (`CB_PIT_GUARD=0`: off).
- **A gun's damage** goes out with the body's team as well, where `CB_DAMAGE_TEAMS` applies.
- The coach marks what became of the shots, and the class shares what the best shot of them learned.

### What came with the raid and changed for every mode

The Crucible, strikes and patrols use the same brains. These are not behind a setting unless one is named. They were seen in the raid
(one player with five bots, 56578); in the Crucible and in strikes they are not checked yet.

- Writes into bodies (`bodyops.c`, `bodyops.py`: put a bot somewhere, move it, its speed, its rounds) are made by the game's own thread
  between two frames: the game packs its memory while it runs, and a write from outside once hit memory that had just been used again.
  Without the brains' hook they are made from outside, as before.
- `guardcac.py` is installed with the other crash guards: a body with no type that leaves the world (0xCAC832) no longer ends the game.
- `guard5f5.py` as well: some abilities write to a record only the player has when they begin and end (0x5F541A, 0x5F50C3), and a bot that used one ended the
  game. Seen once, with eleven bots; whether it is every time isn't known.
- Aiming at the game's own enemies: the lock-on and the check of it read the same body part; one that reads as no place is left out for
  2 s, not for good; how high on each kind of enemy is learned from the damage done there; a bot that lost the lock-on has it back after
  5 s. A bot stays with its enemy unless another one is 8 m better (`CB_STAY_M`).
- The gun against the game's own enemies: by the damage a second each does to that kind of body at that range, the primary until another
  one has shown that it does better.
- Nobody shoots through a teammate (before: not through you), and no heavy goes off beside one.
- A bot that gets you up looks at your Ghost and holds the use; before, no bot ever got anybody up.
- Walking: a corner is passed at 0.5 m unless the straight way is floor; which way a step to the side goes is voted on by all bots
  together; standing where it was told to stand is not taken for being stuck; a reload is held for 0.9 s.
- What a life against the game's own enemies teaches no longer moves the Crucible's knobs (`_learn_pve` in `brain-memory.json`).
- Bots are put beside you only where there is floor.
- **Edges** (`edges.py`). Before each move the bots ask the game for the ground one step and a sprint's length ahead, whichever way they move. With none there they slow down, stop,
  or push back, and don't hop. A way over the map that leads down is left alone. Whoever falls to their death anyway has shown the others the place: it is kept in
  `bodylab/falls-<world>.json`, nobody walks toward it again, and ways are found round it. `CB_RAY_CLIFF=0`: off.
- Looking for a way may cost so much and no more (`PLAN_NODES`, `PLAN_S` in `brain.py`): in The Devils' Lair a search for a way that there is not once took 24 s, and all bots stood
  still. Offline on that map (64,000 polygons, 200 pairs of places up to 120 m apart, a third of them without a way): 7.8 s at worst before, 0.14 s now, with the same ways found.
  Nobody looks again for 20 s, or until the map has a new way; a bot without one goes as near as it gets.

Off unless you ask for them:

| Setting | What it does |
|---|---|
| `CB_DAMAGE_TEAMS=1` | A new bot's damage goes out with its team, so its shots spare its own side. Unset: in the raid only; `0`: nowhere |
| `CB_RUN=1` | In the Crucible whoever is on the way to somewhere runs, half a second after the last sight of an enemy. Off: not seen in the game yet; watch whether more of them fall off edges |
| `CB_LIDAR=1` | The bots feel out the place around them and keep a map of it (`lidar.py`, below). `CB_LIDAR_RATE`: rays a second for all of them together, 480 unless you say otherwise |
| `CB_CRASHCATCH=1` | `crashcatch.py` keeps who called whom when the game ends (`_private/crashes`, the game's memory: it stays on your PC) |
| `CB_AIMLOG=1` | What every bot's aim did with the game's own enemies (`_private/tmp/aimlog-*.csv.gz`) |

What a run writes without being asked: in a raid, where everybody was once a second (`bodylab/teacher/bots-*.csv`, about 1 MB an hour, a new
file each run; nothing removes them), and the walking map it worked out (`%LOCALAPPDATA%\matchmaking-bots`, one file per map; it can be deleted).

All of it is 56578 only, unverified.

A two-team playlist started with one player stops at team selection (the activity host logs "1 players is outside
the 2 to 12 range"); `matchbots.py` then holds the player's team byte at 0 through the project's `d1-teams.py` layout
until the bots join (mod.json `team_gap`, off by default; `team_gap_after_s`). The pick's range (2 to 12) is the
mode's own, not the matchmaking minimum (6 in the captured Crucible configuration), so the test server's lower minimum
(#1263, `D1_MM_MIN_PLAYERS`) is not expected to replace it; not yet tried with #1263 in game.

How the bots follow a route (`brain.py`): each bot keeps its own place on the path and moves only along it, never across
a wall to a later leg; it aims a short way ahead, never past a bend or a point the game's rays saw behind a wall, and
walks straight there. The nav-mesh planner only takes a bot back to the path. A bot pressed against a wall backs off and
replans; one more than 40 points behind the front with no enemy seen for 10 s is put back near the front (lab cheat,
`teacher.py`). They sprint when travelling, jump only where the path rises, and deploy their Ghost at an armed console.
`routesim.py` runs `Brain.step()` offline against a mock wall, to compare changes without the game.

Known open (Devil's Lair): the Ghost deploy is not drawn for bots; bot sparrows; a super's tether can catch a teammate
(the object's team component is not set for bot casts: logged, not fixed).

`bodylab.py` without `--attach` would boot into the map through a script that needs the lab's enemy
content patch. That patch is built from game data, so it is not in the repository.

## Seen in the game

All runs: 56578 (01.33), project-tiger-shadps4 a5784ec, local servers, one PC, December 2026. Rusted Lands unless
a row says otherwise.

| Area | State |
|---|---|
| Private Match fill (`matchbots.py`) | Working (14 Dec, runs 20261214-141029 to 20261214-172514, with the brain from the later refresh and the activity host from #1009): Control 11 bots, Skirmish 5, Rumble 5 free-for-all, on The Anomaly and Bannerfall. Lobby map and limits read correctly (Control 20000 / 12:00, a Skirmish set to 2500). Not run with the brain on `main`. |
| Firing, reload, weapon switching (incl. heavy), melee, grenade | Working. A bot meleed the tester to death in 3.2 s. |
| Bots damage you and each other, teams, no friendly fire | Working. A 6v6 run gave about 104 kill credits in 6 minutes. |
| Precision hits | Working. Learned crit height 1.38 m over 18 hits. |
| Aim | Weak. About 0.5–0.8% of firing steps hit. Near range is best (about 4–6% at the best pitch offset); mid and long range are near 0. Per-pull look error is now logged to tell lag, lead and spread apart. |
| Supers | Input works (Golden Gun came out), but there is no reliable "super ready" signal, so it is off (`SUPER_SLOT=False`). |
| Spawn zones and flipping | Spawns are learned. Bots don't follow team zones or flips yet. |
| Health and shield fields | Not found yet. Damage numbers come from the hook instead. |
| PvE (strikes, Nightfalls, raids) | Early: bots target mission squads with per-enemy health offsets; not tuned. |
| Play away from Rusted Lands | Poor. No nav data was found on The Anomaly, so bots walk into walls and jump at ledges; grenades often hit themselves; reaction is slow (the aim waits to settle before firing). |
| Bot problems seen on 16 Dec | A friendly bot's grenade hurts you; your hit marker ticks when a bot hits someone; your super kills make orbs for every friendly bot; no bot revived you; bots carry your name and armour. Also: choosing The Anomaly in the lobby gave a different Moon map. |
| Floors and edges (`actions.py` ray cave, `raypulse.py`) | The brain asks the game's own ray cast (a down ray, and a shot-path ray before firing) instead of only its walked-cell map: bots turn at cliff edges, climb the ledges they can, stop firing into walls they cannot shoot through, and avoid floors that move (`raypulse.py` finds those). Lab runs on Twilight Gap and The Anomaly: climbs doubled with the edge turn; marking the moving floors cut stuck counts from 355 to 313 in one A/B (one run each, a test target, not a constant). |
| Matchmade Crucible (16 Dec) | A tester on release 0.1.22 (source `1e185823`, emulator `576a1ce`), running this branch's `matchbots.py` and brain: bots filled a **matchmade** Crucible match on the Moon for the first time, and in Private Matches the same day. The tester's verdict: they now play "like bad players, not the unusable ones they were". They still fire and kill, but react slowly after seeing you, rush often (mostly shotgun pushes) and miss a target that stands still by a little. One super was seen. |
| Crash guards (`guard*.py`) | Each patches a client crash seen after bot rebuilds or in PvE. Each checks the 7-12 bytes it replaces (exactly the bytes its jump overwrites) and that its 14-byte trampoline slot is empty, and refuses to install otherwise. Build 56578 only, unverified. |
| The Vault of Glass (`raid.py`) | One player with five bots, release 0.1.34 with a host of our own (22 Dec, emulator 0964f419): from the opening to the Gatekeepers' last waves. They hold the plates and the Confluxes, shoot Oracles, take part in the Templar's fight and carry the past's pillar. Still weak: slow at the Oracles, and they die more than a player would. Not seen: Atheon. |
| Crota's End (`crota.py`) | One player with five bots, release 0.1.34 with a host of our own (emulator 0964f419), started at the bridge: the bridge, the hall and Ir Yut's part to their ends. Every bot picked a sword up by itself and came over; the Gatekeepers died by the sword. Crota was fought and not beaten. Weak: they took long to find a place from which they see Ir Yut's Wizards, and broke Crota's shield at the wrong moment. The Hellmouth and the Abyss: played with an earlier state; there the bots fell off edges and were late at the lamps. |
| King's Fall, the Hall of Souls (`oryx.py`) | One player with bots, release 0.1.38 with a host of our own (24 Dec), build 56578; the bots' files were an earlier state of these. Bots took Relics by themselves, a second after they came to one. One was carried home to its statue; the second did not come in time, and no statue has been finished with Relics the game itself gave them. Weak: a Phalanx throws a bearer off the bridge, and the brains once stood still for half a minute. |

## Where help is wanted

- **Aim.** Use the look-error log to separate turn lag, lead and spread, then add yaw/lead calibration
  from the hit tap.
- **Health and shield.** Find the fields, so bots can play around damage.
- **Movement.** Navigation from tester playtraces (`tools/playtrace`) instead of the bots' own steering.
- **PvE.** Bots fighting mission squads.
- **Opt-in toggle.** A clean launcher setting, once the addresses are re-derived and reviewed.

## Files

| Path | Role |
|---|---|
| `bodylab/matchbots.py`, `bodylab/pmmap.py` | Private Match companion: game type → bot count; the lobby's map and limits |
| `bodylab/session.py`, `bodylab/routes.py` | The live session, the launched activity and its kind; a strike's route from your recordings |
| `bodylab/teacher.py`, `bodylab/routesim.py` | Watches the bots on a route (put-back of a bot far behind); offline route simulator |
| `bodylab/coach.py` | With no route (raids, arenas): stars and marks per bot change its habits (how early it slows near a place to hold, how far it hunts from you), kept per world |
| `bodylab/holds.py` | Which places of a raid want holding now (mod.json `holds`), from the script host's call trace and your own volume tables |
| `bodylab/raid.py`, `bodylab/eyes.py` | The Vault of Glass: one job per bot for each part; where an Oracle can be seen from |
| `bodylab/crota.py` | Crota's End: one job per bot for each part |
| `bodylab/oryx.py` | King's Fall: the Hall of Souls |
| `bodylab/hands.py`, `bodylab/carry.py` | A bot picks up a sword or a Relic, carries it, hits with it and leaps; which of them the game has, and in whose hands |
| `bodylab/sightmap.py` | The walking map as a picture: what stands between two places |
| `raid/sidecar.mjs`, `raid/raid_state.mjs`, `raid/raid_people.mjs`, `raid/raid_hands.mjs` | The raid's way in: the project's script sidecar with the bots' view of the raid, the volumes' counts, who carries what and the party's death |
| `raid/bundletags.py`, `raid/raid_places.py`, `raid/point_sets.py`, `raid/nav_from_packages.py`, `raid/bundle_volumes.py` | Your own places, patrol ways and walking map out of your packages |
| `bodylab/bodyops.c`, `bodylab/bodyops.py` | Writes into bodies, made by the game's own thread between two frames. The second carries the first compiled; `tests/test_crucible_bots_bodyops.py` runs both on a made-up world and compares |
| `bodylab/yourprompts.py` | Only what you can use puts a prompt on your screen, not what a bot stands at. Put in with the first bot |
| `bodylab/guardcac.py`, `bodylab/crashcatch.py` | A guard for a crash at an area change; who called whom when the game ends (`CB_CRASHCATCH=1`) |
| `bodylab/floorspot.py` | Where the bots are put beside you: only where there is floor |
| `bodylab/navmerge.py` | Scans the loaded world's nav mesh again when you are off the kept one (a raid's next region) and adds the new tiles |
| `bodylab/bodylab.py` | Command console (`--do "cmd;cmd"`): `bots N`, `localize`, `brains SECS` and probes |
| `bodylab/phantom.py` | Add, dress and spawn bot players |
| `bodylab/actions.py` | The action-override cave |
| `bodylab/brain.py` | Brain, learner, aim calibration and `run_team` (the match loop) |
| `bodylab/firetest.py` | Teams, localize, ammo, and the probes these were found with |
| `bodylab/dmghook.py` | Damage-event tap |
| `bodylab/spawnmap.py`, `bodylab/spawnscan.py` | Spawn map, and fast spawn discovery |
| `bodylab/brainsrun.py` | Runs a match on an open game |
| `bodylab/friends.py` | Your friends list: who is on, what they do, whether they come |
| `bodylab/goto.py`, `bodylab/shot.py`, `bodylab/noafk.py` | Positions, window screenshots, the inactivity kick |
| `lab/lab.py`, `director/director.py`, `perf/sampler.py`, `unlock/unlock_crucible.py` | Shared helpers: the game attach, entity probes, frame timing, the memory reader loader |
| `bodylab/lidar.py` | A map of walls, edges and cover, felt with the game's own rays all round |
| `bodylab/edges.py` | Not walking off cliffs, and what everybody learns from somebody's fall |
| `bodylab/gamelog.py` | Where you are, by the game's log |
| `bodylab/navmaps.py`, `bodylab/navmesh.py` | The game's own walking maps, from your packages, and routes on them |
| `bodylab/modeplaces.py`, `bodylab/hostlog.py` | A Crucible map's own zones, from your packages; what the match's host says in its log |
| `bodylab/navscan.py` | The nav-data memory scan, where the packages give nothing |
| `bodylab/guard*.py` | Crash guards (code caves) for client crashes seen in bot sessions |
| `bodylab/godaim.py` | Lab-only aim probe: chains into the action cave, patches no game code itself |
| `bodylab/raypulse.py` | Down rays over a small square, repeated: finds the cells of a floor that moves |
| `bodylab/loadtrack.py` | Read-only load timer: seconds per world-controller state, with the emulator's disk reads and CPU, to trace slow loads |
