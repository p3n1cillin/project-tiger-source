// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { HDR, comment } from "../strike-gen/lib.mjs";
import { buildBatch9, prefabClass } from "./batch9_common.mjs";
import { OV } from "../strike-gen/carry.mjs";
import { flow, taskHash } from "./ref_flow.mjs";

export const W = "quest_safari";
// No name was found for the mission's encounter bundle: it is a file named for its group id (ours).
const BRIDGE = "bundle_f300fb1f"; // slice 128 (raid_bridge)

// The two ambush prefabs get an objective row of their own and an arm(i, task) that sends squad i to a task once it is placed.
const withArm = ([name, text]) => [name, `${text.replace("bool last_fight = false", "objective _objective\nbool last_fight = false").trimEnd()}\n\ndef arm(i, task):\n    _squad[i].set_objective(_objective)\n    _squad[i].set_task(task)\n`];
const P2 = withArm(prefabClass(W, 2, false));
const P6 = withArm(prefabClass(W, 6, false));

// One of the bridge's six Oracles: appear() of the Vault of Glass's class (venus_raid_1_oracle.esu) without the raid's time and mark,
// whose rows a story mission does not have it send (the recording never shows a _hop_on change).
const ORACLE = [`${W}_oracle`, `${HDR.trim()}
#
# es\\${W}\\${W}_oracle.esu
#
${comment("One Vex Oracle of the bridge: it stands, sings its note from where it stands and stays until it is destroyed. It has no time and leaves no mark (the raid's class, venus_raid_1_oracle.esu, has both). Our name for the class.")}

object _destruct
sequence _sound
bool gone = false         # it was destroyed

def appear():
    sc_song.restart()

script sc_song():
    _destruct.create()
    sleep(0.5)
    _sound.start(_destruct)
    sleep(2)
    _sound.stop()
    sleep_until_timeout(not _destruct.is_alive(), ${OV.idle})  # open value: ours; only so that a client that never reports it destroyed does not hold the mission
    _destruct.delete_object()
    gone = true
`];
// the order one recording of the original shows them in
const NOTES = ["fa", "re", "do", "mi", "ti", "so"];

// Variks at the Oracles. Recorded: lines 2, 3 and last start 0, 2.8 and 3.1 s after the objective's count goes up, and the last one as the sixth
// Oracle sings. Ours: that lines 2 and 3 are the second and third Oracle's (their names; the recording does not say which count), that the
// first comes with the objective (recorded as a squad of the approach falls), and that a line waits for the end of the one before.
const ORACLE_LINES = `# Variks's lines: the seconds after a count are one recording's, and so is the last line's place; the count of the second and third is ours
script oracle_lines():
    ${W}.oracle_1_dialog.start()
    sleep_until(${BRIDGE}.oracles_gone() >= 1 and ${W}.oracle_1_dialog.is_done())
    ${W}.oracle_2_dialog.start()
    sleep_until(${BRIDGE}.oracles_gone() >= 2 and ${W}.oracle_2_dialog.is_done())
    sleep(2.8)
    ${W}.oracle_3_dialog.start()
    sleep_until(${BRIDGE}.oracles_gone() >= 5)
    sleep(3.1)
    ${W}.oracle_last_dialog.start()`;

const MAIN = "main_objective";
const FINALE = "objective_finale";

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["headlands", "phase_headlands"],
  pad: 26,
  extraClasses: [P2, P6, ORACLE],
  rootDecls: ["oracle_1_dialog", "oracle_2_dialog", "oracle_3_dialog", "oracle_last_dialog"].map((s) => `sequence ${s}`).join("\n"),
  encountersComment: `The encounters are the mission's own bundle; it has no name found, so it is a file named for its group id. Which phase and objective a squad belongs to is ours; that one run of the live capture serves it, and in which order, is capture (see the README). The slice-80 content (headlands) is another player's public instance's in that run, not ours, and is not written; the other slice bundles, among them the group 0x726e51de (its squads never change in that run, and it holds rows the 56578 export lacks), are not written.`,
  rootComment: `Wolves' Gambit (world ${W}; activity 223 and the activities that name the same world). The root starts nothing of its own: it declares the five phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the place of the first and the last phase (phase_headlands and phase_raid_bridge_end) is inferred; the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue is written; its music, its cinematics and checkpoints are not.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: headlands is slice set 80, warp_ruins 224, baby_ruins 16 and raid_bridge 128). One run of the live capture (Xbox 360, build 51539; label capture) shows the party start in slice 80 (public, the fixture's) and move 80, 224, 16, 128. A phase's region here is the slice set named like its phase: the first phase in headlands (80), the baby ruins phase in baby_ruins (16) and the bridge phases in raid_bridge (128); slice 224 (warp_ruins) is passed through and has no phase of its own. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "phase_headlands",
      region: "headlands",
      short: "the headlands (the start, inferred)",
      comment: `the start, so once the party is ready the activity goes live here. Inferred: the phase has no objective or other row group of its own and one run of the live capture shows no objective of it; it is placed first because its name says so and it ends at once. The lines on the way to the vault are the root's. The music sequences are not written.`,
      objectives: [],
      body: READY,
    },
    {
      name: "phase_baby_ruins",
      region: "baby_ruins",
      short: "the trough in the baby ruins",
      comment: `the baby ruins. One objective, trough_trigger_volume_objective (a volume with its own trigger). That it is done when its trigger has fired is inferred from the row names; trigger firing is never on the wire, so in game this wait would stall if the trigger never fires. The warp ruins' two lines are the root's: the client plays each in its own volume.`,
      objectives: ["trough_trigger_volume_objective"],
      body: `trough_trigger_volume_objective.announce()
sleep_until(trough_trigger_volume_objective.reached())
trough_trigger_volume_objective.finish()`,
    },
    {
      name: "phase_raid_bridge",
      region: "raid_bridge",
      short: "the vault, the trough, kill the captain",
      comment: `the bridge. Three objectives: the vault goto, the trough goto and kill_captain_generic_objective (volumes with their own triggers: done when the trigger has fired is inferred from the row names, and trigger firing is never on the wire, so in game these waits stall if a trigger never fires; the trough wait also ends when the intro wave and snipe are dead (ours: a hosted run on 21 Dec reported the vault trigger and never the bridge's trough trigger, so the trigger alone stalled the phase)). The bridge bundle's intro table (${BRIDGE}) is started first: it places the ambush a second after the outer volume is crossed. The kill-captain objective is the game's own "Destroy the Oracles": it counts the six Oracles and is done with the sixth (the recording shows its count go up between two Oracles; the total of 6 is the bundle's six Oracle prefabs, and that it ends with the last one is ours). The guards of the Oracles come beside them and are left to the next phase.`,
      objectives: ["vault_trigger_volume_objective", "trough_trigger_volume_objective", "kill_captain_generic_objective"],
      count: { kill_captain_generic_objective: NOTES.length },
      encs: [BRIDGE],
      handles: [W],
      defs: ORACLE_LINES,
      body: `${BRIDGE}.begin_intro()
vault_trigger_volume_objective.announce()
sleep_until(vault_trigger_volume_objective.reached() or trough_trigger_volume_objective.reached())
vault_trigger_volume_objective.finish()
trough_trigger_volume_objective.announce()
sleep_until(trough_trigger_volume_objective.reached() or ${BRIDGE}.is_intro_cleared())
trough_trigger_volume_objective.finish()
kill_captain_generic_objective.announce()
oracle_lines.wake()
${BRIDGE}.begin_oracles()
n = 0
while n < ${NOTES.length}:
    sleep_until(${BRIDGE}.oracles_gone() > n)
    n = ${BRIDGE}.oracles_gone()
    kill_captain_generic_objective.count(n)
kill_captain_generic_objective.finish()`,
    },
    {
      name: "phase_raid_bridge_boss",
      region: "raid_bridge",
      short: "kill them all",
      comment: `the end of the bridge. One objective, kill_all_generic_objective (no trigger of its own), active in slice 128. It starts the captain table of the bridge bundle after a short pause and ends a few seconds after the last captain and the guards of the Oracles are down. The last three squads the bridge bundle shows change in that run (the second squads of the intro, left and right captains) are placed from that table beside the last captain; that moment is ours, and nothing waits for them, so they cannot hold the mission.`,
      objectives: ["kill_all_generic_objective"],
      encs: [BRIDGE],
      body: `sleep(5)
kill_all_generic_objective.announce()
${BRIDGE}.begin_captains()
sleep_until(${BRIDGE}.is_captains_cleared())
sleep(5)
kill_all_generic_objective.finish()`,
    },
    {
      name: "phase_raid_bridge_end",
      region: "raid_bridge",
      short: "the end (inferred last)",
      outro: true,
      comment: `the end of the mission. Inferred: the phase row has no objective and no other row, and one run of the live capture shows the activity complete after the kill-all objective; it is placed last. It waits two seconds and completes the activity. The lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified).`,
      objectives: [],
      body: `sleep(2)
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: BRIDGE,
      id: 0xf300fb1f,
      header: `The bridge: the bundle 0xf300fb1f (slice set 128; no name found for it). Written: the squads one run of the live capture shows change after the party enters slice 128, in that order: the intro wave prefab's six squads and the intro snipe prefab's two; the guards of the first, second and third outposts (a and b), the fourth outpost's guard a; the spear captain and his second squad; the three captains' add squads (a and b); the left captain with the first rush squad, the right captain with the second, the intro captain with the third; and the second squads of the intro, left and right captains; and the outer trigger with its volume (pt_outer), declared and not waited on (what it gates is not observed). Which objective each belongs to is ours. Not written: the dreg squads and the captain squad, the finale objective, the tier hop-ons and filters of the six vex security prefabs (the Oracles; their objects and sounds are written), the damage hop-on, the two filters, the main trigger and the kill volumes, the prefabs' objectives and monitors: one run of the live capture does not show them change and what places them is not in the rows.`,
      extraDecls: [`${W}_prefab6 enc_intro_wave`, `${W}_prefab2 enc_intro_snipe`],
      body(e) {
        e.trig("pt_outer");
        e.decl("objective", MAIN);
        e.decl("objective", FINALE);
        const guards = [...[1, 2, 3, 4].map((n) => `sq_or_${n}_guard_a`), ...[1, 2, 3].map((n) => `sq_or_${n}_guard_b`)];
        // the captains' second squads, in the order the capture shows them change; no reference names their task, so they go in on the objective alone
        const seconds = ["sq_intro_cap_a", "sq_cap_left_a", "sq_cap_right_a"];
        e.sq(...guards, "sq_spear_cap", "sq_spear_cap_a", "sq_cap_left", "sq_cap_right", "sq_intro_cap", "sq_cap_add_1_a", "sq_cap_add_1_b", "sq_cap_add_2_a", "sq_cap_add_2_b", "sq_cap_add_3_a", "sq_cap_add_3_b", "sq_cap_add_1_rush", "sq_cap_add_2_rush", "sq_cap_add_3_rush", ...seconds);
        const armAmbush = (ambush, tasks) => tasks.map((t, i) => `${ambush}.arm(${i}, "${taskHash(e, MAIN, t)}")`).join("\n    ");
        const M = (sq, task) => ({ put: [sq], task });
        const F = (sq, task) => ({ put: [sq], task, objective: FINALE });
        const guardTasks = ["task_3", "task_4", "task_5", "task_6", "task_7", "task_8", "task_9"];
        const intro = flow(e, {
          entry: "begin_intro",
          objective: MAIN,
          lanes: [[{ on: "pt_outer" }, 1, "enc_intro_wave.place_all()", "enc_intro_snipe.place_all()",
            armAmbush("enc_intro_wave", ["task_1", "task_3", "task_5", "task_7", "task_9", "task_11"]), armAmbush("enc_intro_snipe", ["task", "task_2"]),
            "sleep_until(enc_intro_wave.dead() and enc_intro_snipe.dead())", { mark: "intro_cleared" }]],
        });
        for (const note of NOTES) e.decl(`${W}_oracle`, `vex_security_${note}`);
        // the guards land in pairs; beside them the Oracles come one at a time, each some seconds after the one before is destroyed
        // (5 s to the first and 3 s between, as one recording of the original has them); the objective counts them, not the guards
        const oracleSteps = NOTES.flatMap((note, i) => [i ? 3 : 5, `vex_security_${note}.appear()`, `sleep_until(vex_security_${note}.gone)`]);
        const oracles = flow(e, {
          entry: "begin_oracles",
          objective: MAIN,
          lanes: [[M(guards[0], guardTasks[0]), 5, M(guards[1], guardTasks[1]), M(guards[2], guardTasks[2]), 5, M(guards[3], guardTasks[3]), M(guards[4], guardTasks[4]), 4,
            M(guards[5], guardTasks[5]), 4, M(guards[6], guardTasks[6])], oracleSteps],
        });
        // the captains: one table, each captain's add pair (and the next captain's rush) sent once the one before is down; the add pairs run on a lane of their own
        const captains = flow(e, {
          entry: "begin_captains",
          objective: MAIN,
          lanes: [
            [F("sq_spear_cap", "task_5"), F("sq_spear_cap_a", "task_11"), F("sq_cap_add_1_a", "task"), F("sq_cap_add_1_b", "task_6"),
              { dead: ["sq_spear_cap"] }, F("sq_cap_add_1_rush", "task_16"), M("sq_cap_left", "task"),
              { dead: ["sq_cap_left"] }, F("sq_cap_add_2_rush", "task_16"), M("sq_cap_right", "task_1"),
              { dead: ["sq_cap_right"] }, 3.5, F("sq_cap_add_3_rush", "task_16"), M("sq_intro_cap", "task_2"), { put: seconds }, // nothing waits for the last three
              { dead: guards }, { dead: ["sq_intro_cap"] }, 1, { mark: "captains_cleared" }],
            [{ dead: ["sq_cap_add_1_a", "sq_cap_add_1_b"] }, F("sq_cap_add_2_a", "task_7"), F("sq_cap_add_2_b", "task_14"),
              { dead: ["sq_cap_add_2_a", "sq_cap_add_2_b"] }, F("sq_cap_add_3_a", "task_13"), F("sq_cap_add_3_b", "task_15")],
          ],
        });
        const gone = `def oracles_gone():\n    n = 0\n${NOTES.map((note) => `    if vex_security_${note}.gone:\n        n = n + 1`).join("\n")}\n    return n`;
        return `${intro}\n\n${oracles}\n\n${gone}\n\n${captains}`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("safari.mjs")) console.log(JSON.stringify(buildBatch9(spec)));
