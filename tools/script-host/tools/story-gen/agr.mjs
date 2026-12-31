// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { readFileSync } from "node:fs";
import { HDR, comment } from "../strike-gen/lib.mjs";
import { READY } from "../strike-gen/build.mjs";
import { taskHash } from "./ref_flow.mjs";
import { CUTSCENE_CLASS, buildBatch10 } from "./batch10_common.mjs";

// Share the 56578 actor/animation assignments with the hand-played lists.
function lightSequence(e) {
  const data = readFileSync(new URL("../../../../ps4/fixtures/56578/mission/agr-nests.tsv", import.meta.url), "utf8");
  const place = [], remove = [], events = new Map();
  for (const line of data.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#")) continue;
    const [id, , name, action, delay] = line.split("\t");
    const actor = `sq_fallen_nest${Number(id) < 86 ? 1 : 2}__${name}`;
    e.decl("squad_member", actor);
    e.decl("performance", name);
    place.push(`    ${actor}.place()`, `    ${name}.start_performance("${action}")`);
    remove.push(`    ${actor}.remove()`);
    const t = Number(delay);
    if (!events.has(t)) events.set(t, []);
    events.get(t).push(`        ${name}.cue_performance("begin_action")`);
  }
  // Place the actor in a separate update before issuing its first action.
  events.set(1, ['        nux_ghost.start_performance("0x9B1D6A71")']);
  events.get(21).push('        nux_ghost.cue_performance("0x7A3E66D9")');
  const release = [];
  let previous = 0;
  for (const t of [...events.keys()].sort((a, b) => a - b)) {
    release.push(`    sleep(${t - previous})`, "    if not rifle_taken:", ...events.get(t));
    previous = t;
  }
  return { place: place.join("\n"), release: release.join("\n"), remove: remove.join("\n") };
}

export const W = "act_cosmo_m0_highway";
// No name was found for the mission's five encounter bundles: each is a file named for its group id (ours).
const PIGEONS = "bundle_ecf574b5"; // slice 112 (highway)
const BREACH = "bundle_fc0e45a3"; // slice 24 (breach)
const GRAVEYARD = "bundle_9243dffb"; // slice 96 (graveyard)
const HANGAR = "bundle_062dd95d"; // slice 104 (hangar)
const LINES = "bundle_3c2f5ed5"; // the dialogue bundle
// The Ghost's lines inside the Wall, each with the seconds after the one before it. The gaps 10, 15 and 5 s (o2_40 to o2_80) follow
// the order tried on 01.24 (missions/a_guardian_rises.json); the others are open values, ours.
const GHOST_LINES = [["10", 0], ["20", 6], ["40", 8], ["50", 10], ["70", 15], ["80", 5], ["90", 8]];

const PIGEON_NAMES = Array.from({ length: 22 }, (_, i) => `pigeon_${i + 1}`);

// The mission's placement keeps its object in a row <name>._object (our name for the class).
const PLACEMENT = `${HDR.trim()}
#
# es\\${W}\\${W}_placement.esu
#
${comment("A placement as the bundle keeps it (row <name>._object): the one object the script creates. Our name for the class.")}

object _object

def place():
    _object.create()
`;

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["highway", "cosmo_m0_phase00_highway_intro"],
  pad: 32,
  extraClasses: [[`${W}_cutscene`, CUTSCENE_CLASS(W)], [`${W}_placement`, PLACEMENT]],
  encountersComment: `The encounters are the mission's own bundles; none has a name found, so each is a file named for its group id. Which phase and objective a squad belongs to is ours; that one run of the live capture (Xbox 360, build 51539) serves it, and in which order, is from that run of the live capture (Xbox 360, build 51539) (see the README). Of the dialogue and music bundle (0x3c2f5ed5) only the Ghost's lines inside the Wall are played; the other slice bundles (public or shared with other worlds) are not written.`,
  rootComment: `A Guardian Rises (world ${W}; activity 164 and the activities that name the same world). The root starts nothing of its own: it declares the seven phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the place of the intro and the outro phase is inferred; the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. Of the mission's dialogue and music sequences only the Ghost's lines inside the Wall are played; its cinematics (but the outro's) and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: highway is slice sets 112 and 113, which share one hash, breach is slice set 24, graveyard 96 and hangar 104 and 105, which share one hash). One run of the live capture (Xbox 360, build 51539; label capture) shows the party enter slice 113 first and then move 112, 24, 96, 104, 105 (the completion). A phase's region here is the slice its first objective is served in: the first two phases in highway, the walk to the graveyard in breach (24), the graveyard phase in graveyard (96) and the hangar phases in hangar (104). The live capture (Xbox 360, build 51539) is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "cosmo_m0_phase00_highway_intro",
      region: "highway",
      short: "the intro (the start, inferred)",
      comment: `the start (inferred: the phase holds only cinematic rows and a static skeleton object and its name says intro), so once the party is ready the activity goes live here and the phase ends at once. Its two cinematics (pf_104_res and pf_104_res_fp) are not written: that run does not show them and cinematic playback is not observable (open).`,
      objectives: [],
      body: READY,
    },
    {
      name: "cosmo_m0_phase00_highway",
      region: "highway",
      short: "the first objective",
      comment: `the highway. One objective, obj_m0_phase00_m1 (a volume with its own trigger), the first objective one run of the live capture (Xbox 360, build 51539) shows, active from the move to slice 112: that it is done when its trigger has fired is inferred from the row names; trigger firing is never on the wire, so in game this wait would stall if the trigger never fires. The 22 pigeon objects of the highway bundle (${PIGEONS}, served on the entry to slice 112) are created as it starts (that run shows them change at the entry; which objective they belong to is ours). The phase's two a-b triggers (pt_ab and pt_ab_1, with volumes) are declared and not waited on; its wall monitor is not written.`,
      objectives: ["obj_m0_phase00_m1"],
      trigs: ["pt_ab", "pt_ab_1"],
      encs: [PIGEONS],
      body: `obj_m0_phase00_m1.announce()
${PIGEONS}.arm_pigeons()
sleep_until(obj_m0_phase00_m1.reached())
obj_m0_phase00_m1.finish()`,
    },
    {
      name: "cosmo_m0_phase01_breach",
      region: "highway",
      short: "investigate the wall, the weapon",
      comment: `the wall and the weapon. Two objectives in the order one run of the live capture (Xbox 360, build 51539) shows them: obj_investigate_wall (a volume with its own trigger; active in slice 112 and still active as the party enters slice 24) and obj_get_weapon (announced in that run and never shown active: scripted as announced and then done, ours; whether it went active is open). The first is done when its trigger has fired (inferred; in game this wait would stall if the trigger never fires). The weapon object (o_weapon) is created with the second (that run shows it change as the objective is announced). When the first is done the Ghost's lines inside the Wall start (bundle 0x3c2f5ed5), one after the other in their own script, not waited on (ours). The gating trigger group is switched as a recording does it; the phase's weapon-cinematic trigger, its gating trigger and the cinematic itself are not written.`,
      objectives: ["obj_investigate_wall", "obj_get_weapon"],
      decls: [["object", "o_weapon"]],
      encs: [LINES, BREACH],
      body: `obj_investigate_wall.announce()
sleep_until(obj_investigate_wall.reached())
obj_investigate_wall.finish()
${LINES}.ghost_lines()
${BREACH}.watch_lights()
obj_get_weapon.announce()
o_weapon.create()
sleep_until(obj_get_weapon.reached())
${BREACH}.finish_light()
o_weapon.delete_object()
obj_get_weapon.finish()`,
    },
    {
      name: "cosmo_m0_phase01b_breach",
      region: "breach",
      short: "through the breach to the graveyard",
      comment: `the breach. One objective, obj_goto_graveyard (a volume with its own trigger), active in slice 24 and in 96 in that run: done when its trigger has fired (inferred; in game this wait would stall if the trigger never fires). The breach bundle (${BREACH}, served on the entry to slice 24) places its 16 squads that one run of the live capture (Xbox 360, build 51539) shows change while this objective is active, in the order that run shows them (the first Vandal, the bounce-down, wall, drop-down, floor and garage squads, among them), one after the other, not waited on (ours: which objective they belong to is read from when that run shows them change).`,
      objectives: ["obj_goto_graveyard"],
      encs: [BREACH, GRAVEYARD],
      body: `obj_goto_graveyard.announce()
${BREACH}.arm_chest()
${BREACH}.begin_breach()
sleep_until(obj_goto_graveyard.reached() or ${GRAVEYARD}.entered())
obj_goto_graveyard.finish()`,
    },
    {
      name: "cosmo_m0_phase02_graveyard",
      region: "graveyard",
      short: "the graveyard",
      comment: `the graveyard. One objective, obj_m0_m04 (no trigger of its own), active in slice 96. The graveyard bundle (${GRAVEYARD}, served on the entry to slice 96) places its six squads that one run of the live capture (Xbox 360, build 51539) shows change (the first drop, the sniper, the second drop and its b squad, the upgrade squad and the exit shanks), in that order, as the objective starts (ours: that the steps are sequential is not observed); the objective is done once they are dead (ours: what counts is not observed). The phase's backup trigger (pt_obj_backup_adv) is declared and not waited on; its object row and nav point are not written.`,
      objectives: ["obj_m0_m04"],
      trigs: ["pt_obj_backup_adv"],
      encs: [GRAVEYARD],
      body: `obj_m0_m04.announce()
${GRAVEYARD}.begin_graveyard()
sleep_until(${GRAVEYARD}.crossed() or pt_obj_backup_adv.is_triggered())
obj_m0_m04.finish()`,
    },
    {
      name: "cosmo_m0_phase03_hangar",
      region: "hangar",
      short: "the hangar",
      comment: `the hangar. Two objectives in the order one run of the live capture (Xbox 360, build 51539) shows them: obj_m0_m04a (a volume with its own trigger) and obj_m0_m04b (no trigger of its own), active in slice 104. The first is done when its trigger has fired (inferred; in game this wait would stall if the trigger never fires). The hangar bundle (${HANGAR}, served on the entry to slice 104) places the mission's placement object (obj_placement_m0_m05) and the gating squad and the three playership squads with the first (that run shows them change while it is active), and the two hangar Fallen squads with the second, which is done once they are dead (ours: what counts is not observed). The phase's go-to-the-hangar objective is never served in that run and is not scripted (open); its action point and the other rows are not written.`,
      objectives: ["obj_m0_m04a", "obj_m0_m04b"],
      encs: [HANGAR],
      body: `obj_m0_m04a.announce()
${HANGAR}.begin_gating()
sleep_until_timeout(obj_m0_m04a.reached() or ${HANGAR}.in_room(), 180)  # ours: the waypoint is outside this volume
obj_m0_m04a.finish()
obj_m0_m04b.announce()
${HANGAR}.begin_fallen()
sleep_until(${HANGAR}.fallen_cleared())
obj_m0_m04b.finish()
${HANGAR}.put_ship_away()  # ours: the film brings its own`,
    },
    {
      name: "cosmo_m0_phase04_outro",
      region: "hangar",
      short: "the outro cinematic (inferred last)",
      outro: true,
      comment: `the end of the mission. One run of the live capture (Xbox 360, build 51539) shows the party move to slice 105 after the last objective and the activity complete a second later; the phase that holds the cinematic pf_105_cto is placed last for that reason and its name (inferred). The hangar bundle's two initial squads (that run shows them change on the entry to slice 105) are placed as the phase starts. The activity is completed, then the cinematic plays; the lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified). What the cinematic shows is not written; playback is not observable.`,
      objectives: [],
      instances: [[`${W}_cutscene`, "pf_105_cto"]],
      body: `set_activity_complete()
pf_105_cto.play()
sleep_until(pf_105_cto.done())`,
    },
  ],
  encounters: [
    {
      bundle: LINES,
      id: 0x3c2f5ed5,
      header: `The dialogue and music bundle 0x3c2f5ed5 (no name found for it). Written: the Ghost's lines inside the Wall, seq_d_o2_10 to o2_90 (not o2_30, o2_35, o2_36, o2_60 or o2_95). No run of the live capture (Xbox 360, build 51539) is behind the moment they start or the gaps between them: both are ours.`,
      body(e) {
        const play = GHOST_LINES.map(([n, gap]) => {
          const seq = e.decl("sequence", `seq_d_o2_${n}`);
          return `${gap ? `    sleep(${gap})\n` : ""}    ${seq}.start()`;
        });
        return `def ghost_lines():\n    sc_ghost_lines.wake()\n\nscript sc_ghost_lines():\n${play.join("\n")}`;
      },
    },
    {
      bundle: PIGEONS,
      id: 0xecf574b5,
      header: `The highway: the bundle 0xecf574b5 (slice set 112; no name found for it). Written: the 22 pigeon objects, which one run of the live capture (Xbox 360, build 51539) shows change on the entry to slice 112. Not written: the ghost objects and performance, the ghost squad, the four triggers (the bubble and a-b triggers) and the rest: that run does not show them change.`,
      body(e) {
        e.obj(...PIGEON_NAMES);
        return `def arm_pigeons():\n${PIGEON_NAMES.map((n) => `    ${n}.create()`).join("\n")}`;
      },
    },
    {
      bundle: BREACH,
      id: 0xfc0e45a3,
      header: `The breach: the bundle 0xfc0e45a3 (slice set 24; no name found for it). Written: the 16 squads one run of the live capture (Xbox 360, build 51539) shows change after the party enters slice 24, in that order: the first Vandal, the third bounce-down, the third left-wall, the fifth drop-down, the first and second Fallen squads, the sixth drop-down, floor and right-wall squads, the seventh drop-down and left-wall squads, the eighth Fallen squad, the second and third garage Vandal squads, the garage melee squad and the garage exit. They are placed one after the other, not waited on (ours). Not written: the 14 squads that never change in that run, the other objects but one (the cables among them; the tripwires and floor grates; the breach controls and lights are only opened, see below), the 21 triggers, the sequences and the performances: that run does not show them change or nothing says what places them. The class's weapon chest (o_chest_primary_weapon) is created as the breach begins (ours: that run does not show it change).`,
      body(e) {
        e.obj("o_chest_primary_weapon");
        const O = "obj_breach_fallen01";
        const T = {
          sq_fallen_first_vandal: "drop_downs_anchor_fallback", sq_fallen_wall_l_c: "drop_downs_b", sq_fallen_dropdown_e: "drop_downs_melee", sq_fallen_1c: "bridge_rush", sq_fallen_2: "bridge_rush",
          sq_fallen_dropdown_f: "drop_downs_c", sq_fallen_floor_f: "drop_downs_f_rear", sq_fallen_wall_r_f: "drop_downs_f_rear", sq_fallen_dropdown_g: "drop_downs_f", sq_fallen_wall_l_g: "drop_downs_f",
          sq_fallen_h: "drop_downs_g", sq_fallen_garage_exit: "garage_exit", sq_fallen_garage_vandals_2: "garage_vandals_fallback", sq_fallen_garage_vandals_3: "garage_vandals_fallback",
          sq_fallen_garage_obj: "garage_vandals_fallback", sq_fallen_garage_melee: "garage_melee_fallback",
        };
        e.orders = (n) => (n === "sq_fallen_bouncedown_c" ? [O, "0xAE2DC12E"] : T[n] && [O, taskHash(e, O, T[n])]);
        const wires = [1, 2, 3, 4, 5, 6, 7].map((n) => `o_fallen_tripwire_${n}`);
        e.obj(...wires);
        // each group with its own volume, and the next one's for a party that ran past
        const LANES = [
          ["pt_fallen_1b_spawn", "sq_fallen_first_vandal"],
          ["pt_fallen_c_spawn", "sq_fallen_bouncedown_c", "sq_fallen_wall_l_c"],
          ["pt_fallen_melee", "sq_fallen_dropdown_e"],
          ["pt_fallen_arena_spawn", "sq_fallen_1c", "sq_fallen_2"],
          ["pt_corr_spawn_b", "sq_fallen_dropdown_f"],
          ["pt_corr_spawn_b_melee", "sq_fallen_floor_f", "sq_fallen_wall_r_f"],
          ["pt_corr_spawn_b_rear", "sq_fallen_dropdown_g", "sq_fallen_wall_l_g", "sq_fallen_h"],
          ["pt_fallen_vandal_spawn", "sq_fallen_garage_vandals_2", "sq_fallen_garage_vandals_3", "sq_fallen_garage_melee", "sq_fallen_garage_obj"],
          ["pt_garage_fallback", "sq_fallen_garage_exit"],
        ];
        e.trig("pt_nux_ghost_light_up_start", ...LANES.map(([t]) => t));
        e.decl("squad_member", "sq_nux_ghost__ghost");
        e.decl("performance", "nux_ghost");
        const lights = lightSequence(e);
        e.bools.push("rifle_taken = false");
        const name = (t) => t.replace(/^pt_/, "sc_");
        const lanes = LANES.map(([t, ...squads], i) => `script ${name(t)}():
    ${t}.reset()
    sleep_until(${[t, LANES[i + 1]?.[0]].filter(Boolean).map((x) => `${x}.is_triggered()`).join(" or ")})
${t === "pt_fallen_arena_spawn" ? `    sq_fallen_first_vandal.set_task("${taskHash(e, O, "first_vandal")}")\n` : ""}    ${e.P(...squads)}${t === "pt_corr_spawn_b_melee" ? `\n    for wire in [${wires.join(", ")}]:\n        wire.set_device_position(1)` : ""}`);
        return `def watch_lights():
    pt_nux_ghost_light_up_start.reset()
${lights.place}
    sc_light_up.wake()

script sc_light_up():
    sleep_until(pt_nux_ghost_light_up_start.is_triggered() or rifle_taken)
    if not rifle_taken:
        sq_nux_ghost__ghost.place()
${lights.release}

def finish_light():
    rifle_taken = true
    sq_nux_ghost__ghost.remove()
${lights.remove}

def arm_chest():
    o_chest_primary_weapon.create()

# Which volume brings which group, their tasks and the tripwires: Project Golden Age's recording of the original.
def begin_breach():
    for wire in [${wires.join(", ")}]:
        wire.create()
        wire.set_device_position(0)
${LANES.map(([t]) => `    ${name(t)}.wake()`).join("\n")}

${lanes.join("\n\n")}`;
      },
    },
    {
      bundle: GRAVEYARD,
      id: 0x9243dffb,
      header: `The graveyard: the bundle 0x9243dffb (slice set 96; no name found for it). Written: the six squads one run of the live capture (Xbox 360, build 51539) shows change after the party enters slice 96, in that order: the first drop, the sniper, the second drop and its b squad, the upgrade squad and the exit shanks. Not written: the six squads that never change in that run (the four dropships, the tank dropship and the drop-down), the ketch objects, the signal flare, the gantry, the ten triggers, the skiff passenger, the objective and the cinematic: that run does not show them change or nothing says what places them.`,
      body(e) {
        const O = "obj_fallen_m0";
        const T = { sq_fallen_m0_drop_1: "drop_1", sq_fallen_m0_drop_2: "drop_2", sq_fallen_m0_drop_2_b: "drop_2_b", sq_fallen_m0_sniper: "sniper", sq_fallen_m0_upgrade: "upgrade_dregs", sq_fallen_m0_exit_shanks: "exit_shanks" };
        e.orders = (n) => T[n] && [O, taskHash(e, O, T[n])];
        e.obj("o_ketch_gantry", "o_signal_flare");
        e.decl("cinematic", "ci_ketch_arrival_cinematic");
        e.trig("pt_exit_shanks");
        return `# The skiffs, who they bring and the clock: Project Golden Age's recording of the original.
def begin_graveyard():
    o_ketch_gantry.create()
    o_signal_flare.create()
    sc_ships.wake()
    sc_sniper.wake()
    sc_exit_shanks.wake()

script sc_ships():
    sleep(8.4)
    o_signal_flare.delete_object()
    o_ketch_gantry.delete_object()
    ci_ketch_arrival_cinematic.start()
    ${e.P("sq_fallen_dropship_1", "sq_fallen_m0_drop_1")}
    sleep(12)
    ${e.P("sq_fallen_dropship_3")}
    ${e.P("sq_fallen_dropship_2")}
    ${e.P("sq_fallen_dropship_4", "sq_fallen_m0_drop_2", "sq_fallen_m0_drop_2_b")}

script sc_sniper():
    sleep(26)
    ${e.P("sq_fallen_m0_sniper")}

script sc_exit_shanks():
    sleep_until_timeout(pt_exit_shanks.is_triggered(), 60.5)
    ${e.P("sq_fallen_m0_upgrade", "sq_fallen_m0_exit_shanks")}

# the party is at the far end: nobody has to be killed on the way (the same recording)
def crossed():
    return pt_exit_shanks.is_triggered()`;
      },
    },
    {
      bundle: HANGAR,
      id: 0x062dd95d,
      header: `The hangar: the bundle 0x062dd95d (slice set 104; no name found for it). Written: the eight squads one run of the live capture (Xbox 360, build 51539) shows change, in that order: the gating squad and the three playership squads (slice 104, while the first hangar objective is active), the first and second hangar Fallen squads (slice 104), and the two initial squads (the entry to slice 105); and the mission's placement (obj_placement_m0_m05), which that run shows change as the first hangar objective starts. Not written: the placement's filter, the hangar objective, the gating and exit objects, the four triggers: that run does not show them change or nothing says what places them. The ship over the arena and its wires (o_ship, o_ship_wires) are created with the gating squad and put away before the film, which has a ship of its own (ours: that run does not show them change).`,
      extraDecls: [`${W}_placement obj_placement_m0_m05`],
      body(e) {
        e.bools.push("fallen_done = false", "inside = false", "waves_placed = false");
        e.obj("o_ship", "o_ship_wires");
        const O = "obj_m0_hangar_fallen";
        const ship = [1, 2, 3].map((n) => `sq_ch1_fallen_on_playership_${n}`);
        const T = { sq_m0_fallen_init: "initial_room", sq_m0_fallen_init_b: "initial_room_b", sq_m0_fallen_gating: "gating", sq_m0_fallen_1: "task_1", sq_m0_fallen_2: "front" };
        e.orders = (n) => (ship.includes(n) ? [O, taskHash(e, O, "objective")] : T[n] && [O, taskHash(e, O, T[n])]);
        e.trig("pt_main_room", "pt_fallen_ship");
        return `# Who comes when: Project Golden Age's recording of the original.
def begin_gating():
    obj_placement_m0_m05.place()
    o_ship.create()
    o_ship_wires.create()
    ${e.P("sq_m0_fallen_init", "sq_m0_fallen_init_b", "sq_m0_fallen_gating")}
    sc_ship.wake()
    sc_main_room.wake()

script sc_ship():
    sleep_until(pt_fallen_ship.is_triggered() or inside)
    ${e.P(...ship)}

script sc_main_room():
    sleep_until(pt_main_room.is_triggered() or inside)
    sleep_until_timeout(pt_main_room.is_triggered(), 6)
    ${e.P("sq_m0_fallen_1", "sq_m0_fallen_2")}
    waves_placed = true
    for sq in [${ship.join(", ")}]:
        sq.set_task("${taskHash(e, O, "objective_1")}")


def in_room():
    return pt_main_room.is_triggered() or pt_fallen_ship.is_triggered()

def begin_fallen():
    inside = true
    sc_fallen.wake()

script sc_fallen():
    sleep_until(waves_placed)
    sleep_until(${e.D(...ship, "sq_m0_fallen_1", "sq_m0_fallen_2")})
    fallen_done = true

def fallen_cleared():
    return fallen_done

def put_ship_away():
    o_ship.delete_object()
    o_ship_wires.delete_object()`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("agr.mjs")) console.log(JSON.stringify(buildBatch10(spec)));
