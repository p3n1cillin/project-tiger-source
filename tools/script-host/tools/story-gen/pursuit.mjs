// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { fnv1 } from "../strike-gen/h.mjs";
import { buildBatch7 } from "./batch7_common.mjs";

export const W = "mission_pursuit";
// The regions are slice sets' own names (baby_dock 8, dock 48, thieves_den 184). No name was found for the mission's three encounter
// bundles: each is a file named for its group id (ours).
const START = "baby_dock";
const POOL = "bundle_6d57825c";
const CLIFF = "bundle_53a9d3d7";
const DEN = "bundle_a4930efa";

// The task a squad is sent to is the FNV-1 of the 56578 reference script's task name (or its literal hash); it must be a task of the
// bundle's objective. The squads of an array take the array's task.
const hex = (h) => `0x${(h >>> 0).toString(16).toUpperCase().padStart(8, "0")}`;
function taskHash(e, name) {
  const h = typeof name === "number" ? name : fnv1(name);
  const obj = e.rows.rows.find((r) => r.typeId === 3 && r.name === "main_objective");
  if (!obj?.tasks?.some((t) => (t.name >>> 0) === (h >>> 0))) throw new Error(`${e.bundle}: ${name} is not a task of main_objective`);
  return hex(h);
}
const arr = (e, base) => {
  e.sq(base);
  return Array.from({ length: e.rows.arrays.get(base) }, (_, i) => `${base}[${i}]`);
};
// "place_on_task" lines for a list of squads, each against the bundle's objective first
const onTask = (e, list, task, verb = "place") => list.map((q) => `${q}.set_objective(main_objective)\n    ${q}.set_task("${taskHash(e, task)}")\n    ${q}.${verb}()`).join("\n    ");
const dead = (list) => `sleep_until(squads_dead([${list.join(", ")}], []))`;

const G = (o) => `${o}.announce()\nsleep_until(${o}.reached())\n${o}.finish()`;

export const spec = {
  world: W,
  phaseBundle: W,
  start: [START, "phase_baby_dock_main"],
  pad: 24,
  encountersComment: `The encounters are the mission's own bundles; none has a name found, so each is a file named for its group id. Which phase and objective a squad belongs to is ours; that one run of the live capture serves it, and in which order, is capture (see the README). The bundles of the slices that run does not visit are not used.`,
  rootComment: `A Kell Rising (world ${W}; activity 214 and the activities that name the same world). The root starts nothing of its own: it declares the five phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order; the order here is the one that run shows the phases' objectives in, and the last phase (thieves_den_end) is inferred. The mission's dialogue and music sequences, its cinematics and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: baby_dock is slice set 8, dock 48 and thieves_den 184). One run of the live capture (Xbox 360, build 51539; label capture) shows the party start in slice 8 and move 8, 48, 184. A phase's region here is the slice its first objective is served in: the first two phases in baby_dock, the ledge phase in dock and the last two in thieves_den. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "phase_baby_dock_main",
      region: START,
      short: "pike, pool, kill the tank (the start)",
      comment: `the start, so once the party is ready the activity goes live here. Three objectives in the order one run of the live capture shows them, all active in the start slice: pike_trigger_volume_objective and pool_trigger_volume_objective (goto objectives: each is done once its own trigger has fired; trigger firing is never on the wire) and kill_tank_generic_objective. The baby dock's bundle (${POOL}, served on the entry to slice 8) holds the fight: the squads in the order that run shows them change (the pool skiff, the two first-wave Dreg pairs, the two second-wave Shank pairs, the deck servitor and the two deck Shanks) are placed one step at a time as the kill-tank objective starts, each step once the one before is dead (ours: that the steps are sequential, and that this is what the objective counts, is not observed; the spider tank squad, the tunnel Dregs and the third pool wave never change in that run and are not written). The phase's other rows (the dialogue and music sequences, the block, tank, cove and baby-exit volumes, the nav points) are not written.`,
      objectives: ["pike_trigger_volume_objective", "pool_trigger_volume_objective", "kill_tank_generic_objective"],
      encs: [POOL],
      body: `${READY}
${G("pike_trigger_volume_objective")}
${G("pool_trigger_volume_objective")}
kill_tank_generic_objective.announce()
${POOL}.begin_pool()
sleep_until(${POOL}.pool_cleared())
kill_tank_generic_objective.finish()`,
    },
    {
      name: "phase_dock_main",
      region: START,
      short: "Skolas, the summit",
      comment: `the dock, in the order of the 56578 reference script: the phase's fallen door is created shut (a device position write, as the reference does), reaching Skolas opens it (position 1) and brings up damage Skolas, the dock encounter's Skolas thread (${CLIFF}) drops the laser web's two pushers, cues Skolas and has him flee 13.5 s on, and once he is gone the summit goto and kill-summit objectives follow; the last clears when the summit's captain is dead, which opens the laser web (the web's objects are deleted). The Ghost's lines, the music and Skolas's performances are not written (the performance rows are declared only). The cliff skiff comes in at its trigger and drops its squads at the reference's gaps (placed here: the skiff's flight is not written).`,
      objectives: ["skolas_trigger_volume_objective", "damage_skolas_generic_objective", "summit_trigger_volume_objective", "kill_summit_generic_objective"],
      decls: [["object", "fallen_door_object"]],
      encs: [CLIFF],
      body: `fallen_door_object.create()
${CLIFF}.begin_dock()
skolas_trigger_volume_objective.announce()
sleep_until(skolas_trigger_volume_objective.reached())
skolas_trigger_volume_objective.finish()
fallen_door_object.set_device_position(1)
damage_skolas_generic_objective.announce()
${CLIFF}.begin_skolas()
sleep_until(${CLIFF}.skolas_fled())
damage_skolas_generic_objective.finish()
${G("summit_trigger_volume_objective")}
kill_summit_generic_objective.announce()
sleep_until(${CLIFF}.summit_cleared())
kill_summit_generic_objective.finish()`,
    },
    {
      name: "phase_thieves_den_main",
      region: "dock",
      short: "the ledge, Skolas flees",
      comment: `the ledge. One objective, ledge_trigger_volume_objective (a goto), active in slice 48 and then 184. The den's bundle (${DEN}, served on the entry to slice 184) holds the ledge squads, in the order that run shows them: Skolas's squad, the ledge skiff and the first ledge Dreg. They are placed once the bundle's intro-spawn trigger has fired (inferred from the row name); the phase waits for the skiff and the Dreg to be dead (ours), then for the bundle's ledge trigger and Skolas's flee trigger (inferred from the row names; trigger firing is never on the wire). Skolas's squad is not waited on: Skolas flees (inferred from the trigger's name). The flee performance and the skiff's entry and exit points are not written.`,
      objectives: ["ledge_trigger_volume_objective"],
      encs: [DEN],
      body: `${DEN}.begin_den()
${G("ledge_trigger_volume_objective")}
`,
    },
    {
      name: "phase_thieves_den_boss",
      region: "thieves_den",
      short: "kill the mesa, kill the pit",
      comment: `the den. Two objectives, kill_mesa_generic_objective and kill_pit_generic_objective. One run of the live capture shows both active together in slice 184 and both staying active until the activity completes, the mesa first; here they run one after the other (sequential, in that order: ours; the overlap is not written). The den's bundle holds their squads. The mesa objective places the mesa captain and the two mesa Dregs and is done once they are dead (ours). The pit objective places the pit's three waves in the order that run shows them (the sniper, Dreg, Vandal and captain squads; then the exploder Shanks, the stealth Vandal and the servitor; then the turret Shanks, the major Vandals and the spear captain), each wave once the one before is dead (ours). In that run the pit's squads change before the mesa's; here the mesa's come first, following the objective order (open: which squads each objective counts is ours). The den trigger volume of the phase and its nav points are not written.`,
      objectives: ["kill_mesa_generic_objective", "kill_pit_generic_objective"],
      encs: [DEN],
      body: `kill_mesa_generic_objective.announce()
sleep_until(${DEN}.mesa_cleared())
kill_mesa_generic_objective.finish()
kill_pit_generic_objective.announce()
sleep_until(${DEN}.pit_cleared())
kill_pit_generic_objective.finish()`,
    },
    {
      name: "phase_thieves_den_end",
      region: "thieves_den",
      short: "the end (inferred last)",
      outro: true,
      comment: `the end of the mission. Inferred: the phase row has no objective and no other row, and nothing observable says what it does; it is placed last because its name says so (the order of the other four is what one run of the live capture shows). The phase waits five seconds (the 56578 reference script) and completes the activity. The lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified; the restored scripts were not read for this folder).`,
      objectives: [],
      body: `sleep(5)  # the 56578 reference script's wait before the last line
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: POOL,
      id: 0x6d57825c,
      header: `The baby dock: the bundle 0x6d57825c (slice set 8; no name found for it). The 56578 reference script's: the tunnel dregs, the deck's servitor and shock turret shanks and the spider tank stand on their tasks as the first phase begins (the reference: from the dock's load); a player at the pool wakes the skiff's two runs (the skiff's squad is placed, its flight is not written): the first drops two dreg pairs five seconds apart, the second the vandals and a captain at the reference's gaps; the phase is done once the spider tank is dead. The deck's change of task when a turret pack loses a shank is not written (the reference's thread needs the shock turret's member count). The second-wave shank squads one run of the live capture showed are not in the reference script and are not placed.`,
      body(e) {
        e.bools.push("tank_done = false");
        e.decl("objective", "main_objective");
        const tunnel = arr(e, "tunnel_dreg_squads");
        const turrets = arr(e, "deck_shank_shock_turret_squads");
        const w1 = arr(e, "pool_wave1_dreg_squads");
        const vandals = arr(e, "pool_wave3_vandal_squads");
        const captains = arr(e, "pool_wave3_captain_squads");
        e.sq("pool_spider_tank_squad", "deck_servitor_major_squads", "pool_skiff_squad");
        return `def begin_pool():
    sc_baby_dock.wake()

script sc_baby_dock():
    ${onTask(e, tunnel, "tunnel_dreg_task")}
    ${onTask(e, ["pool_spider_tank_squad"], "pool_spider_tank_task")}
    ${onTask(e, ["deck_servitor_major_squads[0]"], 0xE94F0FDF)}
    ${onTask(e, turrets, "deck_shank_shock_turret_task")}
    sc_pool.wake()
    ${dead(["pool_spider_tank_squad"])}
    tank_done = true

# the player is at the pool: the skiff comes in ten seconds on
script sc_pool():
    sleep(9)
    pool_skiff_squad.set_objective(main_objective)
    pool_skiff_squad.place()
    sleep(6)
    ${onTask(e, w1.slice(0, 2), "pool_wave1_dreg_task")}
    sleep(5)
    ${onTask(e, w1.slice(2), "pool_wave1_dreg_task")}
    sleep(5)
    sleep(5.6)
    sleep(6.3)
    ${onTask(e, vandals.slice(0, 2), "pool_wave3_vandal_task")}
    sleep(3.9)
    ${onTask(e, vandals.slice(2), "pool_wave3_vandal_task")}
    sleep(4.3)
    ${onTask(e, [captains[1]], "pool_wave3_captain_task")}

def pool_cleared():
    return tank_done`;
      },
    },
    {
      bundle: CLIFF,
      id: 0x53a9d3d7,
      header: `The cliff: the bundle 0x53a9d3d7 (slice set 48; no name found for it). The 56578 reference script's: as the dock phase begins Skolas, the flat's dregs, the cliff's shank snipers and exploders (the exploders come out at their trigger) and the summit's vandals and captain stand on their tasks and the laser web is created; when Skolas is found the web's two pushers are deleted, he is cued three seconds on and flees ten and a half seconds after that; the cliff skiff comes in at its trigger and drops the cliff's dregs and servitors at the reference's gaps (placed here: the skiff's flight is not written); the web opens, its objects deleted, once the summit's captain is dead. Skolas's flee performance is declared and not driven (its verbs are not in the rows).`,
      body(e) {
        e.trig(
          "cliff_shank_exploder_player_trigger:cliff_shank_exploder_trigger_volume",
          "cliff_skiff_player_trigger:cliff_skiff_trigger_volume"
        );
        e.decl("performance", "skolas_flee_performance");
        e.bools.push("skolas_gone = false", "summit_clear = false");
        e.decl("objective", "main_objective");
        const web = ["laserweb_object", "laserweb_pusher_1_object", "laserweb_pusher_2_object", ...[1, 2, 3, 4, 5, 6].map((n) => `laserweb_nutblock_${n}_object`)];
        e.obj(...web);
        const flat = arr(e, "flat_dreg_squads");
        const exploders = arr(e, "cliff_shank_exploder_squads");
        const snipers = arr(e, "cliff_shank_sniper_squads");
        const dregs = arr(e, "cliff_dreg_squads");
        const servitors = arr(e, "cliff_servitor_squads");
        const vandals = arr(e, "summit_vandal_squads");
        e.sq("skolas_squad", "cliff_skiff_squad", "summit_captain_major_squads");
        return `def begin_dock():
    sc_dock.wake()
    sc_cliff_exploders.wake()
    sc_cliff_skiff.wake()

script sc_dock():
    skolas_squad.set_objective(main_objective)
    skolas_squad.place()
    laserweb_object.create()
${web.slice(1).map((o) => `    ${o}.create()`).join("\n")}
    ${onTask(e, flat, "flat_dreg_task")}
    ${onTask(e, snipers, "cliff_shank_sniper_task")}
    ${onTask(e, vandals, "summit_vandal_task")}
    ${onTask(e, ["summit_captain_major_squads[0]"], "summit_captain_major_task")}
    ${dead(["summit_captain_major_squads[0]"])}
    laserweb_object.set_device_position(1)
${web.slice(1).map((o) => `    ${o}.delete_object()`).join("\n")}
    summit_clear = true

# the player has found Skolas
def begin_skolas():
    sc_skolas.wake()

script sc_skolas():
    laserweb_pusher_1_object.delete_object()
    laserweb_pusher_2_object.delete_object()
    sleep(3)
    sleep(10.5)
    ${dead(["skolas_squad"])}
    skolas_gone = true

script sc_cliff_exploders():
    sleep_until(cliff_shank_exploder_player_trigger.is_triggered())
    ${onTask(e, exploders, "cliff_shank_exploder_task")}

# the cliff skiff drops a squad every four or five seconds
script sc_cliff_skiff():
    sleep_until(cliff_skiff_player_trigger.is_triggered())
    cliff_skiff_squad.set_objective(main_objective)
    cliff_skiff_squad.place()
    sleep(4.2)
    ${onTask(e, [dregs[0]], "cliff_dreg_task")}
    sleep(5.2)
    ${onTask(e, servitors, "cliff_servitor_task")}
    sleep(3.8)
    ${onTask(e, [dregs[1]], "cliff_dreg_task")}
    sleep(5.2)
    ${onTask(e, [dregs[2]], "cliff_dreg_task")}

def skolas_fled():
    return skolas_gone

def summit_cleared():
    return summit_clear`;
      },
    },
    {
      bundle: DEN,
      id: 0xa4930efa,
      header: `The thieves' den: the bundle 0xa4930efa (slice set 184; no name found for it). The 56578 reference script's: the mesa's spear captain and dregs stand on their tasks from the ledge phase on; as a player comes in over the ledge Skolas, the ledge skiff and the ledge dreg are placed; once the mesa's captain is dead the pit's three waves come two seconds apart, each once the one before is dead, the squads that fought an earlier wave placed again on their tasks; the pit is clear once the third is. Not written: the flee performance, the skiff's holds and exits, the pit's push (a task change when a wave is down to four), the wave announcement audio.`,
      body(e) {
        e.trig("intro_spawn_player_trigger:intro_spawn_trigger_volume");
        e.bools.push("pit_done = false", "mesa_done = false");
        e.decl("objective", "main_objective");
        e.sq("skolas_squad", "ledge_skiff_squad", "mesa_captain_spear_squad");
        const mesa = arr(e, "mesa_dreg_squads");
        const ledge = arr(e, "ledge_dreg_squads");
        const A = (b) => arr(e, b);
        const w1 = [...A("pit_shank_sniper_squads"), ...A("pit_dreg_squads"), ...A("pit_vandal_squads")];
        const w1b = A("pit_captain_blade_squads");
        const majors = A("pit_captain_major_squads");
        const w2 = [...A("pit_shank_exploder_squads"), ...A("pit_vandal_stealth_squads")];
        const dregsP = A("pit_dreg_squads");
        const servitor = A("pit_servitor_major_squads");
        const w3 = [...A("pit_shank_turret_squads"), ...A("pit_vandal_major_squads")];
        const spear = A("pit_captain_spear_squads");
        const wave1 = [...w1, ...w1b, ...majors];
        const wave2 = [...A("pit_shank_exploder_squads"), ...dregsP, ...A("pit_vandal_stealth_squads"), ...servitor, ...majors];
        const wave3 = [...A("pit_shank_turret_squads"), ...dregsP, ...A("pit_vandal_major_squads"), ...servitor, ...majors, ...spear];
        return `# the mesa holds from the den's load (here: from the ledge phase)
def begin_den():
    sc_den.wake()
    sc_ledge.wake()
    sc_pit.wake()

script sc_den():
    ${onTask(e, ["mesa_captain_spear_squad"], "mesa_captain_spear_task")}
    ${onTask(e, mesa, "mesa_dreg_task")}

# Skolas on the ledge, as a player comes in over it
script sc_ledge():
    sleep_until(intro_spawn_player_trigger.is_triggered())
    ${onTask(e, ["skolas_squad"], "skolas_task")}
    ledge_skiff_squad.set_objective(main_objective)
    ledge_skiff_squad.place()
    ${onTask(e, ledge, "ledge_dreg_task")}

# the pit, once the mesa's captain is dead
script sc_pit():
    ${dead(["mesa_captain_spear_squad"])}
    mesa_done = true
    sleep(2)
    ${onTask(e, w1, "pit_fodder_task")}
    ${onTask(e, w1b, "pit_melee_task")}
    ${onTask(e, majors, "pit_anchor_task")}
    ${dead(wave1)}
    sleep(2)
    ${onTask(e, A("pit_shank_exploder_squads"), "pit_melee_task")}
    ${onTask(e, dregsP, "pit_fodder_task", "respawn")}
    ${onTask(e, A("pit_vandal_stealth_squads"), "pit_melee_task")}
    ${onTask(e, servitor, "pit_anchor_task")}
    ${onTask(e, majors, "pit_anchor_task", "respawn")}
    ${dead(wave2)}
    sleep(2)
    ${onTask(e, [...A("pit_shank_turret_squads"), ...A("pit_vandal_major_squads")], "pit_fodder_task")}
    ${onTask(e, dregsP, "pit_fodder_task", "respawn")}
    ${onTask(e, [...servitor, ...majors], "pit_anchor_task", "respawn")}
    ${onTask(e, spear, "pit_anchor_task")}
    ${dead(wave3)}
    pit_done = true

def mesa_cleared():
    return mesa_done

def pit_cleared():
    return pit_done`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("pursuit.mjs")) console.log(JSON.stringify(buildBatch7(spec)));
