# Mission sandbox

A page on your own computer that runs a mission's real scripts against a simulated player: watch it in 3D or on a flat
map, take it apart into steps, change it, play it again, export it as a mod. No game is running. What you see is what
the scripts do when a client answers as this simulation does, **not** proof of what happens in game.

## Start

You need the repository, [Node 22 or newer](https://nodejs.org/) and a built copy of Blam Network's MIT
[BullShcript](https://github.com/Blam-Network/tiger), the script runtime (not part of this repository). Once:

```sh
git clone https://github.com/Blam-Network/tiger.git
cd tiger
git checkout 82c57cb482767e0ba07030e988b7bfaa6b1a4bd9
npm install
npm run build -w @blamnetwork/bullshcript
```

Set `D1_TIGER_DIR` to that `tiger` folder (or clone it to `third-party/Blam-Network_tiger` beside the repository). Then,
from the repository, the same command on Windows, Linux and macOS:

```sh
node tools/script-host/tools/sandbox.mjs
```

and open the address it prints (`http://127.0.0.1:8791/`). The server listens on your computer only.

### With your own copy of the game

Without game data every mission opens and runs on stand-in rows, with no places and no 3D, and the lists show only some
of the rows the scripts name (no enemy groups). With it you get the world's
real rows, places and walk map. All of it stays on your computer, outside the repository.

```sh
node tools/script-host/tools/export-bundles.mjs <your packages folder> <an export folder outside the repository>
```

Set `D1_BUNDLES_DIR` to that export folder and start the sandbox again. A world's map and its level are then one button
on the page ("Make the map"), or

```sh
python tools/ps4_setup/d1-sandbox-map.py <world>
python tools/ps4_setup/d1-sandbox-geometry.py <world>
```

The first makes the walk map and the places, the second the level itself (`<world>.glb`): the game's own buildings,
terrain and rocks, one flat colour per material. A level takes some seconds and at most 60 MB. Where a world is larger,
it uses the game's lower detail, then leaves out small pieces, then what is farthest from the walk map. Sky, water,
decals, characters and placed objects are not in it. A colour is the average of the material's first
colour texture; where that texture holds masks rather than colours, the surface is drawn a neutral grey-brown.

| | Needs for the map | Needs for the level as well |
|---|---|---|
| Windows | Python, `D1_NAV_PACKAGES` (your packages), the unpacker `D1_TIGER_UNPACK`, `D1_OODLE_DIR` with `oo2core_3_win64.dll` | [Rust](https://rustup.rs/) |
| Linux | the same, with an unpacker built for Linux and `liblinoodle3.so` in `D1_OODLE_DIR` | Rust |
| macOS | the same, with an unpacker built for macOS | not possible yet: we know no Oodle library for macOS |

The variables are described at the top of `d1-navmesh.py`. Without a level the 3D view shows the walk map, and the page
says in one line why. Maps, levels and drafts are kept under `<user data>/ProjectTiger/sandbox` (`%LOCALAPPDATA%` on
Windows, `~/.local/share` on Linux, `~/Library/Application Support` on macOS); `D1_SANDBOX_DATA` moves that folder,
`D1_SANDBOX_MAPS` or `--maps` the maps. They are game data: never add them to the repository.

## Look at a mission

Pick a world and **Open**. **Play** with **Auto player** on walks the mission by itself. In the 3D view drag to orbit,
right-drag to look around, W A S D Q E to fly (Shift faster), F to centre on the selection; click walks there,
Shift-click puts the player there (both by the walk map, also while only the level is shown). **Show** switches between
the level, the walk map and both; **Area** shows one part of the world. **Camera** follows the player, walks like the player or looks from above; **Cut
above** takes off roofs. The strip at the bottom is the mission as steps (**Go** plays up to one). On the right: what
the scripts wait for, findings and the timeline. The lists on the left have a button for everything that can be done by
hand.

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

**Export as mod** writes `<user data>/ProjectTiger/mods/<name>/` (`mod.json` and the mission's scripts) for your own
This PC or local Test server. To play it there, start the server with `D1_SCRIPTS_MOD=<that folder>` in its
environment (mission scripts on, as for any scripted activity): the mod's world then runs the mod's scripts, every other
world its own. The script host says so in its log; a missing or broken mod leaves the normal scripts and says why.
Shared hosted sets never load a mod. Not yet tried in a running game.

## Turn a change into a pull request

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

A draft is code: opening one runs its script. It runs in the script machine, which has no way to files, the network or
other programs that we know of, but it can hang the sandbox or use up its memory. Look at it before you open it.

## What it does not simulate

AI and combat, player abilities, carried objects, how long the game takes to load or stream, other players in a public
area. Findings (`stuck`, `quiet`, `leftover`, `twin`, `far_marker`, `no_marker`) are things to look into.

The lists, buttons and steps follow ideas of the activity panel and mission graph of Sunrise
([stanuwu/Sunrise](https://github.com/stanuwu/Sunrise)); no code of it is used.
