// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY, build } from "../strike-gen/build.mjs";
import { fnv1 } from "../strike-gen/h.mjs";
import { INTERACT_CLASS } from "./common.mjs";

export const W = "act_cosmo_m4_dome_c";
const P = "cosmo_m4_phase";
const DOMEA = "enc_dome_a_m4";
const DOMEC = "enc_dome_c_m4";

// A task as the 56578 reference script names it, written as the export's hash of the name (the reference's own names hash to the tasks of the
// bundle's two AI objectives; the generator checks nothing here, the replay test does).
const T = (name) => `"0x${(fnv1(name) >>> 0).toString(16).toUpperCase().padStart(8, "0")}"`;

// A fight whose group takes single squads and elements of an array of squads (the array is declared whole; the host binds
// the elements): fight([elements..., singles...], []).
const fightMixed = (e, singles, elements) => {
  e.sq(...singles);
  for (const el of elements) e.sq(el.replace(/\[\d+\]$/, ""));
  return `fight([${[...elements, ...singles].join(", ")}], [])`;
};

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["delta_n", `${P}00_array`],
  pad: 28,
  extraClasses: [[`${W}_interact`, INTERACT_CLASS(W, "Used by the o2 and finish placements.", { disarm: true })]],
  encountersComment: `The encounters are the mission's own bundles, each in the file named for its bundle (the FNV-1 of the file name is the bundle's group id; the names were recovered by hashing candidates against the export's group ids, see the README). The sequence bundle (0xf9e600a7) is not written.`,
  rootComment: `The Last Array (world ${W}; activity 172 and the activities that name the same world). The root starts nothing of its own: it declares the four phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the flow inside a phase is read from row names and is ours or inferred wherever it says so. The third phase's second objective (obj_m4_o3b) is never seen in that run and is not scripted as reached (open). It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue and music sequences, its cinematics and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: array is slice set 0, delta_n 48, dome_a 64, dome_c 72). One run of the live capture (Xbox 360, build 51539; label capture) shows the party start in slice 48 (the activity table's start) and move 48, 64, 72. The first phase plays in the start slice (its first objective is active in 48, its second in the slices after it); the later phases play in dome_c (72), the slice their names carry, the second phase's objective being announced again on entering 72. The phase name's own region, array (slice set 0), is never seen in that run. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: `${P}00_array`,
      region: "delta_n",
      short: "the array, the dome's upper level",
      comment: `the start, so once the party is ready the activity goes live here. Two objectives in the order one run of the live capture shows them: obj_m4_o1a (a trigger with no volume row, bound to the phase's location row, array; active in the start slice 48; that it is done when the party enters the area is inferred from the row names) and obj_m4_o1b (no trigger of its own; the objective's loot row, type 35, and its squad row, type 61, are not written). The dome's upper level (the bundle ${DOMEA}, served once slice 64 is entered) belongs to obj_m4_o1b (ours): its Hive and Fallen squads are placed and the objective is done once they are dead (nothing observed says what completes it). The phase's monitor pm_array is declared.`,
      objectives: ["obj_m4_o1a", "obj_m4_o1b"],
      areas: { obj_m4_o1a: "array" },
      monitors: ["pm_array"],
      decls: [["location", "array"]],
      encs: [DOMEA, DOMEC],
      body: `${READY}
${DOMEA}.open_gate()
${DOMEC}.open_auto_door()
obj_m4_o1a.announce()
sleep_until(obj_m4_o1a.reached())
obj_m4_o1a.finish()
obj_m4_o1b.announce()
${DOMEA}.begin_upper()
sleep_until(${DOMEA}.upper_cleared())
obj_m4_o1b.finish()`,
    },
    {
      name: `${P}01_dome_c`,
      region: "dome_c",
      short: "the corridors, the control room",
      comment: `the dome's corridors. One objective, obj_m4_o2 (no trigger of its own; its phase-side object is not written), announced again on entering 72: the Fallen squads of the encounter bundle ${DOMEC} in the order one run of the live capture serves them (the corridor squads, the landing, flank and raised squads, the control entrance and the control ambush), then the encounter's placement (obj_placement_m4_o2, an object with an interactable) is armed and the objective is done once it has been used (ours: what completes it is not observed).`,
      objectives: ["obj_m4_o2"],
      encs: [DOMEC],
      body: `obj_m4_o2.announce()
${DOMEC}.begin_corridors()
${DOMEC}.arm_o2()
${DOMEC}.begin_console()
sleep_until(${DOMEC}.o2_used())
${DOMEC}.o2_disarm()
obj_m4_o2.finish()`,
    },
    {
      name: `${P}02_dome_c`,
      region: "dome_c",
      short: "the terminal, the assault",
      comment: `the terminal and the Hive assault. One objective, obj_m4_o3a (no trigger of its own): the satellite event objects and the terminal device (o_hei_satellite_event_a01, o_hei_satellite_event_a02, o_terminal_invis_device) are created as it starts, and the Hive assault squads of the encounter come in the three groups one run of the live capture serves them; the objective is done once the third group is dead (ours: nothing observed says what completes it). The second objective of the phase, obj_m4_o3b, is never seen in that run and is not scripted (open). The phase's monitor pm_assault_start and volume tv_assault_start are not used by the script (what they gate is not observed); the monitor is declared.`,
      objectives: ["obj_m4_o3a"],
      monitors: ["pm_assault_start"],
      encs: [DOMEC],
      body: `obj_m4_o3a.announce()
${DOMEC}.begin_assault()
sleep_until(${DOMEC}.assault_seen())
sleep_until(${DOMEC}.assault_cleared())
obj_m4_o3a.finish()`,
    },
    {
      name: `${P}_end`,
      region: "dome_c",
      short: "the finish (inferred last)",
      outro: true,
      comment: `the finish. One objective, obj_m4_finish (a volume with its own trigger, active in 72; that it is done when the party is in the volume is inferred from the row names), with the finish placement (obj_placement_m4_finish, an object with an interactable) armed as it starts (ours; what it does is not written). The phase is last (inferred from its name). The mission then ends, by our choice (nothing observed says how it ends): the lifetime ends the game after the results (30 follows the #506 scripts' usage, unverified; the restored scripts were not read for this folder). The phase's monitor pm_trigger_volume is declared.`,
      objectives: ["obj_m4_finish"],
      monitors: ["pm_trigger_volume"],
      encs: [DOMEC],
      body: `obj_m4_finish.announce()
${DOMEC}.arm_finish()
sleep_until(obj_m4_finish.reached())
${DOMEC}.disarm_finish()
obj_m4_finish.finish()
sleep(3)  # open value: ours
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: DOMEA,
      header: `The dome's upper level: the bundle ${DOMEA} (slice set 64), served by one run of the live capture once slice 64 is entered. Written: the three Hive squads (sq_hive_upper01 to 03) and the Fallen front, back, sniper and anchor squads (sq_fallen_upper_front01, back01, sniper01, anchors01). Which objective they belong to is ours. Written besides: the gate (o_door01), created with device position 1 as the first phase starts (the 56578 reference script's value; the reference does it at startup). Not written: the two player monitors (pm_players_domea_upper01 and 02), the squad groups and what places any of them (trigger firing is never on the wire).`,
      body(e) {
        e.bools.push("upper_done = false");
        e.obj("o_door01");
        e.mon("pm_players_domea_upper02");
        e.decl("objective", "obj_dome_a_hive_m4");
        e.decl("objective", "obj_dome_a_fallen_m4");
        e.sq("sq_hive_upper01", "sq_hive_upper02", "sq_hive_upper03", "sq_fallen_upper_front01", "sq_fallen_upper_back01", "sq_fallen_upper_sniper01", "sq_fallen_upper_anchors01");
        return `# The 56578 reference script points each side's squads at its own AI objective as the bundle starts and gives every squad a task
# before it is placed (a placed squad without one stands where it spawned). The squads come in once a player is in the upper floor's monitor.
# the gate opens as the mission starts, with nothing to wait for (the 56578 reference script's value, 1)
def open_gate():
    o_door01.create()
    o_door01.set_device_position(1)
    for sq in [sq_hive_upper01, sq_hive_upper02, sq_hive_upper03]:
        sq.set_objective(obj_dome_a_hive_m4)
    for sq in [sq_fallen_upper_front01, sq_fallen_upper_back01, sq_fallen_upper_sniper01, sq_fallen_upper_anchors01]:
        sq.set_objective(obj_dome_a_fallen_m4)

def place_on_task(sq, task):
    sq.set_task(task)
    sq.place()

def begin_upper():
    sc_upper.wake()

script sc_upper():
    sleep_until(pm_players_domea_upper02.test_any_inside())
    place_on_task(sq_hive_upper01, "0x185D6C4D")
    place_on_task(sq_hive_upper02, ${T("task_4")})
    place_on_task(sq_fallen_upper_front01, ${T("task")})
    place_on_task(sq_fallen_upper_back01, ${T("task_1")})
    place_on_task(sq_fallen_upper_sniper01, ${T("task_5")})
    place_on_task(sq_fallen_upper_anchors01, "0xE52F741B")
    sq_hive_upper03.set_task(${T("task_8")})
    sleep(17)
    sq_fallen_upper_front01.set_task(${T("task_4")})
    sq_hive_upper03.place()
    sq_hive_upper01.set_task(${T("task")})
    sq_hive_upper02.set_task(${T("task")})
    sq_hive_upper03.set_task(${T("task")})
    sleep(21)
    sq_fallen_upper_front01.set_task("0xE52F741B")
    sq_fallen_upper_back01.set_task("0xE52F741B")
    sq_fallen_upper_sniper01.set_task("0xE52F741B")
    sleep_until(${e.D(/^sq_hive_upper0[1-3]$/, "sq_fallen_upper_front01", "sq_fallen_upper_back01", "sq_fallen_upper_sniper01", "sq_fallen_upper_anchors01")})
    upper_done = true

def upper_cleared():
    return upper_done`;
      },
    },
    {
      bundle: DOMEC,
      header: `The dome's control level: the bundle ${DOMEC} (slice set 72), served by one run of the live capture once slice 72 is entered. Written, in the order that run serves them: the corridor squads (sq_fallen_corridor01a, 01c1, 01d, 02a, 02b), the landing, corridor 01b, flank and raised squads, the control entrance squads (sq_fallen_controlentrance01, controlentrance_shanks, controlentrance_guards), the control ambush (sq_fallen_ctrlambush01 to 03), the o2 placement (obj_placement_m4_o2), the satellite event objects and terminal device (o_hei_satellite_event_a01, a02, o_terminal_invis_device), the Hive assault in three groups (the first thrall squads with a heavy, then thrall[0] with troopers 02a and b and a heavy, then thrall[1] with troopers 03a to c and a heavy) and the finish placement (obj_placement_m4_finish). Which objective each belongs to is ours; the group order is capture. The auto door (o_auto_door02) is created open (device position 1) as the mission starts (the value is the reference's, the place ours), the two satellite objects go to 0 and then 1 (3 s apart) and the o2 console to 0.28 once used, all the 56578 reference script's values and order; the console's flicker is not written. Not written: the other thrall elements (thrall[2] to [4]), the other troopers and heavies, the second thrall and landing squads (sq_hive_assault_thrall_first3, sq_t2_*, sq_ds_*), the sniper squad, the spawn monitors (pm_*), the wave announce sequence and action points, the squad groups and what places any of them (trigger firing is never on the wire).`,
      extraDecls: [`${W}_interact obj_placement_m4_o2`, `${W}_interact obj_placement_m4_finish`],
      body(e) {
        
        e.obj("o_auto_door02", "o_hei_satellite_event_a01", "o_hei_satellite_event_a02", "o_terminal_invis_device");
        e.mon("pm_refresh_corridor01", "pm_corridor01c_spawn", "pm_corridor01d_spawn", "pm_refresh_corridor02", "pm_refresh_outdoor_enc01", "pm_outdoor_enc_start", "pm_outdoor_enc_wave02", "pm_refresh_guards01");
        e.decl("objective", "obj_dome_c_m4_fallen");
        e.decl("objective", "obj_dome_c_m4_hive");
        e.decl("sequence", "seq_hive_wave_announce");
        const fallen = ["sq_fallen_corridor01a", "sq_fallen_corridor01b", "sq_fallen_corridor01c1", "sq_fallen_corridor01d", "sq_fallen_corridor02a", "sq_fallen_corridor02b", "sq_fallen_flank01", "sq_fallen_raised01", "sq_fallen_landing01", "sq_fallen_controlentrance01", "sq_fallen_controlentrance_shanks", "sq_fallen_controlentrance_guards", "sq_fallen_ctrlambush01", "sq_fallen_ctrlambush02", "sq_fallen_ctrlambush03"];
        const hive = ["sq_hive_assault_thrall_first1", "sq_hive_assault_thrall_first2", "sq_hive_assault_heavy01a", "sq_hive_assault_trooper02a", "sq_hive_assault_trooper02b", "sq_hive_assault_heavy02a", "sq_hive_assault_trooper03a", "sq_hive_assault_trooper03b", "sq_hive_assault_trooper03c", "sq_hive_assault_heavy03a"];
        e.sq(...fallen, ...hive, "sq_hive_assault_thrall");
        return `# The 56578 reference script points each side's squads at its own AI objective as the bundle starts and gives every squad a task before
# it is placed or moved on; without one a placed squad stands where it spawned (the patrols stood still and then ran at the player). The
# Fallen corridors, landing and control-room guards and the three Hive waves follow its order, waits and monitors. Not written: the
# Fallen skiff and the Hive ships (command scripts), so a squad the reference drops from a ship is placed at that moment instead.
# the auto door opens as the mission starts, with nothing to wait for: the value 1 is the 56578 reference script's, the place is
# ours (the reference does it at the bundle's startup, and the party meets this door before the control level's phase)
def open_auto_door():
    o_auto_door02.create()
    o_auto_door02.set_device_position(1)
    for sq in [${fallen.join(", ")}]:
        sq.set_objective(obj_dome_c_m4_fallen)
    for sq in [${hive.join(", ")}, sq_hive_assault_thrall[0], sq_hive_assault_thrall[1]]:
        sq.set_objective(obj_dome_c_m4_hive)
    place_on_task(sq_fallen_corridor01a, ${T("t_corridor01")})
    place_on_task(sq_fallen_corridor01b, ${T("task_1")})
    place_on_task(sq_fallen_corridor02a, ${T("task_2")})
    place_on_task(sq_fallen_corridor02b, "0x3C7C73C1")

def place_on_task(sq, task):
    sq.set_task(task)
    sq.place()

def outside():
    return pm_refresh_outdoor_enc01.test_any_inside() or pm_outdoor_enc_start.test_any_inside()

def past_corridor01():
    return pm_corridor01d_spawn.test_any_inside() or pm_refresh_corridor02.test_any_inside() or outside()

def begin_corridors():
    sc_control_fights.wake()

script sc_control_fights():
    sleep(6)
    sq_fallen_corridor01a.set_task(${T("task_4")})
    # each step also goes on once the player is past it (the reference's guard for a run that skips a volume)
    sleep_until(pm_refresh_corridor01.test_any_inside() or past_corridor01())
    sq_fallen_corridor01a.set_task(${T("t_corridor01")})
    sleep_until(pm_corridor01c_spawn.test_any_inside() or past_corridor01())
    place_on_task(sq_fallen_corridor01c1, ${T("t_corridor01_1")})
    place_on_task(sq_fallen_corridor01d, ${T("t_corridor01b")})
    sleep_until(sq_fallen_corridor02a.alive_count() == 0 or outside())
    sq_fallen_corridor02a.set_task(${T("t_corridor02a")})
    sq_fallen_corridor02b.set_task(${T("t_corridor02a")})
    sleep_until(outside())
    for sq in [sq_fallen_corridor01a, sq_fallen_corridor01b, sq_fallen_corridor01c1, sq_fallen_corridor01d, sq_fallen_corridor02a, sq_fallen_corridor02b]:
        sq.set_task(${T("task_5")})
    place_on_task(sq_fallen_flank01, ${T("t_raised01")})
    place_on_task(sq_fallen_raised01, "0x3FB06BC8")
    place_on_task(sq_fallen_landing01, ${T("task")})  # the reference drops it from the skiff
    sleep(5)
    sleep_until(sq_fallen_flank01.alive_count() <= 1)
    sq_fallen_landing01.set_task(${T("t_flank01")})
    sq_fallen_flank01.set_task(${T("t_flank01")})
    sleep_until(sq_fallen_flank01.alive_count() == 0)
    sleep(6)
    sq_fallen_landing01.set_task(${T("t_landing01")})
    sq_fallen_flank01.set_task(${T("t_landing01")})
    sq_fallen_raised01.set_task(${T("t_landing01")})
    place_on_task(sq_fallen_controlentrance01, ${T("t_controlentrance01_1")})
    place_on_task(sq_fallen_controlentrance_shanks, ${T("t_controlentrance01b")})
    place_on_task(sq_fallen_controlentrance_guards, ${T("t_controlentrance01")})
    sleep_until(pm_refresh_guards01.test_any_inside())
    sq_fallen_controlentrance01.set_task(${T("task_3")})
    place_on_task(sq_fallen_ctrlambush01, ${T("t_ctrlambush")})
    place_on_task(sq_fallen_ctrlambush03, ${T("t_ctrlambush")})
    place_on_task(sq_fallen_ctrlambush02, ${T("t_ctrlambush")})
    sleep(5)
    sq_fallen_controlentrance01.set_task(${T("t_controlentrance01")})

def arm_o2():
    obj_placement_m4_o2.arm()

def o2_used():
    return obj_placement_m4_o2.used()

def o2_disarm():
    obj_placement_m4_o2.disarm()

# the console: device position 0.28 once it is used (the 56578 reference script's value; its flicker afterwards is not written)
def begin_console():
    sc_o2_console_state.wake()

script sc_o2_console_state():
    sleep_until(obj_placement_m4_o2.used())  # ours: the console shows its state once a player has used it
    obj_placement_m4_o2._object.set_device_position(0.28)

def begin_assault():
    o_hei_satellite_event_a01.create()
    o_hei_satellite_event_a02.create()
    o_terminal_invis_device.create()
    sc_satellites.wake()
    sc_hive_assault_run.wake()

# the two satellite objects: device position 0 as they appear, then 1 and, 3 s later, 1 (the 56578 reference script's values and
# 3 s; the reference writes the first 1 once the terminal device exists, which is here)
script sc_satellites():
    o_hei_satellite_event_a01.set_device_position(0)
    o_hei_satellite_event_a02.set_device_position(0)
    o_hei_satellite_event_a01.set_device_position(1)
    sleep(3)  # the 56578 reference script's timing
    o_hei_satellite_event_a02.set_device_position(1)

# The three Hive waves in the reference's order and gaps. Ours: the ships are not written, so each squad is placed where the ship would drop it;
# the reference waits for the party to cross the wave02 monitor first, and ends the phase when the last wave is down.
script sc_hive_assault_run():
    sleep_until(pm_outdoor_enc_wave02.test_any_inside())
    sleep(14)  # the two fly-bys (1 s apart) and the first ship's approach, 12 s
    place_on_task(sq_hive_assault_thrall_first1, ${T("t_thrall_1")})
    place_on_task(sq_hive_assault_thrall_first2, ${T("t_thrall_1")})
    seq_hive_wave_announce.start()
    sleep(5)
    place_on_task(sq_hive_assault_heavy01a, "0x56D7ABC2")
    sleep(3)
    # the second wave
    sleep_until(sq_hive_assault_thrall_first2.alive_count() == 0)
    sleep(21)
    place_on_task(sq_hive_assault_thrall[0], ${T("t_thrall_1")})
    sleep(5)
    place_on_task(sq_hive_assault_trooper02a, ${T("t_anchors")})
    sleep(3)
    place_on_task(sq_hive_assault_trooper02b, ${T("t_anchors")})
    sleep(4)
    place_on_task(sq_hive_assault_heavy02a, ${T("task_7")})
    sleep(3)
    # the third
    sleep_until(sq_hive_assault_trooper02a.alive_count() == 0)
    sleep_until(sq_hive_assault_trooper02b.alive_count() == 0)
    sleep(1)
    place_on_task(sq_hive_assault_thrall[1], ${T("t_thrall_1")})
    sq_hive_assault_trooper02a.set_task(${T("task_4")})
    sq_hive_assault_trooper02b.set_task(${T("task_4")})
    sq_hive_assault_heavy01a.set_task(${T("task_4")})
    sleep(12)
    place_on_task(sq_hive_assault_trooper03a, ${T("task")})
    sleep(3)
    place_on_task(sq_hive_assault_trooper03b, ${T("task")})
    sleep(3)
    place_on_task(sq_hive_assault_trooper03c, ${T("task")})
    sleep(5)
    place_on_task(sq_hive_assault_heavy03a, ${T("task_6")})
    sleep(14)
    sq_hive_assault_trooper03a.set_task(${T("task_4")})
    sq_hive_assault_trooper03b.set_task(${T("task_4")})
    sq_hive_assault_trooper03c.set_task(${T("task_4")})

# the reference ends the phase once the Knight has dropped and the last wave is dead
def assault_seen():
    return sq_hive_assault_heavy03a.alive_count() > 0

def assault_cleared():
    return sq_hive_assault_trooper03a.alive_count() + sq_hive_assault_trooper03b.alive_count() + sq_hive_assault_trooper03c.alive_count() + sq_hive_assault_heavy03a.alive_count() == 0

def arm_finish():
    obj_placement_m4_finish.arm()

# the finish is done by the area, not by a use: its flag goes with the objective
def disarm_finish():
    obj_placement_m4_finish.disarm()`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("last_array.mjs")) console.log(JSON.stringify(build(spec)));
