// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { fnv1 } from "../strike-gen/h.mjs";
import { buildBatch9, prefabClass } from "./batch9_common.mjs";

export const W = "quest_safari";
// No name was found for the mission's encounter bundle: it is a file named for its group id (ours).
const BRIDGE = "bundle_f300fb1f"; // slice 128 (raid_bridge)

// The ambush prefabs also carry their own objective row and take their squads' tasks after the squads are placed, as the 56578 reference does.
const withArm = ([name, text]) => [name, `${text.replace("bool last_fight = false", "objective _objective\nbool last_fight = false").trimEnd()}\n\ndef arm(i, task):\n    _squad[i].set_objective(_objective)\n    _squad[i].set_task(task)\n`];
const P2 = withArm(prefabClass(W, 2, false));
const P6 = withArm(prefabClass(W, 6, false));

// The task a squad is sent to is the FNV-1 of the 56578 reference script's task name; it must be a task of the objective row it names.
const hex = (h) => `0x${(h >>> 0).toString(16).toUpperCase().padStart(8, "0")}`;
function taskHash(e, objective, name) {
  const h = fnv1(name);
  const obj = e.rows.rows.find((r) => r.typeId === 3 && r.name === objective);
  if (!obj?.tasks?.some((t) => (t.name >>> 0) === (h >>> 0))) throw new Error(`${e.bundle}: ${name} is not a task of ${objective}`);
  return hex(h);
}
const MAIN = "main_objective";
const FINALE = "objective_finale";

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["headlands", "phase_headlands"],
  pad: 26,
  extraClasses: [P2, P6],
  encountersComment: `The encounters are the mission's own bundle; it has no name found, so it is a file named for its group id. Which phase and objective a squad belongs to is ours; that one run of the live capture serves it, and in which order, is capture (see the README). The slice-80 content (headlands) is another player's public instance's in that run, not ours, and is not written; the other slice bundles, among them the group 0x726e51de (its squads never change in that run, and it holds rows the 56578 export lacks), are not written.`,
  rootComment: `Wolves' Gambit (world ${W}; activity 223 and the activities that name the same world). The root starts nothing of its own: it declares the five phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the place of the first and the last phase (phase_headlands and phase_raid_bridge_end) is inferred; the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue and music sequences, its cinematics and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: headlands is slice set 80, warp_ruins 224, baby_ruins 16 and raid_bridge 128). One run of the live capture (Xbox 360, build 51539; label capture) shows the party start in slice 80 (public, the fixture's) and move 80, 224, 16, 128. A phase's region here is the slice set named like its phase: the first phase in headlands (80), the baby ruins phase in baby_ruins (16) and the bridge phases in raid_bridge (128); slice 224 (warp_ruins) is passed through and has no phase of its own. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "phase_headlands",
      region: "headlands",
      short: "the headlands (the start, inferred)",
      comment: `the start, so once the party is ready the activity goes live here. Inferred: the phase has no objective or other row group of its own and one run of the live capture shows no objective of it; it is placed first because its name says so and it ends at once. The dialogue and music sequences and the headlands exit volume are not written.`,
      objectives: [],
      body: READY,
    },
    {
      name: "phase_baby_ruins",
      region: "baby_ruins",
      short: "the trough in the baby ruins",
      comment: `the baby ruins. One objective, trough_trigger_volume_objective (a volume with its own trigger). That it is done when its trigger has fired is inferred from the row names; trigger firing is never on the wire, so in game this wait would stall if the trigger never fires. The warp ruins' enter and exit volumes and dialogue are not written.`,
      objectives: ["trough_trigger_volume_objective"],
      body: `trough_trigger_volume_objective.announce()
sleep_until(trough_trigger_volume_objective.reached())
trough_trigger_volume_objective.finish()`,
    },
    {
      name: "phase_raid_bridge",
      region: "raid_bridge",
      short: "the vault, the trough, kill the captain",
      comment: `the bridge, in the order of the 56578 reference script: the ambush goes in as the outer volume is crossed; the vault and trough gotos; then the oracle objective (named kill_captain here; the reference drives it with six Vex security nodes the players destroy, one at a time, each with Fallen guards landing beside it: the nodes are not written, the objective ends here once the guards are dead: ours), and the captains are the next phase's. Three objectives in the order one run of the live capture shows them (that is not the order of their indices in the rows: the vault objective is shown before the trough objective): vault_trigger_volume_objective and trough_trigger_volume_objective (each a volume with its own trigger; done when its trigger has fired is inferred from the row names, and trigger firing is never on the wire, so in game these waits would stall if the triggers never fire) and kill_captain_generic_objective. The bridge bundle (${BRIDGE}, served on the entry to slice 128) places its squads in the order that run shows them change, split over the objectives by our reading of the names (ours): the intro waves and snipers and the Fallen guards of the four outposts as the vault objective starts; the spear captain and the three captains' adds as the trough objective starts; the left, right and intro captains with their rush squads as the kill-captain objective starts, which is done once the three captains' squads are dead (ours: what counts is not observed). The squads are not waited on until then. The phase's player monitor, the Oracle navigation points and its other volumes are not written.`,
      objectives: ["vault_trigger_volume_objective", "trough_trigger_volume_objective", "kill_captain_generic_objective"],
      encs: [BRIDGE],
      body: `${BRIDGE}.begin_intro()
vault_trigger_volume_objective.announce()
sleep_until(vault_trigger_volume_objective.reached())
vault_trigger_volume_objective.finish()
trough_trigger_volume_objective.announce()
sleep_until(trough_trigger_volume_objective.reached())
trough_trigger_volume_objective.finish()
kill_captain_generic_objective.announce()
${BRIDGE}.begin_oracles()
sleep_until(${BRIDGE}.oracles_cleared())
kill_captain_generic_objective.finish()`,
    },
    {
      name: "phase_raid_bridge_boss",
      region: "raid_bridge",
      short: "kill them all",
      comment: `the end of the bridge: the four captains in turn (the spear captain with the first adds, then the left, the right and the intro captain, each with a rush squad as the one before falls) and the adds' pairs, as in the 56578 reference script; the objective ends five seconds after the last captain is down. One objective, kill_all_generic_objective (no trigger of its own), active in slice 128. The last three squads the bridge bundle shows change in that run (the second squads of the intro, left and right captains) are placed as it starts and it is done once they are dead (ours: what counts is not observed). The phase's bridge volume and nav point are not written.`,
      objectives: ["kill_all_generic_objective"],
      encs: [BRIDGE],
      body: `sleep(5)
kill_all_generic_objective.announce()
${BRIDGE}.begin_captains()
sleep_until(${BRIDGE}.captains_cleared())
sleep(5)
kill_all_generic_objective.finish()`,
    },
    {
      name: "phase_raid_bridge_end",
      region: "raid_bridge",
      short: "the end (inferred last)",
      outro: true,
      comment: `the end of the mission. Inferred: the phase row has no objective and no other row, and one run of the live capture shows the activity complete after the kill-all objective; it is placed last. The phase waits two seconds (the 56578 reference script) and completes the activity. The lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified; the restored scripts were not read for this folder).`,
      objectives: [],
      body: `sleep(2)  # the 56578 reference script's wait before the last line
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: BRIDGE,
      id: 0xf300fb1f,
      header: `The bridge: the bundle 0xf300fb1f (slice set 128; no name found for it). Written: the squads one run of the live capture shows change after the party enters slice 128, in that order: the intro wave prefab's six squads and the intro snipe prefab's two; the guards of the first, second and third outposts (a and b), the fourth outpost's guard a; the spear captain and his second squad; the three captains' add squads (a and b); the left captain with the first rush squad, the right captain with the second, the intro captain with the third; and the second squads of the intro, left and right captains; and the outer trigger with its volume (pt_outer), declared and not waited on (what it gates is not observed). Which objective each belongs to is ours. Not written: the dreg squads and the captain squad, the finale objective, the six vex security prefabs (destruct objects, sounds, hop-ons and filters), the damage hop-on, the two filters, the main trigger and the kill volumes, the prefabs' objectives and monitors: one run of the live capture does not show them change and what places them is not in the rows.`,
      extraDecls: [`${W}_prefab6 enc_intro_wave`, `${W}_prefab2 enc_intro_snipe`],
      body(e) {
        e.trig("pt_outer");
        e.decl("objective", MAIN);
        e.decl("objective", FINALE);
        e.bools.push("captains_done = false", "oracles_done = false");
        const guards = ["sq_or_1_guard_a", "sq_or_1_guard_b", "sq_or_2_guard_a", "sq_or_2_guard_b", "sq_or_3_guard_a", "sq_or_3_guard_b", "sq_or_4_guard_a"];
        e.sq(...guards, "sq_spear_cap", "sq_spear_cap_a", "sq_cap_left", "sq_cap_right", "sq_intro_cap", "sq_cap_add_1_a", "sq_cap_add_1_b", "sq_cap_add_2_a", "sq_cap_add_2_b", "sq_cap_add_3_a", "sq_cap_add_3_b", "sq_cap_add_1_rush", "sq_cap_add_2_rush", "sq_cap_add_3_rush");
        // A step list rendered into script lines: a number waits, [objective, squad, task] places a squad on a task.
        const steps = (list) => list.map((st) => (typeof st === "number" ? `sleep(${st})` : typeof st === "string" ? st : `${st[1]}.set_objective(${st[0]})\n    ${st[1]}.set_task("${taskHash(e, st[0], st[2])}")\n    ${st[1]}.place()`)).join("\n    ");
        const armAmbush = (ambush, objective, tasks) => tasks.map((t, i) => `${ambush}.arm(${i}, "${taskHash(e, objective, t)}")`).join("\n    ");
        const M = (sq, t) => [MAIN, sq, t];
        const F = (sq, t) => [FINALE, sq, t];
        const guardTasks = ["task_3", "task_4", "task_5", "task_6", "task_7", "task_8", "task_9"];
        // the guards come in pairs with the oracle nodes' gaps (the nodes are not written, their gaps are)
        const oracles = steps([M(guards[0], guardTasks[0]), 5, M(guards[1], guardTasks[1]), M(guards[2], guardTasks[2]), 5, M(guards[3], guardTasks[3]), M(guards[4], guardTasks[4]), 4, M(guards[5], guardTasks[5]), 4, M(guards[6], guardTasks[6])]);
        const opening = steps([F("sq_spear_cap", "task_5"), F("sq_spear_cap_a", "task_11"), F("sq_cap_add_1_a", "task"), F("sq_cap_add_1_b", "task_6")]);
        const second = steps([F("sq_cap_add_1_rush", "task_16"), M("sq_cap_left", "task")]);
        const third = steps([F("sq_cap_add_2_rush", "task_16"), M("sq_cap_right", "task_1")]);
        const fourth = steps([3.5, F("sq_cap_add_3_rush", "task_16"), M("sq_intro_cap", "task_2")]);
        const addsB = steps([F("sq_cap_add_2_a", "task_7"), F("sq_cap_add_2_b", "task_14")]);
        const addsC = steps([F("sq_cap_add_3_a", "task_13"), F("sq_cap_add_3_b", "task_15")]);
        return `# The ambush goes in a second after the outer trigger.
def begin_intro():
    ambush_gate.wake()

script ambush_gate():
    sleep_until(pt_outer.is_triggered())
    sleep(1)
    enc_intro_wave.place_all()
    enc_intro_snipe.place_all()
    ${armAmbush("enc_intro_wave", "enc_intro_wave._objective", ["task_1", "task_3", "task_5", "task_7", "task_9", "task_11"])}
    ${armAmbush("enc_intro_snipe", "enc_intro_snipe._objective", ["task", "task_2"])}

# The oracle guards, with the gaps the oracle nodes give them.
def begin_oracles():
    guard_landings.wake()

script guard_landings():
    ${oracles}
    sleep_until(${e.D(...guards)})
    oracles_done = true

def oracles_cleared():
    return oracles_done

# Four captains in turn, each with a rush squad once the one before is dead, and two more pairs of adds, each once the pair before is dead
# (the reference counts two kills of a pair; ours waits for the whole pair).
def begin_captains():
    captain_chain.wake()
    adds_chain.wake()

script captain_chain():
    ${opening}
    sleep_until(${e.D("sq_spear_cap")})
    ${second}
    sleep_until(${e.D("sq_cap_left")})
    ${third}
    sleep_until(${e.D("sq_cap_right")})
    ${fourth}
    sleep_until(${e.D("sq_intro_cap")})
    sleep(1)
    captains_done = true

script adds_chain():
    sleep_until(${e.D("sq_cap_add_1_a", "sq_cap_add_1_b")})
    ${addsB}
    sleep_until(${e.D("sq_cap_add_2_a", "sq_cap_add_2_b")})
    ${addsC}

def captains_cleared():
    return captains_done`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("safari.mjs")) console.log(JSON.stringify(buildBatch9(spec)));
