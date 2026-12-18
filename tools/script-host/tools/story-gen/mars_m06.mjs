// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY, build } from "../strike-gen/build.mjs";
import { INTERACT_CLASS, listenerBind } from "./common.mjs";

export const W = "act_mars_m06_subway";
const LOB = "enc_lobby_m06";
const SUB = "enc_subway_m06";
const GA = "enc_gatehouse_amb1";

// The squads of the lobby bundle, in the order one run of the live capture shows them activate on the entry to slice 96.
const SOUTH_FIRST = ["sq_s_cloud1", "sq_s_cloud2_support2"];
const SOUTH_STEPS = [["sq_s_cloud1_support1"], ["sq_s_cloud2"], ["sq_s_cloud2_support1"]];
const SOUTH_BACK = ["sq_s_back_support1", "sq_s_back_support2"];
const NORTH_STEPS = [["sq_n_plat_support1"], ["sq_n_mezz_support1"]];
const NORTH_PIT = [["sq_n_pit_turret"], ["sq_n_cloud1", "sq_n_cloud1_support1", "sq_n_cloud1_support2", "sq_n_cloud1_support3"], ["sq_n_cloud2", "sq_n_cloud2_support3", "sq_n_cloud2_support4"]];
// The subway's squads, in that order (slice 176).
const PLAT_WIDE = ["sq_plat_wide_support1", "sq_plat_wide_support2", "sq_plat_wide_support3", "sq_plat_wide_support4", "sq_plat_wide_cloud"];
const PLAT_THIN = ["sq_plat_thin_support1", "sq_plat_thin_support2"];
const GATE1 = ["sq_warpgate1_support1", "sq_warpgate1_support3", "sq_warpgate1_support4"];
const GATE2 = [["sq_warpgate2_support1", "sq_warpgate2_support4"], ["sq_warpgate2_support2", "sq_warpgate2_support3"]];
const GATES345 = [
  ["sq_warpgate3_support1", "sq_warpgate4_major_anchor1", "sq_warpgate4_support1", "sq_warpgate5_support1"],
  ["sq_warpgate3_support2", "sq_warpgate5_support2"],
  ["sq_warpgate4_support2"],
];
const INFINITE = "sq_warpgate5_support_infinite";

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["plains", "phase_m06_battleground_goto"],
  pad: 32,
  extraClasses: [[`${W}_interact`, INTERACT_CLASS(W, "Used by the subway's closing interaction.", { listener: true })]],
  encountersComment: `The encounters are the mission's own bundles, each in the file named for its bundle (the FNV-1 of the file name is the bundle's group id; the names were recovered by hashing candidates against the export's group ids, see the README). Which phase and objective a squad belongs to is ours; that one run of the live capture serves it, and in which order, is capture (see the README).`,
  rootComment: `A Rising Tide (world ${W}; activity 202 and the activities that name the same world). The root starts nothing of its own: it declares the eight phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the two lobby objectives overlap in that run and are run one after the other here; the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue and music sequences and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: plains is slice set 144, battleground 8, lobby 96 and subway 176; slices 16 (bg_ruin) and 192 (transit) are passed through and are no phase's region). One run of the live capture (Xbox 360, build 51539; label capture) shows the party start in slice 144 and move 144, 8, 16, 192, 96, 176. A phase's region here is the slice its first objective is served in in that run. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "phase_m06_battleground_goto",
      region: "plains",
      short: "goto the battleground (the start)",
      comment: `the start, so once the party is ready the activity goes live here. One objective, goto the battleground, whose trigger has no volume row and is bound to the phase's location row (battleground): one run of the live capture shows it served in slice 144 and then 8.`,
      objectives: ["pf_objective_battleground_goto"],
      areas: { pf_objective_battleground_goto: "battleground" },
      decls: [["location", "battleground"]],
      body: `${READY}
pf_objective_battleground_goto.announce()
sleep_until(pf_objective_battleground_goto.reached())
pf_objective_battleground_goto.finish()`,
    },
    {
      name: "phase_m06_battleground",
      region: "battleground",
      short: "the battleground interaction",
      comment: `the battleground. One objective, an interaction (no trigger, and no placement row of its own in the phase): one run of the live capture shows it served in slice 8. What completes it is not observed: the 10 s wait is an open value, a placeholder of ours.`,
      objectives: ["pf_objective_battleground_interact"],
      body: `pf_objective_battleground_interact.announce()
sleep(10)  # open value: ours, nothing observed says what the interaction needs
pf_objective_battleground_interact.finish()
sleep(8)  # the 56578 reference script's wait after the interaction`,
    },
    {
      name: "phase_m06_lobby_goto",
      region: "battleground",
      short: "goto the lobby",
      comment: `the way to the lobby. One objective, goto (the trigger has no volume row and is bound to the phase's location row, lobby): one run of the live capture shows it served in slice 8 and then 96. The gatehouse ambush bundle's lights trigger (pt_lights, ${GA}) never changed a squad in that run and which phase it belongs to is not observed: it is declared here and not waited on (ours).`,
      objectives: ["pf_objective_lobby_goto"],
      areas: { pf_objective_lobby_goto: "lobby" },
      decls: [["location", "lobby"]],
      encs: [GA],
      body: `pf_objective_lobby_goto.announce()
sleep_until(pf_objective_lobby_goto.reached())
pf_objective_lobby_goto.finish()`,
    },
    {
      name: "phase_m06_lobby_s",
      region: "lobby",
      short: "the south trigger",
      comment: `the lobby's south side. One objective (a volume with its own trigger). In one run of the live capture this objective and the north one (the next phase) are active at once in slice 96; here they run one after the other, south first (ours). The south squads of ${LOB} (served on the entry to 96, in the order that run shows) are placed as it starts, behind the south triggers (read from the names, ours).`,
      objectives: ["pf_objective_lobby_s_trigger"],
      encs: [LOB],
      body: `pf_objective_lobby_s_trigger.announce()
${LOB}.begin_south()
sleep_until(pf_objective_lobby_s_trigger.reached())
pf_objective_lobby_s_trigger.finish()`,
    },
    {
      name: "phase_m06_lobby_n",
      region: "lobby",
      short: "the north trigger",
      comment: `the lobby's north side. One objective (a volume with its own trigger), active together with the south one in one run of the live capture and run after it here (ours). The north squads of ${LOB} (the platform, the mezzanine, the pit turret and the two clouds with their supports, in the order that run shows) are placed as it starts, behind the north triggers (read from the names, ours).`,
      objectives: ["pf_objective_lobby_n_trigger"],
      encs: [LOB],
      body: `pf_objective_lobby_n_trigger.announce()
${LOB}.begin_north()
sleep_until(pf_objective_lobby_n_trigger.reached())
pf_objective_lobby_n_trigger.finish()`,
    },
    {
      name: "phase_m06_subway_goto",
      region: "lobby",
      short: "goto the subway",
      comment: `the way to the subway. One objective, goto (a volume with its own trigger): one run of the live capture shows it served in slices 96 and then 176. The phase's bubble monitor (pm_subway_bubble) is declared and not waited on.`,
      objectives: ["pf_objective_subway_goto"],
      monitors: ["pm_subway_bubble"],
      body: `pf_objective_subway_goto.announce()
sleep_until(pf_objective_subway_goto.reached())
pf_objective_subway_goto.finish()`,
    },
    {
      name: "phase_m06_subway",
      region: "subway",
      short: "the warp gates, the clear",
      comment: `the subway, slice 176. Two objectives in the order one run of the live capture shows them: kill the warp gates and a generic clear (neither has a trigger of its own). The platform and warp gate squads of ${SUB} (served in that run on the entry to 176, in that order) are placed as the first starts, behind the bundle's triggers (read from the names, ours); the objective is done once they are dead (ours: the gates' own squads, pf_warp_gate1 to 5, never changed in that run and are not written). The last squad that run shows (sq_warpgate5_support_infinite) is placed as the clear starts and the clear is done once it is dead (ours).`,
      objectives: ["pf_objective_kill_warp_gates", "pf_objective_generic_clear"],
      encs: [SUB],
      body: `pf_objective_kill_warp_gates.announce()
${SUB}.begin_gates()
sleep_until(${SUB}.gates_cleared())
pf_objective_kill_warp_gates.finish()
pf_objective_generic_clear.announce()
${SUB}.begin_clear()
sleep_until(${SUB}.clear_cleared())
pf_objective_generic_clear.finish()`,
    },
    {
      name: "phase_m06_subway_close",
      region: "subway",
      short: "the subway interaction (the end)",
      outro: true,
      comment: `the end of the mission. One objective, an interaction (no trigger): its placement (pf_placement_subway_interact, an object with its filter in this phase) is placed as it starts and the objective is done once a player has used it (ours); one run of the live capture shows it served in slice 176, after which the activity completes. The phase then waits a short time and completes the activity. The lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified; the restored scripts were not read for this folder).`,
      objectives: ["pf_objective_subway_interact"],
      instances: [[`${W}_interact`, "pf_placement_subway_interact"]],
      userImport: [listenerBind(W, W, "phase_m06_subway_close", "pf_placement_subway_interact", "pf_objective_subway_interact")].filter(Boolean).map((b) => b.line),
      decls: [["object", "m06_subway_ghost_pulse"]],
      body: `sleep(5)  # the 56578 reference script's wait before the Ghost's pulse
m06_subway_ghost_pulse.create()
pf_objective_subway_interact.announce()
pf_placement_subway_interact.arm()
sleep_until(pf_placement_subway_interact.used())
pf_placement_subway_interact.disarm()
# the scan: the conflux opens a little, then settles (the reference's values and wait)
pf_placement_subway_interact._object.set_device_position(0.1)
sleep(3)
pf_placement_subway_interact._object.set_device_position(1)
pf_objective_subway_interact.finish()
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: LOB,
      header: `The lobby: the bundle ${LOB} (slice set 96). Written: the south and north squads one run of the live capture shows activate on the entry to 96, in that order, and the seven triggers (pt_s_cloud_spawn, pt_s_mid_spawn, pt_s_back_spawn, pt_n_plat_spawn, pt_n_plat_entered, pt_n_pit_approach, pt_n_pit_mid, each behind a volume; the cloud, back, platform and pit-approach triggers start groups, read from the names, ours; the rest are declared and not waited on). Not written: the squads that never changed in that run (sq_s_cloud3 and its support), the clouds' members, the squad groups, the firing areas and the lobby objectives' encounter rows.`,
      body(e) {
        e.trig("pt_s_cloud_spawn", "pt_s_mid_spawn", "pt_s_back_spawn", "pt_n_plat_spawn", "pt_n_plat_entered", "pt_n_pit_approach", "pt_n_pit_mid");
        const S = ["sq_s_cloud1_support1", "sq_s_cloud1_support2", "sq_s_cloud2_support1", "sq_s_cloud2_support2", "sq_s_cloud3_support1", "sq_s_back_support1", "sq_s_back_support2", "sq_s_back_support3"];
        const N = ["sq_n_plat_support1", "sq_n_mezz_support1", "sq_n_cloud1_support1", "sq_n_cloud1_support2", "sq_n_cloud1_support3", "sq_n_cloud2_support1", "sq_n_cloud2_support2", "sq_n_cloud2_support3", "sq_n_cloud2_support4", "sq_n_pit_turret_support1"];
        e.decl("objective", "obj_lobby_m06_s");
        e.decl("objective", "obj_lobby_m06_n");
        e.sq(...S, ...N, "sq_s_cloud1", "sq_s_cloud2", "sq_n_pit_turret", "sq_n_cloud1", "sq_n_cloud2");
        ["sq_s_cloud1__vex_cloud", "sq_s_cloud2__vex_cloud", "sq_n_cloud1__vex_cloud", "sq_n_cloud2__vex_cloud"].forEach((m) => e.member(m));
        return `# A cloud brings squads in: it is placed, 1 s later it lowers each squad in turn (the drop is the squad's placement), and it goes when the last drop is done. ours:
# a drop the client never finishes is given up after a minute (open value)
def cloud_in(cloud, pilot, squads):
    cloud.place()
    sleep(1)
    for sq in squads:
        pilot.drop_squad(sq)
        sleep_until_timeout(not pilot.is_dropping(), 60)  # open value: ours
    cloud.remove()

def begin_south():
    for sq in ${e.list(S)}:
        sq.set_objective(obj_lobby_m06_s)
    sc_south_first.wake()
    sc_south_second.wake()
    sc_south_push.wake()
    sc_south_back.wake()

# the south's first cloud and the squad on the ground beside it (the 56578 reference script's tasks and waits)
script sc_south_first():
    sleep_until(pt_s_cloud_spawn.is_triggered())
    sleep(1)
    place(sq_s_cloud2_support2, "0x7860D8AB")
    sq_s_cloud1_support1.set_task("0x2257CE64")
    cloud_in(sq_s_cloud1, sq_s_cloud1__vex_cloud, [sq_s_cloud1_support1])

script sc_south_second():
    sleep_until(pt_s_cloud_spawn.is_triggered())
    sleep(3)
    sq_s_cloud2_support1.set_task("0xBCF82E06")
    cloud_in(sq_s_cloud2, sq_s_cloud2__vex_cloud, [sq_s_cloud2_support1])

# the south squads press forward as the first one thins out, then the second as it does, and fall back to the middle once the party passes it
script sc_south_push():
    sleep_until(sq_s_cloud1_support1.alive_count() > 0)
    sleep_until(sq_s_cloud1_support1.alive_count() <= 1)
    sq_s_cloud1_support1.set_task("0xE312E136")
    sleep(1)
    sq_s_cloud1_support1.set_task("0xFD1E9768")
    sq_s_cloud2_support1.set_task("0xFD1E9768")
    sleep_until(sq_s_cloud2_support2.alive_count() <= 1)
    sq_s_cloud2_support2.set_task("0x9D29E053")
    sleep_until(pt_s_mid_spawn.is_triggered())
    sq_s_cloud2_support2.set_task("0xB357694F")

script sc_south_back():
    sleep_until(pt_s_back_spawn.is_triggered())
    sleep(1)
    place(sq_s_back_support1, "0xD1A64DC8")
    place(sq_s_back_support2, "0xD1A64DC8")
    sleep_until(pt_n_plat_spawn.is_triggered())
    sq_s_back_support1.set_task("0x2B95E7DD")
    sq_s_back_support2.set_task("0x2B95E7DD")

def begin_north():
    for sq in ${e.list(N)}:
        sq.set_objective(obj_lobby_m06_n)
    sc_north_plat.wake()
    sc_north_clouds.wake()
    sc_north_second.wake()
    sc_north_push.wake()

# the north platform and the mezzanine 2 s after the platform trigger, with the pit turret; they go on to a second task once the south's back squads are dead
script sc_north_plat():
    sleep_until(pt_n_plat_spawn.is_triggered())
    sleep(2)
    place(sq_n_plat_support1, "0xED68DC31")
    place(sq_n_mezz_support1, "0xED68DC31")
    sq_n_pit_turret.place()
    sleep_until(sq_s_back_support1.alive_count() + sq_s_back_support2.alive_count() == 0)
    sq_n_plat_support1.set_task("0x2305F0E6")
    sq_n_mezz_support1.set_task("0x2305F0E6")

script sc_north_clouds():
    sleep_until(pt_n_pit_approach.is_triggered())
    sleep(1)
    sq_n_cloud1_support1.set_task("0x473E6AE2")
    sq_n_cloud1_support2.set_task("0xFCE82AE8")
    sq_n_cloud1_support3.set_task("0x8680E5C4")
    cloud_in(sq_n_cloud1, sq_n_cloud1__vex_cloud, [sq_n_cloud1_support3, sq_n_cloud1_support2, sq_n_cloud1_support1])

script sc_north_second():
    sleep_until(pt_n_pit_approach.is_triggered())
    sleep(6)
    sq_n_cloud2_support3.set_task("0x63D77DA2")
    sq_n_cloud2_support4.set_task("0x63D77DA2")
    cloud_in(sq_n_cloud2, sq_n_cloud2__vex_cloud, [sq_n_cloud2_support3, sq_n_cloud2_support4])

script sc_north_push():
    sleep_until(sq_n_cloud2.alive_count() > 0)
    sleep_until(sq_n_cloud2.alive_count() == 0)
    sleep(2)
    sq_n_cloud1_support1.set_task("0x29B58723")
    sleep_until(sq_n_cloud1_support1.alive_count() <= 1 or sq_n_cloud1_support2.alive_count() <= 1)
    sq_n_cloud1_support1.set_task("0x04E91DB2")
    sq_n_cloud1_support2.set_task("0x04E91DB2")
    sq_n_cloud1_support3.set_task("0x04E91DB2")
    sleep(10)
    sq_n_cloud2_support3.set_task("0x6D75A9E7")
    sq_n_cloud2_support4.set_task("0x6D75A9E7")`;
      },
    },
    {
      bundle: SUB,
      header: `The subway: the bundle ${SUB} (slice set 176). Written: the squads one run of the live capture shows activate on the entry to 176, in that order (the wide platform's supports and cloud, the thin platform's supports, the first gate's supports, the second gate's supports, the squads of gates 3 to 5, the second wave of 3 and 5, the second support of 4, and the infinite support of 5), and the triggers (pt_entry, pt_tracks_slope_enter, pt_plat_thin_despawn, pt_warpgate1, pt_warpgate2, pt_warpgate3and4and5resident, pt_warpgate3and4and5, each behind a volume; the entry, slope, gate 1, gate 2 and gates 3 to 5 triggers start groups, read from the names, ours; the others are declared and not waited on). Not written: the warp gate prefabs (pf_warp_gate1 to 5 with their squads), the warp gate hop-on (ho_warpgate_invincible) and filter, the objectives' rows and the squad groups.`,
      body(e) {
        e.bools.push("gates_done = false", "clear_done = false");
        e.trig("pt_entry", "pt_tracks_slope_enter", "pt_plat_thin_despawn", "pt_warpgate1", "pt_warpgate2", "pt_warpgate3and4and5resident", "pt_warpgate3and4and5");
        const placed = [...PLAT_WIDE, ...PLAT_THIN, ...GATE1, ...GATE2.flat(), ...GATES345.flat()];
        const groups = [
          ["obj_subway_m06_plat_wide", ["sq_plat_wide_support1", "sq_plat_wide_support2", "sq_plat_wide_support3", "sq_plat_wide_support4"]],
          ["obj_subway_m06_plat_thin", ["sq_plat_thin_support1", "sq_plat_thin_support2", "sq_warpgate1_support1", "sq_warpgate1_support3", "sq_warpgate1_support4"]],
          ["obj_subway_m06_tracks_bend", ["sq_warpgate2_support1", "sq_warpgate2_support2", "sq_warpgate2_support3", "sq_warpgate2_support4"]],
          ["obj_subway_m06_maint", ["sq_warpgate3_support1", "sq_warpgate3_support2", "sq_warpgate4_major_anchor1", "sq_warpgate4_support1", "sq_warpgate4_support2", "sq_warpgate5_support1", "sq_warpgate5_support2", INFINITE]],
        ];
        groups.forEach(([o]) => e.decl("objective", o));
        e.sq(...placed);
        e.member("sq_plat_wide_cloud__vex_cloud");
        const pointAt = groups.map(([o, sqs]) => `    for sq in ${e.list(sqs)}:\n        sq.set_objective(${o})`).join("\n");
        return `def begin_gates():
${pointAt}
    sc_platforms.wake()
    sc_gate_one.wake()
    sc_gate_two.wake()
    sc_gates_resident.wake()
    sc_gates_late.wake()
    sc_gates_done.wake()

# the platforms: the wide platform's first three squads and the thin platform's two go out at once with their tasks; the fourth wide squad is lowered by the
# cloud; the wide squads and the thin one then change task as the fourth, the third and the second thin squad thin out (the 56578 reference script's tasks and
# waits; the cloud's own flight is not written)
script sc_platforms():
    sq_plat_wide_support1.set_task("0x36C31FD1")
    sq_plat_wide_support2.set_task("0x20A42AC5")
    sq_plat_wide_support3.set_task("0xC32A1969")
    sq_plat_thin_support1.set_task("0xDE52224B")
    sq_plat_thin_support2.set_task("0x5B2A550F")
    ${e.P("sq_plat_wide_support1", "sq_plat_wide_support2", "sq_plat_wide_support3", "sq_plat_thin_support1", "sq_plat_thin_support2")}
    sq_plat_wide_support4.set_task("0x6AC57B9F")
    sq_plat_wide_cloud.place()
    sleep(1)
    sq_plat_wide_cloud__vex_cloud.drop_squad(sq_plat_wide_support4)
    sleep_until_timeout(not sq_plat_wide_cloud__vex_cloud.is_dropping(), 60)  # open value: ours
    sq_plat_wide_cloud.remove()
    sleep(2)
    sq_plat_wide_support1.set_task("0x3A8CE58F")
    sleep_until(sq_plat_wide_support4.alive_count() == 0)
    sq_plat_wide_support1.set_task("0xAC2C587F")
    sleep_until(sq_plat_wide_support3.alive_count() <= 1)
    sq_plat_wide_support3.set_task("0x3A8CE58F")
    sleep_until(sq_plat_thin_support2.alive_count() <= 1)
    sq_plat_wide_support2.set_task("0x185D9E52")
    sq_plat_wide_support3.set_task("0x185D9E52")

# the first gate's squads (placed on the ground: the gate's own drop is not written)
script sc_gate_one():
    sleep_until(pt_warpgate1.is_triggered())
    sleep(1)
    place(sq_warpgate1_support1, "0xAC171CF7")
    place(sq_warpgate1_support3, "0xAC171CF7")
    sleep_until(sq_warpgate1_support1.alive_count() <= 2)
    sq_warpgate1_support1.set_task("0x80C9B1F0")
    sq_warpgate1_support3.set_task("0x80C9B1F0")

script sc_gate_two():
    sleep_until(pt_warpgate2.is_triggered())
    sleep(1)
    place(sq_warpgate2_support1, "0x64B8747A")
    place(sq_warpgate2_support4, "0xF23A76E1")
    place(sq_warpgate2_support2, "0x64B8747A")
    sleep_until(sq_warpgate2_support4.alive_count() <= 2)
    sq_warpgate2_support1.set_task("0x7FC280D9")
    sq_warpgate2_support2.set_task("0x7FC280D9")
    sq_warpgate2_support4.set_task("0x4E9047FD")

# the squads that stand by gates 3, 4 and 5 are placed when their trigger is reached
script sc_gates_resident():
    sleep_until(pt_warpgate3and4and5resident.is_triggered())
    sleep(1)
    place(sq_warpgate3_support1, "0x3D02BDC8")
    place(sq_warpgate4_major_anchor1, "0x54F2200A")
    place(sq_warpgate4_support1, "0x0AA58791")
    place(sq_warpgate5_support1, "0x5CC353D6")

# gate 3's second squad 2 s after the shared trigger, gate 5's 3 s after it
script sc_gates_late():
    sleep_until(pt_warpgate3and4and5.is_triggered())
    sleep(2)
    place(sq_warpgate3_support2, "0x9D6DEEFC")
    sleep(1)
    place(sq_warpgate5_support2, "0x9D6DEEFC")
    place(sq_warpgate4_support2, "0x9D6DEEFC")

# the gates are done once every squad placed for them is dead (ours: the gates' own squads are not written)
script sc_gates_done():
    sleep_until(pt_warpgate3and4and5.is_triggered())
    sleep_until(${e.D(...placed)})
    gates_done = true

def gates_cleared():
    return gates_done

def begin_clear():
    sc_clear.wake()

script sc_clear():
    ${e.P(INFINITE)}
    sleep_until(${e.D(INFINITE)})
    sleep(3)
    clear_done = true

def clear_cleared():
    return clear_done`;
      },
    },
    {
      bundle: GA,
      header: `The gatehouse ambush bundle: ${GA} (71 rows). Written: the lights trigger (pt_lights, behind tv_lights), which one run of the live capture lists; none of its squads changed in that run and none is written. pt_bubble has no volume of its own name in this bundle and is not written. The doors, the lights device, the dynamics, the monitor and the location are not written.`,
      body(e) {
        e.trig("pt_lights");
        return `def lights_on():
    return pt_lights.is_triggered()`;
      },
    },
  ],
};

// A placement line is written place(squad, task) in the bodies above and expands here to the task and the placement.
const expand = (text) => text.replace(/^( *)place\((\w+), ("[^"]*")\)$/gm, "$1$2.set_task($3)\n$1$2.place()");
for (const enc of spec.encounters) {
  const body = enc.body;
  enc.body = (e) => expand(body(e));
}

if (process.argv[1]?.endsWith("mars_m06.mjs")) console.log(JSON.stringify(build(spec)));
