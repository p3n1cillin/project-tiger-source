# Mission sandbox

**In the launcher: This PC, Tools, Build, "Open the sandbox".**

A page on your own computer that runs a mission's real scripts against a simulated player: watch it in 3D or on a flat
map, take it apart into steps, change it, play it again, or play it in the real game on This PC. Unless **Live** is on,
what you see is what the scripts do when a client answers as this simulation does, **not** proof of what happens in game.

## With the launcher

You need the release and your own copy of the game, set up in the launcher. Nothing else: no Node, Python, Rust or
decoder to install, no variables to set.

- The first click reads your copy (some seconds) and the page says so. Later clicks open the page at once.
- The first time you open a world, its map and level are made; that takes some seconds to half a minute.
- It serves on this computer only (port 8791, or a free one), and ends when you close the launcher.
- Everything it writes is in your Project Tiger data folder (`sandbox/`): the rows, maps, levels, your drafts and
  `sandbox.log`. It is game data: do not share it. "Save report" includes `sandbox.log`, which names steps and errors.
- A This PC session uses the same rows for its mission scripts, so whichever comes first reads them.
- If your copy of the game changes, it reads it again by itself. Drafts stay. It wants 2 GB of free disk for that.

The level (`<world>.glb`) is the game's own buildings, terrain and rocks, one flat colour per material, at most 60 MB.
Where a world is larger it uses the game's lower detail, then leaves out small pieces, then what is farthest from the
walk map. Sky, water, decals, characters and placed objects are not in it. A colour is the average of the material's
first colour texture; where that texture holds masks rather than colours, the surface is drawn a neutral grey-brown.
Some places have no walk map in the game (the start of `strike_vampire`): Shift-click puts the player there.

On Linux and macOS the button is the same. Python is the system's (the launcher needs it anyway).

## From a repository checkout (contributors)

You need [Node 22 or newer](https://nodejs.org/) and Blam Network's MIT libraries, whose source is in
`tools/script-host/third_party/tiger`. Build them once:

```sh
cd tools/script-host/third_party/tiger
npm ci --ignore-scripts
npm run build -w @blamnetwork/poodle -w @blamnetwork/gibbon -w @blamnetwork/bullshcript
```

Then,
from the repository, the same command on Windows, Linux and macOS:

```sh
node tools/script-host/tools/sandbox.mjs
```

and open the address it prints (`http://127.0.0.1:8791/`).

Without game data every mission opens and runs on stand-in rows, with no places and no 3D, and the lists show only some
of the rows the scripts name (no enemy groups). For your own copy's rows, places and maps, either start what the
launcher starts:

```sh
node tools/script-host/tools/launch.mjs --game <your game folder>
```

or do the steps by hand: export the rows once, set `D1_BUNDLES_DIR` to the export folder, and make a world's map and
level (the page's "Make the map", or the two tools):

```sh
node tools/script-host/tools/export-bundles.mjs <your packages folder> <an export folder outside the repository>
python tools/ps4_setup/d1-sandbox-map.py <world>
python tools/ps4_setup/d1-sandbox-geometry.py <world>
```

`D1_NAV_PACKAGES` names the packages folder (for a split dump both, base first, joined as in `PATH`). The level also
needs [Rust](https://rustup.rs/), or `D1_SERVER_BIN` naming a folder with `d1-world-geometry`. Maps, levels and drafts
are kept under `<user data>/ProjectTiger/sandbox`; `D1_SANDBOX_DATA` moves that folder, `D1_SANDBOX_MAPS` or `--maps`
the maps. Never add them to the repository.

## Look at a mission

Pick a world and **Open**. **Play** with **Auto player** on walks the mission by itself. In the 3D view drag to orbit,
right-drag to look around, W A S D Q E to fly (Shift faster), F to centre on the selection; click walks there,
Shift-click puts the player there (both by the walk map, also while only the level is shown). **Show** switches between
the level, the walk map and both; **Area** shows one part of the world. **Camera** follows the player, walks like the player or looks from above; **Cut
above** takes off roofs. The strip at the bottom is the mission as steps (**Go** plays up to one). On the right: what
the scripts wait for, findings and the timeline. The lists on the left have a button for everything that can be done by
hand.

## Problems, and the command line

**Check this mission** under Problems lists what looks wrong: a step closed by a timer alone, a wait for a group no
script places, a wait nothing ended, a squad sent without orders, a door left shut on the way, a marker far from the
trigger the step waits on, a named boss alive twice, a mission that hangs after the party dies, a run that reached its time limit, scripts that do not compile. Each entry names the
file and line, **Show** goes to the spot, and each says how sure it is: `certain` (read from the script text), `seen`
(happened in the simulation) or `maybe` (a limit of the simulation can cause it too). None is proof of anything in
game, and several are things a mission does on purpose (a sniper who stays where it spawns). A second player who stays
behind is not checked. **All missions** shows the list made by `check --all`. Squads without orders whose name says
sniper, turret, anchor, stealth or boss are kept apart under "probably on purpose". `check` ends with 0 when there is
nothing else to look at, 1 when there is, and 2 when it could not run or had nothing to check.

**How far each mission gets** lists every mission with the step where the simulated player stands still, or the minutes it
took to the end. **Run them all** makes the list in the background; `play --all` does the same. **My last runs** lists the
missions you played on This PC, whose scripts are recorded in each run's folder (nothing of who played), and plays one again
with the scripts of now: where it stood still, and whether these scripts get past it.

The same without the page, `--json` for other tools:

```sh
node tools/script-host/tools/sandbox-cli.mjs check --world <world>   # or --all
node tools/script-host/tools/sandbox-cli.mjs play --world <world>    # or --all
node tools/script-host/tools/sandbox-cli.mjs back <activity-host.log> [--at <seconds>]
```

`check` needs your own content export (`D1_BUNDLES_DIR`) for the simulated runs and a map of the world for places;
without them it reads the script text only. `back` reads a finished run's server log (your own, or one from a bug
report): when each step ran, which groups had members alive, which areas and triggers were reported, and the longest
quiet stretch with the waits in that step's script. The log does not say what a script was waiting for, or where the
player stood.

## Watch a running game

**With the launcher:** play a mission in a **This PC** session, open the Mission sandbox and switch **Live** on. It finds the
session by itself, and its buttons act in the game. Our servers can't be watched. The native version also says where your
Guardian stands: the map follows it, and a click on the map (or **Go there** on a row) puts your Guardian there. The emulator version
does not say it.

**From a checkout:** on the computer that runs the servers, start them with `D1_SCRIPTS_STATE=<folder>` (off by default) and the sandbox
with `--state <folder>`, then switch **Live** on:

```sh
node tools/script-host/tools/sandbox.mjs --state <folder> --control <run folder>/ah-control.txt
```

It draws the groups placed and alive, doors, armed triggers, the current step and what it waits on, and says how old
the picture is; after 5 s it says it is stale. With `--control` the buttons place, kill and clear groups, fire triggers
and change the step through the host's control file (the host needs `D1_SANDBOX=1` and `D1_AH_CONTROL_FILE`). Without
it you can only look. The state file does not say where a goal's marker is.

## Take it apart, change it, test it

**Take apart** makes a draft of the mission. Each of the game's phases starts as one step; click a step to see its
statements. **Split here**, **Join with next**, **Duplicate**, **Switch off**, **New step from template** and dragging
change the steps; drag a row from the list onto a step or the 3D view to use it; conditions can be "all of" or "any of".
**Undo**, **Redo**, warnings while you edit, then **Play draft**. A phase nobody changed stays the original script, word
for word.

A phase's name and its rows belong to the game, so no new phases can be made and a step cannot move to another phase.
Squads and objects stand where the game's own data puts them: no script can move them.

Headless, for a whole mission or for tests:

```sh
node tools/script-host/tools/sandbox.mjs --world <world> --auto --json
```

It prints one line per finding and a summary. `--from N` starts at step N, `--limit S` stops after S simulated seconds.

**Groups an encounter script places** show under the step that starts the encounter, line by line: take a group out,
move it to another line, or place one there. A step's own items move to another step of its phase with **move to step**.
**Check my change** runs the check on the world's own mission and on your draft and lists only what your change brought
(it takes as long as two checks). **Export patch** saves the change as a patch against the world's scripts, with a
summary in words, to send to whoever writes the mission's generator.

**The same from the command line**, on a draft of your own, with undo, and the change as a patch against the world's
scripts for whoever writes their generator (a generated script edited by hand is overwritten):

```sh
node tools/script-host/tools/sandbox-cli.mjs take --world <world> --draft <name>
node tools/script-host/tools/sandbox-cli.mjs steps --draft <name>                 # step and item ids
node tools/script-host/tools/sandbox-cli.mjs add --draft <name> --step s1 --place <group>    # or --create <object>
node tools/script-host/tools/sandbox-cli.mjs move --draft <name> --item i3 --step s2 --at 0
node tools/script-host/tools/sandbox-cli.mjs remove --draft <name> --item i3
node tools/script-host/tools/sandbox-cli.mjs undo --draft <name>
node tools/script-host/tools/sandbox-cli.mjs diff --draft <name> --out <file>
```

A move is a move in the script's order, within one phase: no script can set where a group or an object stands. A group
that an encounter script places cannot be taken out on its own, only the call that starts the encounter.

**Play in the game** plays the draft on This PC from the phase of the step picked. With that mission running there, the game takes the draft
over. With no game open, the launcher starts one in the mission. With the game open somewhere else, start the mission there. From then
on every change you make goes to the running game about a second later, which starts the phase it is in again. The page says
what the scripts answered; what does not compile, or breaks off while it runs, is shown with its file and line.
**Stop the draft in the game** gives the mission its own scripts back. A draft is played only after this button: the next
start of the mission has its own scripts again.

**Export as mod** writes `<user data>/ProjectTiger/mods/<name>/` (`mod.json` and the mission's scripts). Without the
launcher, a server started with `D1_SCRIPTS_MOD=<that folder>` plays it: the mod's world then runs the mod's scripts, every
other world its own. A missing or broken mod leaves the normal scripts and says why.

Our servers never load a draft or a mod: their start script empties `D1_SCRIPTS_MOD` whatever is set.

## New challenges

**New challenge** makes a draft from what one phase of the mission really has: **Waves in an arena**, **Boss rush**, **Defend a
place**, **Race between points** and **Hide and seek**. The enemies are the groups that phase's scripts place, where the game puts
them, each once; the points are its triggers. The mission's own steps are switched off, not gone, and every new step can be
changed like any other. An area with too little for a challenge is not offered. A race has no clock on the screen.

## Turn a change into a pull request

**Send to the project** has the patch and the text of the pull request to save, and opens the project's page on GitHub with
them filled in. Nothing is sent by the sandbox. By hand:

Play your draft, then find the changed scripts in `<user data>/ProjectTiger/sandbox/drafts/<name>/build/es/`.

- **Generated missions** are changed in their generator, never by hand (the next run overwrites a hand edit). Look for
  the world's name in `tools/script-host/tools/strike-gen/` (most strikes; `gen.mjs`, one `<world>.mjs` each, see the
  [sidecar README](../tools/script-host/README.md)), `tools/script-host/tools/story-gen/` (story missions and the
  `ambient_*` worlds) and `tools/script-host/tools/arena-gen/` (arenas). Change the spec there, rerun the generator and
  commit both.
- **Everything else** is written by hand: copy your changed `.esp` / `.es` files over `ps4/scripts/56578/<world>/es/`.
  Drop the `# Changed in the mission sandbox.` line and the `print("draft-step ...")` lines.

Then run `node --test` in `tools/script-host` and open a pull request as [CONTRIBUTING.md](../CONTRIBUTING.md) says.
Say that you tried it in the sandbox, and say separately if you saw it in game. Never add map files, exports, drafts
with game data or captures to the repository.

## Drafts from other people

**Share** saves a draft as one file, **Open a shared mission** opens one. It first says in words what the mission changes and shows
the script lines that are not the game's own; nothing of it runs before you choose **Play in the game** or **Open in the
editor**. A file that is not such a mission, or names a world or a phase there is not, is refused.

A draft is code. It runs in the script machine, which has no way to files, the network or other programs that we know of.
Scripts of a draft or a mod are stopped, with the reason in the page, when they take longer than five seconds at once or more than
768 MB. The memory is the whole script host's, looked at while the scripts run, so it is a brake and not a wall.

## What it does not simulate

AI and combat, player abilities, carried objects, how long the game takes to load or stream, other players in a public
area. Findings (`stuck`, `quiet`, `leftover`, `twin`, `far_marker`, `no_marker`) are things to look into.

The lists, buttons and steps follow ideas of the activity panel and mission graph of Sunrise
([stanuwu/Sunrise](https://github.com/stanuwu/Sunrise)); no code of it is used.
