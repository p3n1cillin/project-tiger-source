# Roadmap: from here to the whole game

Updated 31 December 2026. The website's roadmap page and Discord's #roadmap are copies of this file. The figures and the
date are filled in from the [status register](coverage.tsv) by `tools/progress/d1-progress.py`, every day; the words are
written by hand. **Change them in the same pull request as any change that moves a milestone.**
[`docs/STATUS.md`](../../docs/STATUS.md) lists every activity, [`docs/COVERAGE.md`](../../docs/COVERAGE.md) every system
with its evidence, and [`TODO.md`](TODO.md) is the work queue.

The goal is all of Destiny 1 as it stood in Year 3 (Rise of Iron), playable on PS4 build 56578 with local or hosted
servers:
- every story mission, strike, raid and patrol;
- Crucible;
- fireteams;
- every class, subclass, ability and weapon;
- the Tower and its vendors;
- progression;
- persistence.

It must behave as the original did for a human player, with values from the game's own data or from
live-server captures. **The complete game is not playable yet.**

"Works in game" means a tester has finished it, or it was seen in a lab run on build 56578. It does not mean that
everything in it is as it was in the original.

## Where we are

| Milestone | State | What is left |
|---|---|---|
| **1. Boot to orbit and the Tower** | **Done, in game.** | Deleting a Guardian: the game hides the button. Other players in the Tower and the Reef need more testing. |
| **2. Running on PC: speed, resolution, loading** | **Mostly done, in game: the shadPS4 fork is the usual way, and a native version without the emulator is experimental on Windows, Linux and Apple Silicon Macs.** | The native version is slow on weak graphics cards. Open areas run slower than indoor ones, and the Sparrow jitters with an uncapped frame rate. |
| **3. A Guardian Rises, start to finish** | **Partial, in game.** New Guardians have played it through to the Tower. | It can crash partway on some PCs, and small details of the opening differ from the original. |
| **4. Story missions and quests** | **<!-- count:story -->42 of 50<!-- /count --> story missions and <!-- count:quest -->20 of 26<!-- /count --> quests work in game.** | Paradox, Outbound Signal and others still have places where a player can get stuck. Fights that must start again after a team wipe need more play. |
| **5. Strikes, raids, patrol, Prison of Elders** | **<!-- count:strike -->10 of 22<!-- /count --> strikes, <!-- count:raid -->2 of 4<!-- /count --> raids and <!-- count:arena -->2 of 9<!-- /count --> arena activities work in game.** Vault of Glass and Crota's End have been finished by testers. | King's Fall and Wrath of the Machine from start to finish. The higher Prison of Elders levels, Court of Oryx and Archon's Forge. Raid checkpoints and Hard modes. |
| **6. AI players** (experimental, off by default) | **Partial: AI teammates and opponents can join on the native version.** | Raids, Prison of Elders and patrol are hardly tried with them. |
| **7. Classes, subclasses, abilities, weapons** | **Partial, in game.** | The Armor stat in Crucible, artifact perks, and a check of each Exotic against the original. |
| **8. Progression and persistence** | **Partial, in game: Guardians are saved, and levels, Light, reputation, bounties, quests and loot count.** | Goals the server cannot see yet, the last Exotic quest steps, and amounts that no recording shows. |
| **9. Multiplayer: fireteams and Crucible** | **In progress, beta in game: people play missions, strikes, raids and Crucible together on Our servers.** | Iron Banner and Trials of Osiris on Our servers, matchmaking with more people, and problems that only show with several players. |
| **10. Release** | **Started: tester builds for Windows, Linux and Mac** (the [newest release](https://github.com/p3n1cillin/project-tiger-source/releases/latest) is always the current one). | The [known issues](https://github.com/p3n1cillin/project-tiger-source/issues?q=is%3Aissue+is%3Aopen+label%3Atester-visible), and first setup without help on any PC. |

## Next, in order

1. **Missions a tester can always finish.** Every place where a mission stops, after a wipe too, starting with the ones testers report.
2. **Prison of Elders.** The fights above level 28 with their own bosses, and their place in the Director once level 28 is done.
3. **Loot as it was.** Strike chests that take a Skeleton Key, artifact perks, and the rest of the quest rewards.
4. **King's Fall and Wrath of the Machine.** Every encounter playable by a fireteam, then checkpoints and Hard modes.
5. **Crucible.** Iron Banner and Trials of Osiris on Our servers, and the Armor stat.
6. **The native version.** Weak graphics cards, stability, and the crashes testers send in.
7. **Enemy strength.** Several testers find enemies too strong; the cause is not found yet.

## Known problems

They are GitHub issues, not a list in this file. [what testers can run into](https://github.com/p3n1cillin/project-tiger-source/issues?q=is%3Aissue+is%3Aopen+label%3Atester-visible)
is also shown in Discord's #known-issues, and [all open issues](https://github.com/p3n1cillin/project-tiger-source/issues) has the rest. An issue closes when a tester
or a lab run has seen the fix in the game.

## How to keep this file honest

- A milestone moves only on evidence: a run id, build 56578 and the emulator commit for in-game claims,
  or the tests for offline ones.
- Live-capture values are build 51539 test targets, not 56578 constants. Say which.
- If a claim here and a note disagree, the later note wins. Fix this file in the same PR.
- Never type a figure that the register has: put a `count` mark there, as in the table above, and run
  `python3 tools/progress/d1-progress.py`.
