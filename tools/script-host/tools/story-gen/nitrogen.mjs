// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { CAPTURE_IDENTITY } from "./batch11_common.mjs";
import { registerIdle } from "../strike-gen/carry.mjs";
import { buildBatch11 } from "./batch14_common.mjs";

export const W = "quest_nitrogen";
// The mission's one encounter bundle is served in slice set 104 only (region lowergarden). No name was found for it: it is a file named for its
// group id (ours). The live capture starts the activity in slice set 200 (region uppergarden).
const GARDEN = "bundle_1e92ac86";
const OBJECTIVE = "nitrogen_main_lower_garden_objective";
registerIdle(W); // the world's wait class keeps its idle rule, which this fight does not use
// The bundle's AI objective has five tasks of a spot each, goblin_task01 to 05, and a sixth over 17 area sets, whose name was not found: taken to be
// the praetorians' and the boss's (ours). Without a task a squad stands where it came in.
const ARENA_TASK = "0x8AE2D549";
// the 25 goblin squads are five to a spot (the row sqg_goblin_01 to 05, and the nearest areas): one of every spot in turn
const GOBLINS = [0, 1, 2, 3, 4].flatMap((n) => [0, 1, 2, 3, 4].map((spot) => `sq_goblin${5 * spot + n}`));

export const spec = {
  world: W,
  generic: true, // it sets two tasks itself, and keeps the builder's door and objective
  phaseBundle: W,
  start: ["uppergarden", "nitrogen_lower_garden_goto_phase"],
  pad: 34,
  extraClasses: [],
  encountersComment: `The encounter is the mission's own bundle (0x1e92ac86, served in slice set 104 only); no name was found for it, so it is a file named for its group id. Which squad belongs to which wave is ours (inferred from the row names; see the README). The mission's music and the bundles the world's other slice sets serve (the public events) are not written.`,
  rootComment: `Blood in the Garden (world ${W}; activity 253). The root starts nothing of its own: it declares the two phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export. ${CAPTURE_IDENTITY("the phase rows are nitrogen_lower_garden_goto_phase and nitrogen_lower_garden_main_phase; the export lists them main first, so their order is read from the names (go to the lower garden, then the fight there) and is ours")}. It is not Bungie's script (see the README beside the scripts). There is no end phase row: the last phase completes the activity. The music and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the name equals the region hash: uppergarden is slice set 200 and lowergarden 104). Slice set 200 is the start slice of the live capture (activity 253 starts there in the world table): the goto phase is played there, the main phase in lowergarden, which serves the encounter bundle. The world has 29 slice sets: the others are served by none of the phases and are not written.`,
  sliceNote: "# slices: the start slice is the live capture's; the phases' regions are inferred from the row names",
  phases: [
    {
      name: "nitrogen_lower_garden_goto_phase",
      region: "uppergarden",
      short: "go to the lower garden (the start)",
      comment: `the start (the capture's start slice is uppergarden; inferred from the name: goto), so once the party is ready the activity goes live here. One objective, nitrogen_goto_lower_garden_objective (an incoming and a completion line, a trigger with its volume and a nav point): done when its trigger has fired (inferred from the names; trigger firing is never on the wire, so in game this wait would stall if the trigger never fires). There is no squad or other evidence in this phase to wait on besides the trigger.`,
      objectives: ["nitrogen_goto_lower_garden_objective"],
      body: `${READY}
nitrogen_goto_lower_garden_objective.announce()
sleep_until(nitrogen_goto_lower_garden_objective.reached())
nitrogen_goto_lower_garden_objective.finish()`,
    },
    {
      name: "nitrogen_lower_garden_main_phase",
      region: "lowergarden",
      short: "the lower garden fight and the boss, the end (inferred last)",
      outro: true,
      comment: `the fight in the lower garden and the end of the mission (inferred last: nothing follows it by name; the export has no end phase row). One objective, ${OBJECTIVE}, whose text is to anger the Groundskeeper: its bar shows how angry he is, 0 to 100 (that the original's bar is this one is ours; the percentage itself is a player guide's). The garden bundle (${GARDEN}, slice set 104) runs the fight. The objective is done when the Groundskeeper is dead. The activity is completed after it: the phase waits a short time and completes the activity, and the lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified).`,
      objectives: [OBJECTIVE],
      count: { [OBJECTIVE]: 100 },
      encs: [GARDEN],
      defs: `script sc_meter():
    shown = 0
    while true:
        sleep_until(${GARDEN}.anger_now() != shown)
        shown = ${GARDEN}.anger_now()
        ${OBJECTIVE}.count(shown)`,
      body: `${OBJECTIVE}.announce()
${GARDEN}.begin_garden()
sc_meter.wake()
sleep_until(${GARDEN}.garden_cleared())
sc_meter.kill()
${OBJECTIVE}.finish()
sleep(3)  # open value: ours
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: GARDEN,
      id: 0x1e92ac86,
      header: `The lower garden: the bundle 0x1e92ac86 (slice set 104; no name found for it). How it goes is from a player guide (destinygamewiki.com, "Classified (Quest)", step 11): killing Vex angers the Groundskeeper, about 2% for a goblin and 7 to 10% for a Minotaur, of which many come later; who is too slow loses some of it; at 100% he appears, Minotaurs go on coming, and his death is the end. Dying costs nothing. Ours: that the praetorians are those Minotaurs, 8% for one, how many stand at once, from when there are more, how fast it drains, and that he stays once he is there (in the guide he leaves below 100%: then the mission could go back and forth without an end). Nobody has to kill any one squad: a fallen one makes room for the next of the 25. After 180 s in which nothing fell he comes anyway (ours), so that Vex nobody can reach hold nothing. Not written: the 25 sq_vip squads (one Minotaur each; no recording shows them arriving with the goblins and praetorians, and nothing says what they are for), the five reinforce spawners (no members: only the places the praetorians come in at), the squads' member rows, the monitor pm_lowergarden, the teleport point, the lowergarden location and the squad groups (the rows list no children), the firing areas and influencer sets.`,
      extraDecls: ["int anger = 0  # percent", "int quiet = 0  # seconds since the last Vex fell"],
      body(e) {
        e.sq("sq_praetorians", ...GOBLINS, "sq_final_boss");
        e.bools.push("boss_here = false", "garden_done = false");
        return `def begin_garden():
    sc_garden.wake()

def anger_now():
    return anger

def garden_cleared():
    return garden_done

# One look a second at the squads that are out: what fell counts, and what still stands is returned. One the game has not shown after 60 s is
# taken back (ours). out: seconds since each was placed, 0: its place is free.
def look(squads, out, worth):
    standing = 0
    i = 0
    for sq in squads:
        if out[i] > 0:
            if sq.held_down(1):
                out[i] = 0
                quiet = 0
                anger = anger + worth
                if anger > 100:
                    anger = 100
            elif out[i] > 60 and not sq.was_reported_alive():
                out[i] = 0
                sq.remove()
            else:
                out[i] = out[i] + 1
                standing = standing + 1
        i = i + 1
    return standing

# The goblins' tasks are not set here: the host gives each the nearest. The sixth task of the objective, the one over the whole garden, is
# taken to be the praetorians' and the boss's (ours): without one they stand where they came in.
def send(squads, out, turn, roams):
    i = 0
    for sq in squads:
        if i == turn and out[i] == 0:
            if sq.was_reported_alive():
                sq.remove()  # it comes again: place() alone brings nobody a second time
            arm_squad(sq)
            if roams:
                sq.set_task("${ARENA_TASK}")
            sq.place()
            out[i] = 1
        i = i + 1

# Every number here is ours but the 2, which is the guide's (see above).
script sc_vex():
    goblin_squads = [${GOBLINS.join(", ")}]
    goblin_out = []
    praetorian_out = []
    for i in range(0, 25):
        goblin_out[i] = 0
        praetorian_out[i] = 0
    turn = 0
    while true:
        sleep(1)
        quiet = quiet + 1
        goblins = look(goblin_squads, goblin_out, 2)
        praetorians = look(sq_praetorians, praetorian_out, 8)
        if not boss_here and quiet >= 180:
            print("${W}: no Vex fell for 180 s, the Groundskeeper comes")
            anger = 100
        elif not boss_here and quiet >= 10 and quiet % 5 == 0 and anger > 0 and anger < 100:
            anger = anger - 1
        most_goblins = 10
        most_praetorians = 2
        if anger >= 40:
            most_praetorians = 5
        if boss_here:
            most_goblins = 5
        if goblins < most_goblins:
            send(goblin_squads, goblin_out, turn, false)
        if praetorians < most_praetorians:
            send(sq_praetorians, praetorian_out, turn, true)
        turn = (turn + 1) % 25

script sc_garden():
    sc_vex.wake()
    sleep_until(anger >= 100)
    boss_here = true
    arm_squad(sq_final_boss)
    sq_final_boss.set_task("${ARENA_TASK}")
    sq_final_boss.place()
    sleep_until(squads_dead([sq_final_boss], []))
    sc_vex.kill()
    garden_done = true`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("nitrogen.mjs")) console.log(JSON.stringify(buildBatch11(spec)));
