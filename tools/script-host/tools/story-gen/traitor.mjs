// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { fnv1 } from "../strike-gen/h.mjs";
import { buildBatch7 } from "./batch7_common.mjs";
import { INTERACT_CLASS, listenerBind } from "./common.mjs";

export const W = "mission_traitor";
// The regions are slice sets' own names (warp_ruins 224, lower_tower 96, tower 192). No name was found for the mission's two script
// bundles: each is a file named for its group id (ours). The bundle served in slice 192 on entry that holds only objects (0x4c527387) is
// not written.
const START = "warp_ruins";
const LOWER = "bundle_253d3c66";
const TOWER = "bundle_8a595800";

// The elevator's controls: the lower tower's bundle holds the object pf_tower_elevator._object with its filter, whose import identifier is
// the one of the elevator objective's listener (checked here, this throws if not). It is armed while the elevator objective runs and its
// flag is cleared when the objective ends (ours: what using it does, and whether the use completes the objective, is not observed; the
// objective still ends on the squads). The shared bundle's generic pf_ia_interact (0x8cc31436) is not armed: nothing in this world's rows
// pairs it with an objective.
listenerBind(W, W, "phase_lower_tower_elevator", "pf_tower_elevator", "pf_tower_elevator", 0x253d3c66);

const elevatorControls = `# The elevator's controls (ours: what using them does is not written): armed while the elevator objective runs, cleared when it ends.
def arm_elevator():
    pf_tower_elevator.arm()

def disarm_elevator():
    pf_tower_elevator.disarm()`;

// The task a squad is sent to is the FNV-1 of the 56578 reference script's task name (or its literal hash); it must be a task of the
// bundle's objective (the build throws if not).
const hex = (h) => `0x${(h >>> 0).toString(16).toUpperCase().padStart(8, "0")}`;
function taskHash(e, objective, name) {
  const h = typeof name === "number" ? name : fnv1(name);
  const obj = e.rows.rows.find((r) => r.typeId === 3 && r.name === objective);
  if (!obj?.tasks?.some((t) => (t.name >>> 0) === (h >>> 0))) throw new Error(`${e.bundle}: ${name} is not a task of ${objective}`);
  return hex(h);
}
const onTask = (e, objective, list, task, verb = "place") => list.map((q) => `${q}.set_objective(${objective})\n    ${q}.set_task("${taskHash(e, objective, task)}")\n    ${q}.${verb}()`).join("\n    ");
const setTask = (e, objective, q, task) => `${q}.set_task("${taskHash(e, objective, task)}")`;

const G = (o) => `${o}.announce()\nsleep_until(${o}.reached())\n${o}.finish()`;

export const spec = {
  world: W,
  phaseBundle: W,
  start: [START, "phase_lower_tower_main"],
  pad: 26,
  extraClasses: [[`${W}_interact`, INTERACT_CLASS(W, "Used by the tower elevator's controls (pf_tower_elevator, in the lower tower's bundle).", { disarm: true })]],
  encountersComment: `The encounters are the mission's own bundles; neither has a name found, so each is a file named for its group id. Which phase and objective a squad belongs to is ours; that one run of the live capture serves it, and in which order, is capture (see the README). The bundle served on the entry to slice 192 that holds only blocks and a volume (0x4c527387) is not written.`,
  rootComment: `Queen's Ransom (world ${W}; activity 218 and the activities that name the same world). The root starts nothing of its own: it declares the six phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order; the order here is the one that run shows them in, and the last phase (tower_outro) is inferred. The start slice and the slice after it (224 and 32) are served by public hosts and are not part of the mission script. The mission's dialogue and music sequences, its cinematics and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: warp_ruins is slice set 224, lower_tower 96 and tower 192). One run of the live capture (Xbox 360, build 51539; label capture) shows the party start in slice 224 and move 224, 32, 96, 192. A phase's region here is the slice its first objective is served in: the first phase in warp_ruins, the elevator and ascent phases in lower_tower and the rest in tower. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "phase_lower_tower_main",
      region: START,
      short: "enter the lower tower (the start)",
      comment: `the start, so once the party is ready the activity goes live here. One objective, pf_enter_lower_tower (a goto: done once its own trigger has fired; trigger firing is never on the wire), active in the start slice. The phase's warp-ruins location and player monitor and the bundle's music-cue trigger (pt_venus_m09_cue1_alt2, with its volume; its row carries no phase prefix) are declared; what they gate is not observed. The bridge guardian filter and the dialogue and music sequences are not written.`,
      objectives: ["pf_enter_lower_tower"],
      decls: [["location", "warp_ruins"]],
      monitors: ["warp_ruins_player_monitor"],
      instances: [["trigger_volume", "tv_venus_m09_cue1_alt2"], ["player_trigger", "pt_venus_m09_cue1_alt2 bind(tv_venus_m09_cue1_alt2)"]],
      body: `${READY}
${G("pf_enter_lower_tower")}`,
    },
    {
      name: "phase_lower_tower_elevator",
      region: "lower_tower",
      short: "eliminate the vanguard, the tower elevator",
      comment: `the lower tower, as the 56578 reference script runs it: the phase's networked invisible device is created at position 0; the vanguard objective is done once the vanguard (the major captain, the blade vandals and the reinforcements the cloud trigger brings in) is dead; then the elevator objective waits for a player to use the lift's console and the lift thread runs (the console comes on, the bridge's lock cage appears, the lift rises and the cage goes) before the objective ends. Two objectives, in the order one run of the live capture shows them: pf_eliminate_vanguard first, then pf_tower_elevator (the latter has the lower index in the rows). The text that follows is the earlier reading of the capture and the squads' list: Neither has a trigger of its own. The lower tower's bundle (${LOWER}, served on the entry to slice 96) holds the squads, in the order that run shows them: the first Vex squad; the Fallen sniper and the two Fallen reinforcement squads, the second Vex squad and the cloud squad; the major Vandal blade squad. The first Vex squad and the three Fallen squads are placed as the vanguard objective starts and it is done once they are dead (ours: that the Fallen are the vanguard is inferred from the phase's kill-Fallen volume); the second Vex squad and the cloud squad are placed as the elevator objective starts and it is done once they are dead (ours: nothing observed says what completes the elevator). The elevator's object and device, the kill-Fallen action point and the bundle's other rows are not written.`,
      objectives: ["pf_eliminate_vanguard", "pf_tower_elevator"],
      decls: [["object", "invisible_device_networked"]],
      encs: [LOWER],
      body: `invisible_device_networked.create()
invisible_device_networked.set_device_position(0)
pf_eliminate_vanguard.announce()
${LOWER}.begin_vanguard()
sleep_until(${LOWER}.vanguard_cleared())
pf_eliminate_vanguard.finish()
pf_tower_elevator.announce()
${LOWER}.arm_elevator()
sleep_until(${LOWER}.elevator_used())
${LOWER}.disarm_elevator()
${LOWER}.begin_lift()
sleep_until(${LOWER}.lift_is_up())
pf_tower_elevator.finish()`,
    },
    {
      name: "phase_tower_cross",
      region: "lower_tower",
      short: "ascend the tower, cross the chasm",
      comment: `the ascent; the tower's three skiff triggers are armed from its start and each brings its Vex cloud and Fallen pack (the second the anchor three seconds on), as in the 56578 reference script. Two objectives in the order one run of the live capture shows them: pf_ascend_tower (a goto, active in slice 96 and then 192) and pf_cross_chasm (a goto, active in slice 192). The lower tower's last squad (the major Vandal blade squad) is placed as the first objective starts. The tower's bundle (${TOWER}, served on the entry to slice 192) holds the squads of the chasm, in the order that run shows them: the top front squad with the bridge cloud squad, the top side squad with the neck cloud squad, the top anchor, and the back platform squad with the bend cloud squad. They are placed as the second objective starts (ours: that they belong to the chasm is read from the cloud squads' names). The phase's lower-tower location and its monitor are declared; the monitor's use is not observed.`,
      objectives: ["pf_ascend_tower", "pf_cross_chasm"],
      decls: [["location", "lower_tower"]],
      monitors: ["pm_lower_tower"],
      encs: [TOWER],
      body: `${TOWER}.begin_chasm()
pf_ascend_tower.announce()
sleep_until(pf_ascend_tower.reached())
pf_ascend_tower.finish()
pf_cross_chasm.announce()
sleep_until(pf_cross_chasm.reached())
pf_cross_chasm.finish()`,
    },
    {
      name: "phase_tower_find",
      region: "tower",
      short: "find the boss",
      comment: `the top. One objective, pf_find_boss (a goto), active in slice 192. The boss squad and the end cloud squad (the next the tower's bundle shows change in that run) are placed as it starts (ours); it is done once its trigger has fired (trigger firing is never on the wire).`,
      objectives: ["pf_find_boss"],
      encs: [TOWER],
      body: `pf_find_boss.announce()
sleep_until(pf_find_boss.reached())
pf_find_boss.finish()`,
    },
    {
      name: "phase_tower_kill",
      region: "tower",
      short: "kill the boss",
      comment: `the boss, as the 56578 reference script runs it: three seconds in the boss comes out of his cloud with the servitors and, seven seconds on, his two skiffs' adds and his shanks, and the objective ends two seconds after his health falls under a twentieth (the Awoken take him; the capture performance and the squads standing down are not written). One objective, pf_kill_boss (no trigger of its own), active in slice 192. The tower's remaining squads, in the order one run of the live capture shows them change (the servitors with the boss skiffs, the boss's adds, the top Shanks, the mid Shanks with the mid cloud squad, the captain's reinforcement, the captain with his Vandals, the bottom Shanks), are placed one step at a time, each once the one before is dead (ours: that the steps are sequential is not observed); the objective is done once the boss squad is dead (ours: that this is what it counts is inferred from the row names). The phase's defend-ghost action point is not written. The skiff triggers and the third spawn trigger of the bundle (pt_skiff01 to pt_skiff03, pt_spawn03) are declared; what they gate is not observed.`,
      objectives: ["pf_kill_boss"],
      encs: [TOWER],
      body: `sleep(3)
${TOWER}.begin_boss()
pf_kill_boss.announce()
sleep_until(${TOWER}.boss_is_captured())
sleep(2)
pf_kill_boss.finish()`,
    },
    {
      name: "phase_tower_outro",
      region: "tower",
      short: "the end (inferred last)",
      outro: true,
      comment: `the end of the mission. Inferred: the phase row has no objective and no other row, and nothing observable says what it does; it is placed last because its name says so (the order of the other five is what one run of the live capture shows). The phase waits four seconds (the 56578 reference script) and completes the activity. The lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified; the restored scripts were not read for this folder).`,
      objectives: [],
      body: `sleep(4)  # the 56578 reference script's wait before the last line
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: LOWER,
      id: 0x253d3c66,
      extraDecls: [`${W}_interact pf_tower_elevator`],
      header: `The lower tower: the bundle 0x253d3c66 (slice set 96; no name found for it). The 56578 reference script's: the bottom and entrance Fallen, the major captain and blade vandals and two Vex packs stand on their tasks as the vanguard objective begins; the goblins advance at their volume; at the cloud's volume the sniper and the two shank reinforcements come in and the cloud drops the last Vex pack; the blade vandals go to the front at theirs; the vanguard is dead once the majors and the reinforcements are. The lift: when the console is used the console object comes on, the bridge's lock cage appears, the lift rises and the cage goes. The elevator's controls (pf_tower_elevator, an object with its filter and an import identifier, the same as the elevator objective's listener) are armed while the elevator objective runs and cleared when it ends (ours: the reference reads the objective's completion). Not written: the cloud's seven-second fade, the candy objects, the shield controller's use beyond its device position.`,
      body(e) {
        const O = "obj_lower_tower_m09";
        e.decl("objective", O);
        e.sq("sq_fallen_btm01", "sq_fallen_sniper", "sq_fallen_reinf_left", "sq_fallen_reinf_right", "sq_major_captain", "sq_major_vandal_blade", "sq_fallen_entrance", "sq_vex_btm01", "sq_vex_btm02", "sq_vex_btm03", "sq_cloud");
        e.trig("pt_goblins_advance", "pt_cloud", "pt_blade_vandals");
        e.obj("o_bridge_lock_cage", "o_gravlift_shield_controller");
        e.bools.push("vanguard_done = false", "lift_up = false");
        return `${elevatorControls}

def begin_vanguard():
    sc_lower_tower.wake()
    sc_goblins_advance.wake()
    sc_cloud.wake()
    sc_blade_vandals.wake()
    sc_vanguard.wake()

# the bottom, the entrance and the vanguard stand from the load (here: as the vanguard objective begins)
script sc_lower_tower():
    o_gravlift_shield_controller.create()
    ${onTask(e, O, ["sq_fallen_btm01"], 0xF9F77430)}
    ${onTask(e, O, ["sq_fallen_entrance"], "fallen_entrance")}
    ${onTask(e, O, ["sq_major_vandal_blade"], "anchor_back")}
    ${onTask(e, O, ["sq_major_captain"], "major_captain")}
    ${onTask(e, O, ["sq_vex_btm01"], "harpies_goblins")}
    ${onTask(e, O, ["sq_vex_btm02"], "advance")}

script sc_goblins_advance():
    sleep_until(pt_goblins_advance.is_triggered())
    ${setTask(e, O, "sq_vex_btm02", "goblins")}

# the reinforcements: the sniper and the shanks walk in, the cloud drops the last Vex pack
script sc_cloud():
    sleep_until(pt_cloud.is_triggered())
    ${onTask(e, O, ["sq_fallen_sniper"], 0x3E6545DC)}
    ${onTask(e, O, ["sq_fallen_reinf_left", "sq_fallen_reinf_right", "sq_cloud"], "fallen_btm")}
    ${onTask(e, O, ["sq_vex_btm03"], 0x29F4E622)}

script sc_blade_vandals():
    sleep_until(pt_blade_vandals.is_triggered())
    ${setTask(e, O, "sq_major_vandal_blade", "anchor_front")}

# the vanguard is the majors and the reinforcements, so it can only be dead once the reinforcements are in
script sc_vanguard():
    sleep_until(pt_cloud.is_triggered())
    sleep(1)
    sleep_until(squads_dead([sq_major_captain, sq_major_vandal_blade, sq_fallen_sniper, sq_fallen_reinf_left, sq_fallen_reinf_right], []))
    vanguard_done = true

def vanguard_cleared():
    return vanguard_done

def elevator_used():
    return pf_tower_elevator.used()

# the console is used: it comes on, the cage over the bridge appears, the lift and the shield controller come up and the cage goes
def begin_lift():
    sc_grav_lift.wake()

script sc_grav_lift():
    sleep(2)
    pf_tower_elevator._object.set_device_position(0.1)
    o_bridge_lock_cage.create()
    sleep(3)
    pf_tower_elevator._object.set_device_position(1)
    sleep(2)
    o_bridge_lock_cage.set_device_position(1)
    o_gravlift_shield_controller.set_device_position(1)
    sleep(1)
    o_bridge_lock_cage.delete_object()
    lift_up = true

def lift_is_up():
    return lift_up`;
      },
    },
    {
      bundle: TOWER,
      id: 0x8a595800,
      header: `The tower: the bundle 0x8a595800 (slice set 192; no name found for it). The 56578 reference script's: the two servitors stand on their task from the ascent phase on (the hop-on's invincibility and the warp gates are not written); each of the three skiff volumes brings a Vex cloud with a Fallen pack (the second the anchor three seconds on); the boss phase puts the boss and his cloud in, seven seconds on the boss takes his next task and the servitors theirs and the two boss skiffs bring their adds (eight and seven seconds in), seven seconds after that the shanks come from the end cloud, and the boss is captured once his health is under a twentieth. Not written: the boss's two stages (the temperament changes), the stand-down after the capture, the mid platform's blade vandals' cloud (the reference's thread reads the platform monitor), the skiffs' flights, the captain's squads (never placed in the reference).`,
      body(e) {
        const O = "obj_tower_m09";
        e.decl("objective", O);
        e.trig("pt_skiff01", "pt_skiff02", "pt_skiff03");
        e.sq("sq_top_front01", "sq_top_side01", "sq_back_platform", "sq_top_anchor", "sq_servitor01", "sq_servitor02", "sq_boss", "sq_boss_skiff01", "sq_boss_skiff02", "sq_boss_adds01", "sq_boss_adds02", "sq_shanks_top", "cloud_bridge_squad", "cloud_neck_squad", "cloud_bend_squad", "cloud_end_squad");
        e.member("sq_boss__ultra_captain");
        e.bools.push("boss_captured = false");
        return `def begin_chasm():
    sc_tower.wake()
    sc_skiff01.wake()
    sc_skiff02.wake()
    sc_skiff03.wake()

script sc_tower():
    ${onTask(e, O, ["sq_servitor01", "sq_servitor02"], "servitors")}

script sc_skiff01():
    sleep_until(pt_skiff01.is_triggered())
    cloud_bridge_squad.set_objective(${O})
    cloud_bridge_squad.place()
    ${onTask(e, O, ["sq_top_front01"], "follow")}

# the anchor walks up a few seconds after the cloud's pack
script sc_skiff02():
    sleep_until(pt_skiff02.is_triggered())
    cloud_neck_squad.set_objective(${O})
    cloud_neck_squad.place()
    ${onTask(e, O, ["sq_top_side01"], "boss_adds")}
    sleep(3)
    ${onTask(e, O, ["sq_top_anchor"], "shanks_btm")}

script sc_skiff03():
    sleep_until(pt_skiff03.is_triggered())
    cloud_bend_squad.set_objective(${O})
    cloud_bend_squad.place()
    ${onTask(e, O, ["sq_back_platform"], "top_front")}

# the boss phase: the ultra captain arrives
def begin_boss():
    sc_boss.wake()

script sc_boss():
    cloud_end_squad.set_objective(${O})
    cloud_end_squad.place()
    ${onTask(e, O, ["sq_boss"], 0x7C9DA825)}
    sleep(7)
    ${setTask(e, O, "sq_boss", "boss_health_low")}
    ${setTask(e, O, "sq_servitor01", "boss_back")}
    ${setTask(e, O, "sq_servitor02", "boss_back")}
    ${onTask(e, O, ["sq_boss_skiff01", "sq_boss_skiff02"], "boss_adds")}
    sc_boss_skiff01.wake()
    sc_boss_skiff02.wake()
    sleep(7)
    ${onTask(e, O, ["sq_shanks_top"], 0x3995B69E)}
    # ours: a bound, so a client that never reports his health cannot hold the mission (the reference has none)
    sleep_until_timeout(sq_boss__ultra_captain.get_health_fraction() < 0.05, 900)
    boss_captured = true

script sc_boss_skiff01():
    sleep(8)
    ${onTask(e, O, ["sq_boss_adds01"], "shanks_mid")}

script sc_boss_skiff02():
    sleep(7)
    ${onTask(e, O, ["sq_boss_adds02"], "shanks_mid")}

def boss_is_captured():
    return boss_captured`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("traitor.mjs")) console.log(JSON.stringify(buildBatch7(spec)));
