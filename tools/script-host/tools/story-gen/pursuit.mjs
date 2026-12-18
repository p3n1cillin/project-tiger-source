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
const onTask = (e, list, task, verb = "place") => list.map((q) => `${q}.set_objective(main_objective)\n    ${task === null ? "" : `${q}.set_task("${taskHash(e, task)}")\n    `}${q}.${verb}()`).join("\n    ");
// A step list: a number waits that many seconds, [squads, task, verb?] sends squads to a task (a null task only places them).
const steps = (e, list) => list.map((st) => (typeof st === "number" ? `sleep(${st})` : onTask(e, st[0], st[1], st[2]))).join("\n    ");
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
      comment: `the dock, in the order of the 56578 reference script: the phase's fallen door is created shut (a device position write, as the reference does), reaching Skolas opens it (position 1) and brings up damage Skolas, the dock bundle (${CLIFF}) drops the laser web's two pushers, cues Skolas and has him flee 13.5 s on, and once he is gone the summit goto and kill-summit objectives follow; the last clears when the summit's captain is dead, which opens the laser web (the web's objects are deleted). The Ghost's lines, the music and Skolas's performances are not written (the performance rows are declared only). The cliff skiff comes in at its trigger and drops its squads at the reference's gaps (placed here: the skiff's flight is not written).`,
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
      header: `The baby dock: the bundle 0x6d57825c (slice set 8; no name found for it). The tunnel dregs, the deck's servitor and turret shanks and the spider tank are put on their tasks as the first phase begins; a player at the pool starts two skiff runs (the skiff squad is placed, its flight is not written) that bring dreg pairs and then vandals and a captain; the phase is done once the spider tank is dead. The gaps and the tasks are the 56578 reference script's values. Not written: the deck's change of task when a turret pack loses a shank. The second-wave shank squads of one run of the live capture are not in the reference and are not placed.`,
      body(e) {
        e.bools.push("tank_done = false");
        e.decl("objective", "main_objective");
        const w1 = arr(e, "pool_wave1_dreg_squads");
        const vandals = arr(e, "pool_wave3_vandal_squads");
        const captains = arr(e, "pool_wave3_captain_squads");
        e.sq("pool_spider_tank_squad", "deck_servitor_major_squads", "pool_skiff_squad");
        const garrison = steps(e, [
          [arr(e, "tunnel_dreg_squads"), "tunnel_dreg_task"],
          [["pool_spider_tank_squad"], "pool_spider_tank_task"],
          [["deck_servitor_major_squads[0]"], 0xE94F0FDF],
          [arr(e, "deck_shank_shock_turret_squads"), "deck_shank_shock_turret_task"],
        ]);
        const raids = steps(e, [
          9, [["pool_skiff_squad"], null], 6, [w1.slice(0, 2), "pool_wave1_dreg_task"], 5, [w1.slice(2), "pool_wave1_dreg_task"],
          5, 5.6, 6.3, [vandals.slice(0, 2), "pool_wave3_vandal_task"], 3.9, [vandals.slice(2), "pool_wave3_vandal_task"], 4.3, [[captains[1]], "pool_wave3_captain_task"],
        ]);
        return `def begin_pool():
    pool_garrison.wake()

script pool_garrison():
    ${garrison}
    pool_raids.wake()
    ${dead(["pool_spider_tank_squad"])}
    tank_done = true

# started once a player is at the pool
script pool_raids():
    ${raids}

def pool_cleared():
    return tank_done`;
      },
    },
    {
      bundle: CLIFF,
      id: 0x53a9d3d7,
      header: `The cliff: the bundle 0x53a9d3d7 (slice set 48; no name found for it). As the dock phase begins Skolas, the flat's dregs, the cliff snipers, the summit's vandals and captain are put on their tasks and the laser web is made; the cliff's exploders and skiff run come out at their own triggers; finding Skolas takes the web's pushers away and starts his exit; killing the summit's captain opens the web. Tasks, gaps and order are the 56578 reference script's values. Skolas's flee performance is declared and not driven (its verbs are not in the rows).`,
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
        const dregs = arr(e, "cliff_dreg_squads");
        e.sq("skolas_squad", "cliff_skiff_squad", "summit_captain_major_squads");
        const garrison = steps(e, [
          [["skolas_squad"], null],
          [arr(e, "flat_dreg_squads"), "flat_dreg_task"],
          [arr(e, "cliff_shank_sniper_squads"), "cliff_shank_sniper_task"],
          [arr(e, "summit_vandal_squads"), "summit_vandal_task"],
          [["summit_captain_major_squads[0]"], "summit_captain_major_task"],
        ]);
        const skiffRun = steps(e, [
          [["cliff_skiff_squad"], null], 4.2, [[dregs[0]], "cliff_dreg_task"], 5.2, [arr(e, "cliff_servitor_squads"), "cliff_servitor_task"],
          3.8, [[dregs[1]], "cliff_dreg_task"], 5.2, [[dregs[2]], "cliff_dreg_task"],
        ]);
        const exploders = steps(e, [[arr(e, "cliff_shank_exploder_squads"), "cliff_shank_exploder_task"]]);
        return `def begin_dock():
    dock_garrison.wake()
    exploder_gate.wake()
    skiff_gate.wake()

script dock_garrison():
    laserweb_object.create()
${web.slice(1).map((o) => `    ${o}.create()`).join("\n")}
    ${garrison}
    ${dead(["summit_captain_major_squads[0]"])}
    laserweb_object.set_device_position(1)
${web.slice(1).map((o) => `    ${o}.delete_object()`).join("\n")}
    summit_clear = true

# Skolas has been found
def begin_skolas():
    skolas_exit.wake()

script skolas_exit():
    laserweb_pusher_1_object.delete_object()
    laserweb_pusher_2_object.delete_object()
    sleep(13.5)
    ${dead(["skolas_squad"])}
    skolas_gone = true

script exploder_gate():
    sleep_until(cliff_shank_exploder_player_trigger.is_triggered())
    ${exploders}

script skiff_gate():
    sleep_until(cliff_skiff_player_trigger.is_triggered())
    ${skiffRun}

def skolas_fled():
    return skolas_gone

def summit_cleared():
    return summit_clear`;
      },
    },
    {
      bundle: DEN,
      id: 0xa4930efa,
      header: `The thieves' den: the bundle 0xa4930efa (slice set 184; no name found for it). The mesa's captain and dregs are put on their tasks from the ledge phase on; Skolas, the ledge skiff and the ledge dreg come in at the intro trigger; once the mesa's captain is dead the pit comes in three rounds two seconds apart, each when the one before is dead, the squads that fought an earlier round brought back on their tasks. Tasks, gaps and order are the 56578 reference script's values. Not written: the flee performance, the skiff's holds and exits, the pit's push (a task change when a round is down to four), the announcement audio.`,
      body(e) {
        e.trig("intro_spawn_player_trigger:intro_spawn_trigger_volume");
        e.bools.push("pit_done = false", "mesa_done = false");
        e.decl("objective", "main_objective");
        e.sq("skolas_squad", "ledge_skiff_squad", "mesa_captain_spear_squad");
        const A = (b) => arr(e, b);
        const dregsP = A("pit_dreg_squads");
        const majors = A("pit_captain_major_squads");
        const servitor = A("pit_servitor_major_squads");
        const round1 = [...A("pit_shank_sniper_squads"), ...dregsP, ...A("pit_vandal_squads"), ...A("pit_captain_blade_squads"), ...majors];
        const round2 = [...A("pit_shank_exploder_squads"), ...dregsP, ...A("pit_vandal_stealth_squads"), ...servitor, ...majors];
        const round3 = [...A("pit_shank_turret_squads"), ...dregsP, ...A("pit_vandal_major_squads"), ...servitor, ...majors, ...A("pit_captain_spear_squads")];
        const rounds = [
          steps(e, [[[...A("pit_shank_sniper_squads"), ...dregsP, ...A("pit_vandal_squads")], "pit_fodder_task"], [A("pit_captain_blade_squads"), "pit_melee_task"], [majors, "pit_anchor_task"]]),
          steps(e, [[A("pit_shank_exploder_squads"), "pit_melee_task"], [dregsP, "pit_fodder_task", "respawn"], [A("pit_vandal_stealth_squads"), "pit_melee_task"], [servitor, "pit_anchor_task"], [majors, "pit_anchor_task", "respawn"]]),
          steps(e, [[[...A("pit_shank_turret_squads"), ...A("pit_vandal_major_squads")], "pit_fodder_task"], [dregsP, "pit_fodder_task", "respawn"], [[...servitor, ...majors], "pit_anchor_task", "respawn"], [A("pit_captain_spear_squads"), "pit_anchor_task"]]),
        ];
        const garrison = steps(e, [[["mesa_captain_spear_squad"], "mesa_captain_spear_task"], [A("mesa_dreg_squads"), "mesa_dreg_task"]]);
        const arrival = steps(e, [[["skolas_squad"], "skolas_task"], [["ledge_skiff_squad"], null], [A("ledge_dreg_squads"), "ledge_dreg_task"]]);
        return `def begin_den():
    den_garrison.wake()
    ledge_arrival.wake()
    pit_rounds.wake()

script den_garrison():
    ${garrison}

# whoever comes in over the ledge meets Skolas
script ledge_arrival():
    sleep_until(intro_spawn_player_trigger.is_triggered())
    ${arrival}

# the pit opens when the mesa's captain is dead
script pit_rounds():
    ${dead(["mesa_captain_spear_squad"])}
    mesa_done = true
    sleep(2)
    ${rounds[0]}
    ${dead(round1)}
    sleep(2)
    ${rounds[1]}
    ${dead(round2)}
    sleep(2)
    ${rounds[2]}
    ${dead(round3)}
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
