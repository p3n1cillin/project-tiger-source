// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { questWave } from "./lithium.mjs";

const world = "quest_oxygen";
const note = "A New Den (256). Phase and wave order are ours, inferred from 56578 names and slice membership. Fight the outer boss and then the gatehouse's two groups. The dropships are not scripted.";

// The three sets of primary, secondary and anchor rows in the outer gatehouse.
// The last entry: the rows with no member in the export.
// The gatehouse is slice set 72 (row: gatehouse_encounter is in its bundle, which no other world has; its spawn places lie inside the last phase's
// tv_oxygen_dialog; capture: the original goes from 208 into 80 and on into 72). The bundle 0x844f6b71 of slice set 112 is the House of Wolves
// quests' own: 19 worlds load it, and its boss stands outside that volume.
const GATE = "bundle_1bd970ae";
const waves = [["00", 1, 3, ["primary_squads[0]"]], ["01", 5, 1, ["secondary_squads[0]"]], ["03", 2, 2, []]];
export const spec = {
  generic: true, // the door order below must not count as hand-tuned squads (build.mjs)
  extraClasses: waves.map(([id, primary, secondary, empty]) => questWave(world, "wave" + id,
    { primary_squads: primary, secondary_squads: secondary, anchor_squads: 1 }, [...empty, "anchor_squads[0]"])).concat([
    questWave(world, "gate_skirmish00", { primary_squads: 1, secondary_squads: 2, anchor_squads: 2, primary_squads_b: 3, secondary_squads_b: 1, anchor_squads_b: 1 }, ["primary_squads[0]"]),
    questWave(world, "gate_wave01", { primary_squads: 4, secondary_squads: 2, anchor_squads: 4 }),
  ]),
  world,
  phaseBundle: world,
  readme: `The last fight is the gatehouse's own (\`0x1bd970ae\`, slice set 72, \`gatehouse_encounter\`). In the content no other world has that bundle, and its spawn places lie inside \`tv_oxygen_dialog\`, a volume of the last phase. In the live capture the original goes from slice set 208 into 80 and on into 72. Before, our script waited here for the boss of \`0x844f6b71\` (slice set 112), a bundle of the House of Wolves quests that 19 worlds load.

Ours: \`quest_encounter_skirmish00\` comes first and \`quest_encounter_wave01\` once it is dead (by their numbers), both sides of the skirmish come together, and the mission ends when the second group is dead. The bundle has no boss. The enemies' objective is not written.

Recorded lines that follow a squad whose name several bundles have; the recording does not say which:

- \`msm_oxy_030_010_seq\`: the outer gatehouse's \`boss\` (\`0x5b08155e\`). In the content the outer objective (\`oxygen_main_gatehouse_outer_objective._squad\`) names that very squad.
- \`msm_oxy_040_010_seq\`: inferred, the outer gatehouse's wave. The content says the line only inside \`tv_dialog\`, the outer gatehouse's ground. In our script the boss falls after the waves, so \`msm_oxy_030_010_seq\` comes after this line (ours).
- \`msm_oxy_070_010_seq\`: inferred, the gatehouse's \`quest_encounter_wave01\`. It is the last line by number, and that is the last group of the last fight.`,
  start: ["0x2dec5fa8","oxygen_gatehouse_outer_goto_phase"],
  rootComment: note,
  encountersComment: note,
  regionsComment: "The region hashes and the start slice are the world table's (the start from its live capture, batch 2026-11b).",
  phases: [
    {
      name: "oxygen_gatehouse_outer_goto_phase",
      region: "0x2dec5fa8",
      short: "oxygen_goto_gatehouse_outer_objective",
      comment: "Ours, inferred from the objective and encounter rows. Fight the outer boss and then the gatehouse's two groups. The dropships are not scripted.",
      objectives: ["oxygen_goto_gatehouse_outer_objective"],
      body: `${READY}
oxygen_goto_gatehouse_outer_objective.announce()
sleep_until(oxygen_goto_gatehouse_outer_objective.reached())
oxygen_goto_gatehouse_outer_objective.finish()`,
    },
    {
      name: "oxygen_gatehouse_outer_main_phase",
      region: "0x47b101e0",
      short: "oxygen_main_gatehouse_outer_objective",
      comment: "Ours, inferred from the objective and encounter rows. Fight the outer boss and then the gatehouse's two groups. The dropships are not scripted.",
      objectives: ["oxygen_main_gatehouse_outer_objective"],
      encs: ["bundle_5b08155e"],
      body: `oxygen_main_gatehouse_outer_objective.announce()
bundle_5b08155e.begin_attack()
sleep_until(bundle_5b08155e.attack_cleared())
oxygen_main_gatehouse_outer_objective.finish()`,
    },
    {
      name: "oxygen_gatehouse_goto_phase",
      region: "0x47b101e0",
      short: "oxygen_goto_gatehouse_objective",
      comment: "Ours, inferred from the objective and encounter rows. Fight the outer boss and then the gatehouse's two groups. The dropships are not scripted.",
      objectives: ["oxygen_goto_gatehouse_objective"],
      handles: ["bundle_5b08155e"],
      body: `bundle_5b08155e.open_gate()
oxygen_goto_gatehouse_objective.announce()
sleep_until(oxygen_goto_gatehouse_objective.reached())
oxygen_goto_gatehouse_objective.finish()`,
    },
    {
      name: "oxygen_gatehouse_main_phase",
      region: "0xe4f268a4",
      short: "oxygen_main_gatehouse_objective",
      comment: "Ours, inferred from the objective and encounter rows. Fight the outer boss and then the gatehouse's two groups. The dropships are not scripted.",
      objectives: ["oxygen_main_gatehouse_objective"],
      outro: true,
      encs: [GATE],
      body: `oxygen_main_gatehouse_objective.announce()
${GATE}.begin_attack()
sleep_until(${GATE}.attack_cleared())
oxygen_main_gatehouse_objective.finish()
sleep(3)  # ours, as in other quests
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: "bundle_5b08155e",
      id: 0x5b08155e,
      extraDecls: waves.map(([id]) => world + "_wave" + id + " quest_encounter_wave" + id),
      header: `${note} The outer door (gate_outer_prox_door, a device): one run of the live capture opens it as the goto to the gatehouse is announced, right after the second wave's last squad report (capture). Ours: it opens as the second wave is placed, so that nothing that follows is behind a shut door (inferred).`,
      body(e) {
        e.decl("device", "gate_outer_prox_door");
        e.bools.push("attack_done = false");
        const steps = waves.map(([id]) => {
          const row = "quest_encounter_wave" + id;
          return row + ".place_all()\n    " + (id === "01" ? "open_gate()\n    " : "") + "sleep_until(" + row + ".dead())";
        });
        return `def open_gate():
    gate_outer_prox_door.set_device_position(1)

def begin_attack():
    gate_outer_prox_door.set_device_position(0)
    sc_attack.wake()

script sc_attack():
    ${steps.join("\n    ")}
    ${e.F("boss")}
    attack_done = true

def attack_cleared():
    return attack_done`;
      },
    },
    {
      bundle: GATE,
      id: 0x1bd970ae,
      header: `${note} The gatehouse (slice set 72): the prefabs quest_encounter_skirmish00 and wave01, one after the other (ours, by their numbers). Not written: the enemies' objective.`,
      extraDecls: [`${world}_gate_skirmish00 quest_encounter_skirmish00`, `${world}_gate_wave01 quest_encounter_wave01`],
      body(e) {
        e.bools.push("attack_done = false");
        return `def begin_attack():
    sc_attack.wake()

script sc_attack():
    quest_encounter_skirmish00.place_all()
    sleep_until(quest_encounter_skirmish00.dead())
    quest_encounter_wave01.place_all()
    sleep_until(quest_encounter_wave01.dead())
    attack_done = true

def attack_cleared():
    return attack_done`;
      },
    },
  ],
};
