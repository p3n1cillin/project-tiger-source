// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY, build } from "../strike-gen/build.mjs";
import { CUTSCENE_CLASS } from "./batch4_common.mjs";
import { INTERACT_CLASS } from "./common.mjs";

export const W = "act_venus_m01_engineering";
const ENT = "enc_entrance_m01";
const SENS = "bundle_22859cf8"; // slice set 160: pf_sensor01 and pf_sensor02 (an object and its filter each); no name found for it

// The waves of the entrance in the order one run of the live capture shows them activate, grouped by the objective they line up with.
// STAND-IN: the order the capture shows is data; that each wave waits for the one before to be dead is ours (the rows hold no wave trigger, gap or count: the squad groups list no children).
const MARCH_WAVES = [["sq_cloud01", "sq_march01"], ["sq_march02"], ["sq_march03"]];
const MID = ["sq_mid_snipers", "sq_mid_goblins", "sq_cloud05", "sq_anchor", "sq_center01", "sq_cloud02"];
const DEFENCE = [
  ["sq_def_center01", "sq_def_center02", "sq_right_ledge_sniper", "sq_cloud03", "sq_right_ledge_cloud"],
  ["sq_left_ledge_sniper", "sq_left_ledge_cloud"],
  ["sq_def_anchor01", "sq_def_anchor02", "sq_cloud04"],
];

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["shattered_coast", "phase_shattered_coast_intro"],
  pad: 32,
  extraClasses: [
    [`${W}_cutscene`, CUTSCENE_CLASS(W)],
    [`${W}_interact`, INTERACT_CLASS(W, "Used by the Vex block (the conflux) of the entrance and by the two sensor terminals of the shattered coast.", { disarm: true })],
  ],
  encountersComment: `The encounters are the mission's own bundles: the entrance, in the file named for its bundle (the FNV-1 of the file name is the bundle's group id; the name was recovered by hashing candidates against the export's group ids, see the README), and the sensors' bundle, which has no name found and is a file named for its group id. Which phase and objective a squad belongs to is ours; that one run of the live capture serves it, and in which order, is capture (see the README).`,
  rootComment: `A Stranger's Call (world ${W}; activity 184 and the activities that name the same world). The root starts nothing of its own: it declares the six phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the places of the intro phase (phase_shattered_coast_intro, the cinematic of the start slice) and the outro phase (phase_engineering_outro) are inferred; the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue and music sequences and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: shattered_coast is slice sets 160 and 161 (one hash for both) and entrance 64 and 65 (one hash for both); slice set 24 is written by its region hash). One run of the live capture (Xbox 360, build 51539; label capture) shows the party start in slice 161 (the intro cinematic) and move 161, 24, 160, 64, 65 (the outro). A phase's region here is the slice its first objective is served in in that run. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "phase_shattered_coast_intro",
      region: "shattered_coast",
      short: "the intro cinematic (inferred first)",
      comment: `the start (inferred: one run of the live capture starts in slice 161, the intro cinematic, and the phase row holds only the cinematic, pf_112_vnr). Once the party is ready the activity goes live and the cinematic plays; the phase ends when it is done (a player watching or skipping it). What the cinematic shows is not written.`,
      objectives: [],
      instances: [[`${W}_cutscene`, "pf_112_vnr"]],
      body: `${READY}
pf_112_vnr.play()
sleep_until(pf_112_vnr.done())`,
    },
    {
      name: "phase_shattered_coast_sensors",
      region: "0x8E80D8BE",
      short: "the two sensors",
      comment: `the shattered coast. Two objectives in the order one run of the live capture shows them: the first sensor (active in slice 24) and the second (active in slice 160). Neither has a trigger of its own. Each sensor's object, filter and interactable (pf_sensor01 and pf_sensor02 of the bundle ${SENS}, the same object and filter pair as the conflux) are armed as its objective is announced, and the objective waits for a player to use the terminal (the interact prompt is shown); the use clears the flag again, then the Ghost's scan runs for 54 s (first) or 40 s (second), the 56578 reference script's timing, and the objective is done. STAND-IN: that the scan length follows the use, and whether the player must stay for the scan, are not observed (the reference's waits are the only source, one reference); each scan wait starts once the objective's incoming line has finished (up to 15 s, so a little later than the reference, whose wait is not held by that line); each completion plays the objective's completion line and the phase waits for it, as the reference waits for its Ghost line. An optional reminder line before the second sensor and a closing line are not rows of this bundle and are not written.`,
      objectives: ["pf_sensor01", "pf_sensor02"],
      encs: [SENS],
      body: `pf_sensor01.announce()
${SENS}.arm_sensor01()
sleep_until(${SENS}.sensor01_used())
${SENS}.sensor01_disarm()
sleep(54)  # the Ghost's scan: the 56578 reference script's wait for the first scan (stand-in: that it follows the use is not observed)
pf_sensor01.finish()
pf_sensor02.announce()
${SENS}.arm_sensor02()
sleep_until(${SENS}.sensor02_used())
${SENS}.sensor02_disarm()
sleep(40)  # the Ghost's scan: the 56578 reference script's wait for the second scan (stand-in: that it follows the use is not observed)
pf_sensor02.finish()`,
    },
    {
      name: "phase_entrance_goto",
      region: "shattered_coast",
      short: "enter the academy",
      comment: `the way into the academy. One objective (it has no trigger of its own): active in slice 160 and done after the party enters 64. The phase's own trigger (pt_entrance, volume tv_entrance) is what the script waits on (ours, read from the names: that the trigger completes the objective is not observed).`,
      objectives: ["pf_enter_academy"],
      trigs: ["pt_entrance"],
      body: `pf_enter_academy.announce()
sleep_until(pt_entrance.is_triggered())
pf_enter_academy.finish()`,
    },
    {
      name: "phase_entrance_vex_conflux",
      region: "entrance",
      short: "the Vex block (scan the conflux)",
      comment: `the academy entrance, slice 64. The Vex block objective, the scan of the conflux (the bundle also has pf_kill_vex, see the resist phase). The block's object, filter and interactable (pf_vex_block of ${ENT}; one run of the live capture shows its object change with the objective) are armed as the objective starts, and the objective is done when a player uses the conflux, as the 56578 reference completes it on the block's interactable; the activity-flag filter form is ours (the form the activity host can encode). Only the target dummies are placed during the scan (ours: not Vex squads, and they need not die). No Vex squad is placed while the scan is active: a tester reported the Vex arriving during the scan, and that they belong to resist the Vex (the next phase). The phase's kill volume and action point are not written.`,
      objectives: ["pf_vex_block", "pf_kill_vex"],
      encs: [ENT],
      body: `pf_vex_block.announce()
${ENT}.arm_block()
${ENT}.begin_dummies()
sleep_until(${ENT}.block_used())
${ENT}.block_disarm()
pf_vex_block.finish()`,
    },
    {
      name: "phase_entrance_resist_vex",
      region: "entrance",
      short: "resist the Vex",
      comment: `the defence of the entrance, and every Vex squad of the entrance. One objective is announced (it has no trigger of its own): when the scan of the conflux is done, resist the Vex begins and the Vex arrive with it, in the order one run of the live capture shows them activate: the first cloud and the marching squads, the middle snipers and goblins, the fifth cloud, the anchor, the centre squad and the second cloud, then the defensive waves (the centre and the right ledge, the left ledge and the anchors). It is done once the last defensive group is dead (ours). STAND-IN: the original trigger of the Vex waves is not in our data; one run of the live capture shows kill the Vex and resist the Vex overlapping and ending together, so the one objective resist the Vex carries the whole fight here and pf_kill_vex (declared, with no trigger of its own) is not announced. The timing inside the phase (each wave is placed once the one before is dead: the three marching waves, then the middle waves, then the three defensive groups, in the capture's order) is ours, a stand-in: the rows hold no wave trigger, gap or count. The phase's volume and action point are not written.`,
      objectives: ["pf_resist_vex"],
      encs: [ENT],
      body: `pf_resist_vex.announce()
${ENT}.begin_march()
sleep_until(${ENT}.march_cleared())
${ENT}.begin_mid()
sleep_until(${ENT}.mid_cleared())
${ENT}.begin_defence()
sleep_until(${ENT}.defence_cleared())
pf_resist_vex.finish()`,
    },
    {
      name: "phase_engineering_outro",
      region: "entrance",
      short: "the outro cinematic (inferred last)",
      outro: true,
      comment: `the end of the mission (inferred: the phase row holds only the cinematic, pf_113_str, and one run of the live capture shows the party in slice 65 before the activity completes). The cinematic plays and the phase waits for it, then a short time, and completes the activity. The lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified; the restored scripts were not read for this folder).`,
      objectives: [],
      instances: [[`${W}_cutscene`, "pf_113_str"]],
      body: `pf_113_str.play()
sleep_until(pf_113_str.done())
sleep(3)  # open value: ours
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: SENS,
      id: 0x22859cf8,
      header: `The shattered coast sensors: the bundle 0x22859cf8 (slice set 160; no name found for it). Written: the two sensor terminals (pf_sensor01 and pf_sensor02: an object and its filter each, the same pair as the conflux's pf_vex_block), armed as each sensor objective is announced and used by a player (ours: the activity-flag filter form the activity host can encode, bound as the conflux's is). Not written: the sensor cage objects, the patrol beacons, the simple_* and dropship_* rows and the rest: one run of the live capture does not show them change.`,
      extraDecls: [`${W}_interact pf_sensor01`, `${W}_interact pf_sensor02`],
      body() {
        return `def arm_sensor01():
    pf_sensor01.arm()

def sensor01_used():
    return pf_sensor01.used()

def sensor01_disarm():
    pf_sensor01.disarm()

def arm_sensor02():
    pf_sensor02.arm()

def sensor02_used():
    return pf_sensor02.used()

def sensor02_disarm():
    pf_sensor02.disarm()`;
      },
    },
    {
      bundle: ENT,
      header: `The entrance: the bundle ${ENT} (slice set 64). Written: the Vex block prefab (pf_vex_block: an object and its filter), the target dummies and the squads one run of the live capture shows activate, in that order (the first cloud and the three marching squads, the middle snipers and goblins and the fifth cloud, the anchor, centre and second cloud, the defensive centre squads, the right and left ledge snipers and clouds, the defensive anchors and the fourth cloud), and the three monitors of the defensive front. The Vex block network object (o_vex_block_network_a) is created when the block is armed (ours: read from the name, so the conflux's model shows with its prompt). Not written: the door hack prefab, the minotaur, the tier 2 anchors, the squad members, the marchers' control point paths, the spawn volumes and the action point, the squad groups (the rows list no children), the candy objects and the loot: one run of the live capture does not show them change and what places them is not in the rows.`,
      extraDecls: [`${W}_interact pf_vex_block`],
      body(e) {
        e.bools.push("march_done = false", "mid_done = false", "defence_done = false");
        e.mon("pm_spawn02", "pm_top_left", "pm_top_right");
        e.obj("o_vex_block_network_a");
        const defence = DEFENCE.map((g) => `    ${e.P(...g)}\n    sleep_until(${e.D(...g)})`).join("\n");
        return `# The block's model (the bundle's first row, o_vex_block_network_a: ours, read from the names) is created with the block, before the interaction is armed; a tester saw the interact prompt (pf_vex_block's own object) with no model, and nothing else creates it.
def arm_block():
    o_vex_block_network_a.create()
    pf_vex_block.arm()

def block_used():
    return pf_vex_block.used()

def block_disarm():
    pf_vex_block.disarm()

def begin_dummies():
    sc_dummies.wake()

# The target dummies are placed with the scan and not waited on (ours); they are not Vex squads.
script sc_dummies():
    ${e.P("sq_dummies")}

def begin_march():
    sc_march.wake()

# The first cloud and the marchers are placed when resist the Vex begins (the scan is done by then).
script sc_march():
    ${MARCH_WAVES.map((g) => e.F(...g)).join("\n    ")}
    march_done = true

def march_cleared():
    return march_done

def begin_mid():
    sc_mid.wake()

script sc_mid():
    ${e.F(...MID)}
    mid_done = true

def mid_cleared():
    return mid_done

def begin_defence():
    sc_defence.wake()

script sc_defence():
${defence}
    defence_done = true

def defence_cleared():
    return defence_done`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("venus_m01.mjs")) console.log(JSON.stringify(build(spec)));
