// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { plainObjective, sections } from "./batch14_common.mjs";
import { echoComes, SECONDS } from "./echo.mjs";

const world = "quest_catalyst";
const note = "Entropy's Pinnacle (227, 228, 535). The way is destinypedia's (Entropy's Pinnacle): the juncture with its lift, the spire, the Echo of Oryx. Which rows belong to which step and the order of the waves are ours, inferred from the names and the slice membership.";
const JUNCTURE = "bundle_588daa41"; // slice set 96, lower_tower
const TOWER = "bundle_c6348bb7"; // slice set 192, tower
const OBJECTIVE = plainObjective(world);
const obj = (name) => [OBJECTIVE.cls, name];

export const spec = {
  world,
  extraClasses: [[OBJECTIVE.cls, OBJECTIVE.text]],
  phaseBundle: world,
  start: ["0x8e80d8be", "complex_phase"],
  rootComment: note,
  encountersComment: note,
  regionsComment: "The region hashes and the start slice are the world table's: slice set 24 is the start, lower_tower is 96 and tower 192.",
  phases: [
    {
      name: "complex_phase",
      region: "0x8e80d8be",
      short: "the way to the juncture (the start)",
      comment: "the way through the Citadel to the juncture. find_shade_objective (\"Reach the top\") is announced here and finished in tower_blocks_phase. Done when a player is in the lower tower.",
      objectives: [],
      instances: [obj("find_shade_objective")],
      decls: [["location", "lower_tower"], ["player_trigger", "lower_tower_trigger"]],
      userImport: ["lower_tower_trigger.import_only_bind(lower_tower)"],
      handles: [JUNCTURE],
      body: `${READY}
find_shade_objective.announce()
sleep_until(lower_tower_trigger.is_triggered() or ${JUNCTURE}.entered())`,
    },
    {
      name: "lower_tower_phase",
      region: "lower_tower",
      short: "the juncture: the Taken hold the lift",
      comment: "the juncture. Four waves of Taken; the lift opens once they are dead (destinypedia: the lift's force field dissipates). Done when a player is in the tower.",
      objectives: [],
      decls: [["location", "tower"], ["player_trigger", "tower_trigger"]],
      userImport: ["tower_trigger.import_only_bind(tower)"],
      handles: [TOWER],
      encs: [JUNCTURE],
      body: `${JUNCTURE}.begin_waves()
sleep_until(tower_trigger.is_triggered() or ${TOWER}.platform_reached())`,
    },
    {
      name: "tower_blocks_phase",
      region: "tower",
      short: "the climb over the vanishing platforms",
      comment: "the climb. The platforms and the middle group are placed; done when a player reaches the first platform, or the middle group is dead (ours), with which the way up, find_shade_objective, is done.",
      objectives: [],
      instances: [obj("find_shade_objective")],
      encs: [TOWER],
      body: `${TOWER}.begin_climb()
sleep_until(${TOWER}.platform_reached() or ${TOWER}.climb_cleared())
find_shade_objective.finish()`,
    },
    {
      name: "tower_platform_phase",
      region: "tower",
      short: "destroy the Taken on the platforms",
      comment: "the three platforms, one after the other (ours).",
      objectives: [],
      instances: [obj("destroy_taken_objective")],
      encs: [TOWER],
      body: `destroy_taken_objective.announce()
${TOWER}.begin_platforms()
sleep_until(${TOWER}.platforms_cleared())
destroy_taken_objective.finish()`,
    },
    {
      name: "tower_boss_phase",
      region: "tower",
      short: "destroy the Echo, the end",
      outro: true,
      comment: "the Echo of Oryx (the rows call it the Shade), with six small waves for as long as it lives. The mission is done with it.",
      objectives: [],
      instances: [obj("kill_shade_objective")],
      encs: [TOWER],
      body: `kill_shade_objective.announce()
${TOWER}.begin_echo()
sleep_until(${TOWER}.echo_cleared())
kill_shade_objective.finish()
sleep(3)  # ours, as in other quests
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: JUNCTURE,
      id: 0x588daa41,
      header: `${note} The juncture (slice set 96). The first three waves come as a player crosses their volumes, or once the wave before is dead (ours). Not written: the Taken effect object and the objective row.`,
      extraDecls: ["device lift_device"],
      body(e) {
        e.trig("wave_1_trigger:wave_1_trigger_volume", "wave_2_trigger:wave_2_trigger_volume", "wave_3_trigger:wave_3_trigger_volume");
        const [w1, w2, w3, w4] = [1, 2, 3, 4].map((n) => new RegExp(`^wave_${n}_`));
        return `def entered():
    return wave_1_trigger.is_triggered() or wave_2_trigger.is_triggered()

${sections(e, {
          waves: [
            { x: ["lift_device.set_device_position(0)", "sleep_until(wave_1_trigger.is_triggered() or wave_2_trigger.is_triggered())"] }, { p: [w1] },
            { x: [`sleep_until(wave_2_trigger.is_triggered() or wave_3_trigger.is_triggered() or ${e.D("wave_1_sniper_squad", "wave_1_primary_squad")})`] }, { p: [w2] },
            { x: [`sleep_until(wave_3_trigger.is_triggered() or ${e.D("wave_2_primary_squad")})`] }, { p: [w3] },
            { w: [w1, w2, w3] },
            { pw: [w4] },
            { x: ["lift_device.set_device_position(1)"] },
          ],
        })}`;
      },
    },
    {
      bundle: TOWER,
      id: 0xc6348bb7,
      header: `${note} The tower (slice set 192). The eight platforms of the climb are there for good: when each vanished in the original is not known. The Echo's entrance is the content's (echo.mjs). Not written: their triggers, the squad shade_anticheese_squad and the lure.`,
      extraDecls: ["static_array<object, 8> block_objects", "objective ai_objective", "squad_member shade_squad__shade", "action_point shade_teleport_points"],
      body(e) {
        e.trig("platform_trigger:platform_volume");
        const comes = echoComes({ squad: "shade_squad", performance: "shade_performance", hopOn: "invulnerable_hop_on", filter: "invulnerable_filter" });
        comes.declare(e);
        return `${sections(e, {
          // A block carries nobody until its device position is 1 (a tester fell through); the 0.5 s is mission_traitor's.
          climb: [{ x: [...Array.from({ length: 8 }, (_, i) => `block_objects[${i}].create()`), "sleep(0.5)", ...Array.from({ length: 8 }, (_, i) => `block_objects[${i}].set_device_position(1)`)] }, { pw: ["mid_squad"] }],
          platforms: [{ pw: [/^platform_a_/] }, { pw: [/^platform_b_/] }, { pw: [/^platform_c_/] }],
          echo: [{ x: comes.before }, { p: ["shade_squad"] }, { x: [...comes.after, "sc_minions.wake()", "sc_places.wake()"] }, { w: ["shade_squad"] }],
        })}

${comes.script}

def platform_reached():
    return platform_trigger.is_triggered()

command_script cs_echo_to(place):
    point_targeted_ability("teleport", "command_script", shade_teleport_points, place)

# The Echo has six places, teleport_0 to teleport_5: the objective's tasks 14 down to 9 (a task's name goes by its influencer number, default_objective.mjs),
# each one area. Without an order here it got the nearest one and stayed there (testers). It goes to the next as it loses a sixth: that health decides, and
# that the points are in the same order, is ours.
script sc_places():
    shade_squad.set_objective(ai_objective)
    sleep(${SECONDS})  # his entrance first
    for i in range(0, 6):
        sleep_until(echo_done or (shade_squad.was_reported_alive() and shade_squad__shade.get_health_fraction() <= 1 - i / 6.0))
        if echo_done:
            return
        shade_squad.set_task(14 - i)
        shade_squad__shade.execute(cs_echo_to(i))
        sleep(4)  # open value: ours, as Paradox's

script sc_minions():
${[1, 2, 3, 4, 5, 6].map((n) => new RegExp(`^minion_wave_${n}_`)).map((w) => `    ${e.P(w)}
    sleep_until(${e.D(w)} or echo_done)
    if echo_done:
        return`).join("\n")}`;
      },
    },
  ],
};
