// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { HDR, comment } from "../strike-gen/lib.mjs";
import { sections, plainObjective } from "./batch14_common.mjs";

const world = "quest_peekaboo";
const note = "Blighted Coven (261). Phase and wave order are ours, inferred from 56578 names and slice membership. Each of the four exterior blights counts as purged once it is destroyed or its own defenders are dead (ours). Inside, clear the numbered groups and reach quarantine before the wizards, whose deaths end the mission.";
const objective = plainObjective(world);
const FX = "bundle_047e61e7";

const POLYP = `${world}_polyp`;
const POLYP_CLASS = [
  POLYP,
  `${HDR.trim()}
#
# es\\${world}\\${POLYP}.esu
#
${comment("A blight as the bundle keeps it (rows polyp_a to polyp_d, each with .o_blight and .o_polyp): the script raises both objects. Which of the two the players destroy is not in the rows; the polyp is asked, for the row's own name (ours). The Taken squad beside them (.sq_taken) has no members in the content and is not used. Our name for the class.")}

object o_blight
object o_polyp

def raise():
    o_blight.create()
    o_polyp.create()

def is_destroyed():
    return not o_polyp.is_alive()

def remove():
    o_blight.delete_object()
    o_polyp.delete_object()
`,
];

// The objective's counter: the footage of the original shows "0 of 4" and "0 of 3".
const counted = (objective, count, of) => `${objective}._player_objective.progress_activate(0, ${of})
n = 0
while n < ${of}:
    sleep_until(${count}() > n)
    n = ${count}()
    ${objective}._player_objective.progress_update(n)`;
export const spec = {
  generic: true, // the device orders below must not count as hand-tuned squads (build.mjs)
  world,
  phaseBundle: world,
  start: ["0x6aa103db","exterior_phase"],
  rootComment: note,
  encountersComment: note,
  regionsComment: "The region hashes and the start slice are the world table's (the start from its live capture, batch 2026-11b).",
  extraClasses: [[objective.cls, objective.text], POLYP_CLASS],
  binds: { 2: [["quarantine_trigger", "quarantine_volume"]] },
  phases: [
    {
      name: "exterior_phase",
      region: "0x6aa103db",
      short: "destroy_blights_objective",
      comment: "Ours, inferred from the objective and encounter rows. Each of the four exterior blights counts as purged once it is destroyed or its own defenders are dead (ours). Inside, clear the numbered groups and reach quarantine before the wizards, whose deaths end the mission.",
      instances: [["quest_peekaboo_objective","destroy_blights_objective"]],
      encs: ["bundle_feb5625c"],
      handles: [FX],
      body: `${READY}
${FX}.show_taken()
destroy_blights_objective.announce()
bundle_feb5625c.begin_attack()
${counted("destroy_blights_objective", "bundle_feb5625c.purged", 4)}
sleep_until(bundle_feb5625c.attack_cleared())
destroy_blights_objective.finish()`,
    },
    {
      name: "interior_phase",
      region: "0x6aa103db",
      short: "kill_taken_objective",
      comment: "Ours, inferred from the objective and encounter rows. Each of the four exterior blights counts as purged once it is destroyed or its own defenders are dead (ours). Inside, clear the numbered groups and reach quarantine before the wizards, whose deaths end the mission.",
      instances: [["quest_peekaboo_objective","kill_taken_objective"]],
      encs: ["bundle_e4ae268a"],
      body: `kill_taken_objective.announce()
bundle_e4ae268a.begin_attack()
sleep_until(bundle_e4ae268a.attack_cleared())
kill_taken_objective.finish()`,
    },
    {
      name: "blackout_phase",
      region: "0x6aa103db",
      short: "kill_wizards_objective",
      comment: "Ours, inferred from the objective and encounter rows. Each of the four exterior blights counts as purged once it is destroyed or its own defenders are dead (ours). Inside, clear the numbered groups and reach quarantine before the wizards, whose deaths end the mission.",
      instances: [["quest_peekaboo_objective","kill_wizards_objective"]],
      outro: true,
      encs: ["bundle_95839a41"],
      decls: [["trigger_volume","quarantine_volume"],["player_trigger","quarantine_trigger"]],
      handles: [FX],
      body: `kill_wizards_objective.announce()
${FX}.hide_taken()
sleep_until(quarantine_trigger.is_triggered())
bundle_95839a41.begin_attack()
${counted("kill_wizards_objective", "bundle_95839a41.wizards_down", 3)}
sleep_until(bundle_95839a41.attack_cleared())
kill_wizards_objective.finish()
sleep(3)  # ours, as in other quests
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: FX,
      id: 0x047e61e7,
      header: "The Taken effect (taken_fx_device, a device), alone in its bundle (0x047e61e7; no name found for it). One run of the live capture creates it at 0.9 at the start and takes it to 0 as the wizards objective is announced (capture).",
      body(e) {
        e.decl("device", "taken_fx_device");
        return `def show_taken():
    taken_fx_device.set_device_position(0.9)

def hide_taken():
    taken_fx_device.set_device_position(0)`;
      },
    },
    {
      bundle: "bundle_feb5625c",
      id: 0xfeb5625c,
      header: note,
      body(e) {
        e.bools.push("a_purged = false", "b_purged = false", "c_purged = false", "d_purged = false");
        const all = ["a", "b", "c", "d"];
        // The footage: the step ends with the fourth blight, with Taken still standing. A blight nobody reports destroyed goes with its defenders.
        const blight = (x) => `script sc_blight_${x}():
    sleep_until(polyp_${x}.is_destroyed() or ${e.D(new RegExp(`^polyp_${x}_.*_squad$`))})
    polyp_${x}.remove()
    ${x}_purged = true`;
        return `${sections(e, { attack: [
          { x: all.map((x) => `polyp_${x}.raise()`) },
          { p: [/^polyp_[abcd]_.*_squad$/, /^sniper_squads$/] },
          { x: [...all.map((x) => `sc_blight_${x}.wake()`), "sleep_until(purged() == 4)"] },
        ] })}

def purged():
    n = 0
${all.map((x) => `    if ${x}_purged:\n        n = n + 1`).join("\n")}
    return n

${all.map(blight).join("\n\n")}`;
      },
      extraDecls: ["a", "b", "c", "d"].map((x) => `${POLYP} polyp_${x}`),
    },
    {
      bundle: "bundle_e4ae268a",
      id: 0xe4ae268a,
      header: note,
      body(e) {
        const waves = [[/^l0_/], [/^l1_/], [/^l2_/]];
        return sections(e, { attack: waves.map((pw) => ({ pw })) });
      },
    },
    {
      bundle: "bundle_95839a41",
      id: 0x95839a41,
      header: note,
      body(e) {
        // The footage: the counter is of the three wizards, and the shadows do not hold the end.
        return `${sections(e, { attack: [{ p: ["blackout_shadow_squads", "blackout_wizard_squads"] }, { w: ["blackout_wizard_squads"] }] })}

def wizards_down():
    n = 0
    for sq in blackout_wizard_squads:
        if squad_gone(sq):
            n = n + 1
    return n`;
      },
    },
  ],
};
