// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { CAPTURE_IDENTITY } from "./batch11_common.mjs";
import { buildBatch11, sections } from "./batch14_common.mjs";
import { INTERACT_CLASS } from "./common.mjs";

export const W = "quest_radium";
// The mission's two encounter bundles: the ball's (slice set 8, region ball) and Rasputin's (slice set 136, region rasputin). No name was found
// for either: each is a file named for its group id (ours). The live capture starts the activity in slice set 88 (region 0xe9d33edc, no name found).
const BALL = "bundle_8cde803a";
const RASPUTIN = "bundle_c2348fd9";
const START = "0xe9d33edc";
// slice set 144, the hall behind the bunker's door (no name found): the capture has an arrival in 88, 144 and 136
const HALL = "0xb909c7b2";
// The phase bundle: no name was found for it either (the root names it by its group id).
const PHASES = 0x869be095;

const wave = (letter) => new RegExp(`^sq_minions_${letter}\\d+$`);

// the door bundle of slice set 144
const DOOR = "bundle_bc9a36c7";

export const spec = {
  generic: true, // the door order below must not count as hand-tuned squads or doors (build.mjs)
  world: W,
  phaseBundle: PHASES,
  rootBundle: PHASES,
  start: [START, "phase_radium_main"],
  pad: 24,
  extraClasses: [[`${W}_interact`, INTERACT_CLASS(W, "Used by the console of Rasputin's controls.", { disarm: true })]],
  encountersComment: `The encounters are the mission's own bundles (the ball's is served in slice set 8 and Rasputin's in 136; no other slice set of the world serves either); no name was found for either, so each is a file named for its group id. Which phase a squad belongs to and the order of the waves is ours (inferred from the row names; see the README). The mission's second bundle (0x1a6154a3: three music and light sequences, Rasputin's hall trigger and four volumes), the placement of the door bundle of slice set 144 (0xbc9a36c7; its door is written), the action point of slice set 80 (0xe30bffb4) and the bundles the world's other slice sets serve (the public events) are not written.`,
  rootComment: `The First Firewall (world ${W}; activity 263). The root starts nothing of its own: it declares the three phase rows of its bundle (the group 0x869be095, no name found for it) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export. ${CAPTURE_IDENTITY("the phase rows are phase_radium_intro, phase_radium_main and phase_radium_boss; the export lists them main, boss, intro, so their order is inferred: the places of the objectives (go to the bunker's entrance, go to the console inside, kill) fit the slices the capture arrives in (88 outside, 144 the hall, 136 Rasputin's room), and Siege of the Warmind has the same three places in this order in its own capture")}. It is not Bungie's script (see the README beside the scripts). There is no end phase row: the last phase completes the activity. The music and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the name equals the region hash: rasputin is slice set 136). The first phase is played in slice set 88, the start slice of the live capture (activity 263 starts there in the world table; its region hash 0xe9d33edc has no name we found, so it is written as the hash), the second in 144 (its region hash 0xb909c7b2 has no name we found either). The world has 22 slice sets: the others are served by none of the phases and are not written.`,
  sliceNote: "# slices: the start slice is the live capture's; the phases' regions are inferred from the row names",
  phases: [
    {
      name: "phase_radium_main",
      region: START,
      short: "go to Rasputin's bunker (the start)",
      comment: `the way to Rasputin's bunker. The start, as its objective's place is: the volume and nav point of sp_objective_goto stand at the bunker's entrance (content), where Siege of the Warmind's first objective has them, and the live capture starts in slice 88, outside it. Once the party is ready the activity goes live here. One objective, sp_objective_goto (an incoming and a completion line, a trigger with its volume and a nav point). The ball bundle (${BALL}, slice set 8, where no arrival of the capture is) places the gantry and staging squads and then the ball's anchor and support squads, each group after the one before is dead (ours). The objective is done when its trigger has fired, the squads are dead or somebody is in the hall behind the entrance (slice set 144, the only one that loads ${DOOR}), whichever is first (ours: so the wait cannot stall on a trigger that never fires).`,
      objectives: ["sp_objective_goto"],
      encs: [BALL],
      handles: [DOOR, RASPUTIN],
      body: `${READY}
${DOOR}.open_door()
${RASPUTIN}.open_doors()
sp_objective_goto.announce()
${BALL}.begin_ball()
sleep_until(sp_objective_goto.reached() or ${BALL}.ball_cleared() or ${DOOR}.hall_reached())
sp_objective_goto.finish()`,
    },
    {
      name: "phase_radium_intro",
      region: HALL,
      short: "go to the terminal, Rasputin's console",
      comment: `the way to Rasputin's console. One objective, sp_objective_goto_terminal (an incoming and a completion line, a trigger with its volume and a nav point). From the content: its nav point stands at the console (sp_placement_console of ${RASPUTIN}) and its volume is the space around it. The console is there from the start of the phase, and its use ends the objective and brings the fight. Recorded: its object goes from 0 to 1. Inferred: that it is used before the fight, as in Siege of the Warmind, whose console and objective have the same places. Ours, so that nothing stops the mission: if the volume is never reported, its wait ends with the console's use or 300 s after the objective comes up (longer than the walk down the hall); the fight then comes without the console 180 s later. The phase's volume tv_hive and nav point np_core are not written.`,
      objectives: ["sp_objective_goto_terminal"],
      handles: [DOOR, RASPUTIN],
      body: `${DOOR}.open_door()
sp_objective_goto_terminal.announce()
${RASPUTIN}.arm_console()
sleep_until_timeout(sp_objective_goto_terminal.reached() or ${RASPUTIN}.console_used(), 300)  # ours: an unreported volume never stops the mission
sleep_until_timeout(${RASPUTIN}.console_used(), 180)  # ours: the mission goes on if nobody uses it
${RASPUTIN}.console_disarm()
sp_objective_goto_terminal.finish()`,
    },
    {
      name: "phase_radium_boss",
      region: "rasputin",
      short: "kill the minions, the end (inferred last)",
      outro: true,
      comment: `Rasputin and the end of the mission (inferred last: nothing follows it by name; the export has no end phase row). One objective, sp_objective_kill (an incoming and a completion line, no trigger of its own). The Rasputin bundle (${RASPUTIN}, slice set 136) places the minion squads in five waves (a, b, c, d and e, in the order of their letters, ours), each after the one before is dead. The objective is done when the last wave is dead. The phase's volume tv_core, and the Rasputin location are not written. The room's light goes to 0.5 as the phase starts and to 1 once the last wave is dead: the positions are recorded; the moment of the first is ours, and the second is where Siege of the Warmind's recording has the same light at 1. The activity is completed after it: the phase waits a short time and completes the activity, and the lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified).`,
      objectives: ["sp_objective_kill"],
      encs: [RASPUTIN],
      body: `sp_objective_kill.announce()
${RASPUTIN}.begin_minions()
sleep_until(${RASPUTIN}.minions_cleared())
sp_objective_kill.finish()
${RASPUTIN}.lights_on()
sleep(3)  # open value: ours
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: DOOR,
      id: 0xbc9a36c7,
      header: `The door bundle of slice set 144 (0xbc9a36c7; no name found for it). Written: o_door. One run of the live capture creates it at position 1 (capture). Not written: its placement (sp_placement_door).`,
      body(e) {
        e.decl("object", "o_door");
        return `def open_door():
    o_door.create()
    o_door.set_device_position(1)

# the host makes a bundle active only for a slice set the client is in: somebody is in the hall
def hall_reached():
    return o_door.area_entered()`;
      },
    },
    {
      bundle: BALL,
      id: 0x8cde803a,
      header: `The ball: the bundle 0x8cde803a (slice set 8; no name found for it). Written: the six squads (two gantry, one staging, one anchor and two support squads). The two groups and their order are ours (inferred from the names). Not written: the ambient AI objective, the ball monitor (pm_ball) and location, the utility prefab, the firing areas and influencer sets.`,
      body(e) {
        return sections(e, { ball: [{ pw: ["sq_gantry_support1", "sq_gantry_support2", "sq_staging_support1"] }, { pw: ["sq_ball_anchor1", "sq_ball_support1", "sq_ball_support2"] }] });
      },
    },
    {
      bundle: RASPUTIN,
      id: 0xc2348fd9,
      extraDecls: [`${W}_interact sp_placement_console`],
      header: `Rasputin: the bundle 0xc2348fd9 (slice set 136; no name found for it). Written: the console of Rasputin's controls (sp_placement_console), the room's light (o_core_lights), the 36 minion squads (waves a to e) and the doors o_door_minions01, o_door_minions02 and o_door_core (opened from the first phase on: one run of the live capture creates them at position 1 in the run's early part, and o_door in the door bundle too (capture); which of our phases that falls in is inferred. The same run later shuts o_door_core again when nobody is in its monitor's volume; not written, so that nobody is shut out). The waves and their order are ours (inferred from the names). Not written: the squad members, the 14 spawner squads (spawner00 to spawner14), the 15 spawn objects, Rasputin's controls, the wizard and boss spawn objects, the ogre objects, the Hive announce sequence, the control entrance and core door monitors, triggers and volumes, the 14 nav points, the kill volumes, the AI objective and the squad groups.`,
      body(e) {
        e.obj("o_core_lights");
        return `# the console the party uses before the fight
def arm_console():
    sp_placement_console.arm()

def console_used():
    return sp_placement_console.used()

def console_disarm():
    sp_placement_console.disarm()

# 0.5 during the fight (open_recorded_3), 1 after it: both recorded
def lights_on():
    o_core_lights.set_device_position(1)

${sections(e, { minions: ["a", "b", "c", "d", "e"].map((l) => ({ pw: [wave(l)] })) })}`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("radium.mjs")) console.log(JSON.stringify(buildBatch11(spec)));
