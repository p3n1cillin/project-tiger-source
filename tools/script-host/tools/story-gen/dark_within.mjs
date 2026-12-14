// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY, build } from "../strike-gen/build.mjs";
import { fnv1 } from "../strike-gen/h.mjs";
import { INTERACT_CLASS } from "./common.mjs";

export const W = "act_cosmo_m1_dome_a";
const P0 = "cosmo_m1_phase00_dome_a";
const P1 = "cosmo_m1_phase01_dome_a";
const PE = "cosmo_m1_phase_end";
const HIVE = "enc_dome_a_m1";
// No name was found for the two road bundles: each is a file named for its group id (ours).
const TANK = "bundle_51f665ba";
const ROAD = "bundle_6071a5f0";
// The sequence bundle (group id 0x8bd80dbe; the reference's file for it has no known name): the Ghost's lines and the music.
const LINES = "bundle_8bd80dbe";

// Generator option (OFF): the two road bundles' squads (the tank, the dropship tank and the road and sea squads) are ours, not the
// reference's, and the activity host holds their rows back (they are not in the world's list). With D1_GEN_DARK_WITHIN_ROAD=1 the
// first phase places them again.
const ROAD_PLACEMENT = (process.env.D1_GEN_DARK_WITHIN_ROAD ?? "").trim() === "1";
const ROAD_CALLS = ROAD_PLACEMENT ? `${TANK}.place_tank()\n${ROAD}.place_road()\n` : "";

// The tasks the reference gives the Hive squads, by hash (each is a task of obj_hive_dome_a01 in the content export; the export is
// checked by the tests). "task" and "task_3" are written as their FNV-1.
const T = {
  thrallFrozen: '"0x0A52BC0C"', troopersFrozen: '"0x8F0587D7"', thrallIntro: '"0xC0A49850"', troopersIntro: hexName("task_3"),
  troopers02: '"0x8F0587DE"', troopersForce: '"0x2B7C8512"', front03: '"0x355B0386"', back01: '"0x8E05866A"', wizard1: '"0x8F0587D6"',
  front02: hexName("task"), wizard2: '"0x8F0587D9"', front3: '"0x8E058669"', front4: '"0x8F0587DD"', rush01: '"0x185D6C4D"',
  rush02: '"0x8F0587DA"', back02: '"0x537FECCB"',
};
function hexName(name) {
  return `"0x${(fnv1(name) >>> 0).toString(16).toUpperCase().padStart(8, "0")}"`;
}

export const spec = {
  world: W,
  objectiveImmediate: true,
  phaseBundle: W,
  start: ["delta_s", P0],
  pad: 28,
  extraClasses: [[`${W}_interact`, INTERACT_CLASS(W, "Used by the basement placement (obj_placement_m1_o1b).")]],
  encountersComment: `The encounters are the mission's own bundles. One has a name (the FNV-1 of the file name is the bundle's group id; the name was recovered by hashing candidates against the export's group ids, see the README); the two road bundles have none and are files named for their group id. The sequence bundle (0x8bd80dbe, no name found) is written: the Ghost's lines and the music intro the reference starts when the party is ready.`,
  rootComment: `The Dark Within (world ${W}; activity 168 and the activities that name the same world). The root starts nothing of its own: it declares the three phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the place of the last phase (${PE}) is inferred; the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's Ghost lines the reference starts when the party is ready or from its mission file are written (the sequence bundle); its cinematics and checkpoints are not.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: delta_n is slice set 48, delta_s 56, dome_a 64). One run of the live capture (Xbox 360, build 51539; label capture) shows the party start in slice 56 (the activity table's start; its private start, 8, is never seen in that run) and move 56, 48, 64. The first phase plays in the start slice, the later ones in dome_a (64), the slice their names carry; the first objective is announced in 56 and again on entering 64. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: P0,
      region: "delta_s",
      short: "the dome, the basement (the start)",
      comment: `the start, so once the party is ready the activity goes live here. Three objectives in the order one run of the live capture shows them: obj_m1_o1a (a volume with its own trigger, active in the start slice 56 and announced again on entering 64; that its trigger is done when the party is in the volume is inferred from the row names), obj_m1_o1b (begun at once, held 6.9 s after it completes and ended silently; no trigger of its own; the basement's placement, an object with an interactable, and the basement squads belong to it, ours: the capture shows the squads of the Hive bundle served once slice 64 is entered, not which objective they belong to) and obj_m1_o1c (a volume with its own trigger). The tank and road bundles are served by the capture from the start until slice 64 is entered; the script does not place their squads (ours, and the activity host holds their rows back; set D1_GEN_DARK_WITHIN_ROAD=1 when generating to place them as the first objective starts). The phase's monitor pm_dome_a is declared. The Ghost's lines follow the 56578 reference script's order and timing: five lines and the music start when the party is ready (the lines bundle), the first of the mission 1.5 s plus 1.3 s after that (seq_d_o1_s015), the line that sends the player to the door (seq_d_o2_s02) as the first objective is reached, the scan line (seq_d_o2_s03) once that one is done (waiting at most 30 s, the reference script's timeout), three of the early lines stop 5 s after the first objective ends, and the line on reaching the basement (seq_d_o3_s012) as the third is reached. Trigger firing is never on the wire: what completes obj_m1_o1b is ours (the placement's use).`,
      hardWipe: true,
      objectives: ["obj_m1_o1a", "obj_m1_o1b", "obj_m1_o1c"],
      monitors: ["pm_dome_a"],
      decls: [["location", "dome_a"]],
      encs: [TANK, ROAD, HIVE, LINES],
      body: `${READY}
${LINES}.begin_lines()
sleep(1.5)  # the 56578 reference script's timing: the first line and the first objective start after it
${LINES}.first_line()
obj_m1_o1a.announce()
${ROAD_CALLS}sleep_until(obj_m1_o1a.reached())
${LINES}.door_line()
obj_m1_o1a.finish()
sleep(5)  # the 56578 reference script's timing
${LINES}.stop_early_lines()
obj_m1_o1b.announce_now()  # the reference begins it at once, with no incoming step
${HIVE}.begin_basement()
sleep_until(${HIVE}.placement_used())
obj_m1_o1b.complete_now()
sleep(6.9)  # the 56578 reference script's timing: the objective stays up while the scan runs
obj_m1_o1b.end_silent()
sleep(5)  # the 56578 reference script's timing
obj_m1_o1c.announce()
sleep_until(obj_m1_o1c.reached())
${LINES}.basement_line()
obj_m1_o1c.finish()`,
    },
    {
      name: P1,
      region: "dome_a",
      short: "the upper dome",
      comment: `the upper dome. One objective, obj_m1_o2 (no trigger of its own; the phase's volume tv_obj_m1_o2 and its action point ap_o2_fallback are not written): the upper Hive squads of the encounter bundle are placed, in the order one run of the live capture serves them, and the objective is done shortly after the Hive wizard (sq_hive_upper_wizard01) has appeared and then died, not once every upper squad is dead. That is the original mission script's flow, as order and value: the wait for the wizard to stand and then fall, 0.8 s, then the objective ends. The original's ending stops three of the mission's lines and music cues and ends the objective silently, as this script does.`,
      hardWipe: true,
      objectives: ["obj_m1_o2"],
      encs: [HIVE, LINES],
      body: `obj_m1_o2.announce()
${HIVE}.begin_upper()
sleep_until(${HIVE}.wizard_seen())
sleep_until(${HIVE}.wizard_dead())
sleep(0.8)  # from the original mission script: 0.8 s after the wizard dies
${LINES}.stop_upper_lines()
obj_m1_o2.complete_now()
obj_m1_o2.end_silent()  # the reference ends it silently`,
    },
    {
      name: PE,
      region: "dome_a",
      short: "the end (inferred last)",
      outro: true,
      comment: `the end of the mission. The phase row has no objective and no other row; it is placed after the upper dome (inferred). The flow is the original mission script's, as order and value: wait until a player is in the trigger volume on the upper floor's far side (pt_upper_rush02_spawn, a row of the Hive bundle, declared by the encounter), wait 1.7 s and complete the activity. The lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified; the restored scripts were not read for this folder).`,
      objectives: [],
      encs: [HIVE, LINES],
      body: `sleep_until(${HIVE}.far_side_reached())
${LINES}.outro()
sleep(1.7)  # from the original mission script: 1.7 s after the player is in the far-side trigger volume
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: HIVE,
      header: `The dome's Hive: the bundle ${HIVE} (slice set 64), served by one run of the live capture once slice 64 is entered. Written: the basement's placement (obj_placement_m1_o1b, an object with an interactable), the basement thrall and troopers (sq_hive_basement_thrall01, sq_hive_basement_troopers01, sq_hive_basement_troopers02), the basement door (o_door01), the four scare squads (sq_hive_scare02a to d), and the upper front, back, wizard and rush squads. Every squad is pointed at the bundle's one AI objective (obj_hive_dome_a01) and given its task by name, as the 56578 reference script does; no default task or default objective is needed. The basement's flow follows the reference's order and timing: once the keypad is used the console's device position is set to 0.4, 5.2 s later to 1, 1.1 s later the thrall and troopers are placed on their first tasks, 2.7 s later the door's device position is set to 1, 2.5 s later the scare squads come in three steps 0.5 s apart (02b; 02a and 02c; 02d); nothing opens or is placed before the use. Three player triggers drive the basement's waves as the reference does: the first (pt_spawn_hive_intro01) changes the thrall's task, announces the wave (seq_hive_wave_announce) and steps the music; the second (pt_spawn_hive_intro02) changes the first troopers' task and starts the Ghost's basement line; the third (pt_spawn_hive_intro02_force) puts the second troopers on their task and, 3.4 s later, the first troopers on a new one. The second troopers are not placed at any other time. The upper floor waits for pt_thrall_unfreeze (the top of the stairs), then follows the reference's tasks and waits: the wizard is placed at once, the second front squad 0.4 s later, the wizard's task changes 0.8 s after that, the first front squad is waited on (seen, then dead), the front squads change task 1.8 s and 3.5 s after that, the first rush squad joins, and 0.1 s and 0.7 s after the wizard dies the last rush and back squads get their tasks. A squad the reference only gives a task is placed by this script at the moment it first gets one (ours: the host places nothing by itself). No wait here has a timeout: if the client never reports a trigger, the script waits. The Ghost's upper-floor lines start on pt_upper_rush01_spawn (or the sequence bundle's own trigger for the same line) and pt_upper_wizard_fallback_disable. Not written: the first scare squad (sq_hive_scare01) and the tier-2 squads (sq_t2_*), which that run does not serve, the other spawn triggers and monitors, the action point, the squad groups and the firing areas. pt_upper_rush02_spawn, the trigger on the upper floor's far side, ends the mission.`,
      extraDecls: [`${W}_interact obj_placement_m1_o1b`, `encounter_handle ${LINES}`],
      body(e) {
        e.obj("o_door01");
        e.trig("pt_upper_rush02_spawn", "pt_spawn_hive_intro01", "pt_spawn_hive_intro02", "pt_spawn_hive_intro02_force", "pt_thrall_unfreeze", "pt_upper_rush01_spawn", "pt_upper_wizard_fallback_disable");
        e.decl("sequence", "seq_hive_wave_announce");
        e.decl("objective", "obj_hive_dome_a01");
        const squads = ["sq_hive_scare02a", "sq_hive_scare02b", "sq_hive_scare02c", "sq_hive_scare02d", "sq_hive_basement_thrall01", "sq_hive_basement_troopers01", "sq_hive_basement_troopers02", "sq_hive_upper_front01", "sq_hive_upper_front02", "sq_hive_upper_front03", "sq_hive_upper_back01", "sq_hive_upper_back02", "sq_hive_upper_wizard01", "sq_hive_upper_rush01", "sq_hive_upper_rush02"];
        for (const n of squads) e.decl("squad", n);
        return `def arm_squads():
    for sq in [${squads.join(", ")}]:
        sq.set_objective(obj_hive_dome_a01)

# a squad the reference only gives a task is placed here the first time it gets one (ours)
def place_on_task(sq, task):
    sq.set_task(task)
    sq.place()

def sleep_until_dead(sq):
    sleep_until(sq.alive_count() > 0)
    sleep_until(sq.alive_count() == 0)

def begin_basement():
    arm_squads()
    obj_placement_m1_o1b.arm()
    sc_basement.wake()
    sc_intro01.wake()
    sc_intro02.wake()
    sc_intro02_force.wake()

def placement_used():
    return obj_placement_m1_o1b.used()

script sc_basement():
    o_door01.create()
    sleep_until(obj_placement_m1_o1b.used())
    keypad = obj_placement_m1_o1b._object
    keypad.set_device_position(0.4)  # the 56578 reference script's value
    sleep(5.2)  # the 56578 reference script's timing, from one retail capture
    keypad.set_device_position(1)
    sleep(1.1)  # the 56578 reference script's timing, from one retail capture
    place_on_task(sq_hive_basement_thrall01, ${T.thrallFrozen})
    place_on_task(sq_hive_basement_troopers01, ${T.troopersFrozen})
    sleep(2.7)  # the 56578 reference script's timing, from one retail capture
    o_door01.set_device_position(1)
    sleep(2.5)  # the 56578 reference script's timing, from one retail capture
    sq_hive_scare02b.place()
    sleep(0.5)  # the 56578 reference script's timing, from one retail capture
    sq_hive_scare02a.place()
    sq_hive_scare02c.place()
    sleep(0.5)  # the 56578 reference script's timing, from one retail capture
    sq_hive_scare02d.place()

# the first basement trigger: the thrall moves, the wave is announced, the music steps up
script sc_intro01():
    sleep_until(pt_spawn_hive_intro01.is_triggered())
    sq_hive_basement_thrall01.set_task(${T.thrallIntro})
    seq_hive_wave_announce.start()
    ${LINES}.music_mask(7)

# the second basement trigger: the first troopers move, the Ghost's basement line starts
script sc_intro02():
    sleep_until(pt_spawn_hive_intro02.is_triggered())
    sq_hive_basement_troopers01.set_task(${T.troopersIntro})
    ${LINES}.basement_arrival_line()

script sc_intro02_force():
    sleep_until(pt_spawn_hive_intro02_force.is_triggered())
    place_on_task(sq_hive_basement_troopers02, ${T.troopers02})
    sleep(3.4)  # the 56578 reference script's timing
    sq_hive_basement_troopers01.set_task(${T.troopersForce})

def begin_upper():
    sc_upper.wake()
    sc_line_wizard.wake()
    sc_line_fallback.wake()

# the upper floor wakes when a player is at the top of the stairs; the wizard's death releases the rush
script sc_upper():
    sleep_until(pt_thrall_unfreeze.is_triggered())
    ${LINES}.music_mask(15)
    place_on_task(sq_hive_upper_front03, ${T.front03})
    place_on_task(sq_hive_upper_back01, ${T.back01})
    place_on_task(sq_hive_upper_wizard01, ${T.wizard1})
    sq_hive_upper_front01.place()
    sleep(0.4)  # the 56578 reference script's timing
    place_on_task(sq_hive_upper_front02, ${T.front02})
    sleep(0.8)  # the 56578 reference script's timing
    sq_hive_upper_wizard01.set_task(${T.wizard2})
    sleep_until_dead(sq_hive_upper_front01)
    sleep(1.8)  # the 56578 reference script's timing
    sq_hive_upper_front02.set_task(${T.front3})
    sq_hive_upper_front03.set_task(${T.front3})
    sleep(3.5)  # the 56578 reference script's timing
    sq_hive_upper_front02.set_task(${T.front4})
    sq_hive_upper_front03.set_task(${T.front4})
    place_on_task(sq_hive_upper_rush01, ${T.rush01})
    sleep_until_dead(sq_hive_upper_wizard01)
    sleep(0.1)  # the 56578 reference script's timing
    sq_hive_upper_wizard01.set_task(${T.wizard1})
    sleep(0.7)  # the 56578 reference script's timing
    place_on_task(sq_hive_upper_rush02, ${T.rush02})
    place_on_task(sq_hive_upper_back02, ${T.back02})

# the wizard's line: the reference's trigger, or the sequence bundle's own trigger for the same line
script sc_line_wizard():
    sleep_until(pt_upper_rush01_spawn.is_triggered() or ${LINES}.wizard_line_trigger_reached())
    ${LINES}.wizard_line()

script sc_line_fallback():
    sleep_until(pt_upper_wizard_fallback_disable.is_triggered())
    ${LINES}.upper_line()

# the wizard has appeared, then is dead (the original's order: it waits for one alive, then for none)
def wizard_seen():
    return sq_hive_upper_wizard01.alive_count() > 0

def wizard_dead():
    return sq_hive_upper_wizard01.alive_count() == 0

# a player is in the trigger volume on the upper floor's far side
def far_side_reached():
    return pt_upper_rush02_spawn.is_triggered()`;
      },
    },
    {
      bundle: LINES,
      id: 0x8bd80dbe,
      header: `The sequence bundle 0x8bd80dbe (no name found for it): the Ghost's lines and the music. Written: the lines and the music the 56578 reference script starts as soon as the party is ready (seq_d_o1_s018, seq_d_o1_s02, seq_d_o2_s015, seq_d_o2_s04, the music intro seq_m_intro and the music cue seq_m_cue1 with switch mask 3), in its order. The first phase calls the methods that start and stop the others the reference's mission starts and stops (the first line, the door line and the scan line, the basement line); the Hive encounter calls the music mask steps (7, then 15), the basement arrival line (seq_d_o3_s01), the wizard line (seq_d_o3_s016) and the upper-floor line (seq_d_o3_s05) on the point triggers the reference uses; the last phase starts the outro (seq_m_outro) on the far-side trigger; the second phase stops the basement line, the wizard line and the music cue when the wizard is dead. The stop and switch-mask calls are made as the reference makes them; the activity host does not send them to the client yet. The trigger pt_d_o3_s016_start is this bundle's own: the reference does not use it, the wizard line also starts on it (open: which trigger the retail game fires). Not written: seq_d_o3_s05_alt and the cue's three alternates.`,
      body(e) {
        for (const n of ["seq_d_o1_s015", "seq_d_o1_s018", "seq_d_o1_s02", "seq_d_o2_s015", "seq_d_o2_s02", "seq_d_o2_s03", "seq_d_o2_s04", "seq_d_o3_s01", "seq_d_o3_s012", "seq_d_o3_s016", "seq_d_o3_s05", "seq_m_intro", "seq_m_cue1", "seq_m_outro"]) e.decl("sequence", n);
        e.trig("pt_d_o3_s016_start");
        return `def begin_lines():
    seq_d_o1_s018.start()
    seq_d_o1_s02.start()
    seq_d_o2_s015.start()
    seq_d_o2_s04.start()
    seq_m_intro.start()
    seq_m_cue1.start()
    seq_m_cue1.set_switch_mask(3)

def first_line():
    sc_ghost_opening.wake()

script sc_ghost_opening():
    sleep(1.3)  # the 56578 reference script's timing
    seq_d_o1_s015.start()

# the line that sends the player to the door, then the scan line once it is done, waiting at most 30 s
# (the 56578 reference script's timeout)
def door_line():
    seq_d_o2_s02.start()
    sc_door_followup.wake()

script sc_door_followup():
    sleep_until_timeout(seq_d_o2_s02.is_done(), 30)
    seq_d_o2_s03.start()

def stop_early_lines():
    seq_d_o1_s018.stop()
    seq_d_o1_s02.stop()
    seq_d_o2_s015.stop()

def basement_line():
    seq_d_o3_s01.stop()
    seq_d_o3_s012.start()

def music_mask(mask):
    seq_m_cue1.set_switch_mask(mask)

def basement_arrival_line():
    seq_d_o3_s01.start()

def wizard_line():
    seq_d_o3_s016.start()

def wizard_line_trigger_reached():
    return pt_d_o3_s016_start.is_triggered()

def upper_line():
    seq_d_o3_s05.start()

def outro():
    seq_m_outro.start()

def stop_upper_lines():
    seq_d_o3_s012.stop()
    seq_d_o3_s016.stop()
    seq_m_cue1.stop()`;
      },
    },
    {
      bundle: TANK,
      id: 0x51f665ba,
      header: `The road's tank: in the bundle 0x51f665ba (no name found for it), served by one run of the live capture from the start until slice 64 is entered. Written: the tank (sq_tank) and the dropship tank (sq_dropship_tank). Not written: the ambient squad prefabs (amb_smpl_*, each a squad, an objective, a monitor and a volume), the skiff passenger, the placed object and its filter. Authored from the row names.`,
      body(e) {
        return `def place_tank():
    ${e.P("sq_tank", "sq_dropship_tank")}`;
      },
    },
    {
      bundle: ROAD,
      id: 0x6071a5f0,
      header: `The road's Fallen and Hive: in the bundle 0x6071a5f0 (no name found for it), served by one run of the live capture from the start until slice 64 is entered. Written: the Fallen and Hive road squads (sq_fallen_road01, sq_hive_road01), the Hive sea surface squads (sq_hive_sea_surface01 to 03) and the first three sea cave squads (sq_hive_sea_cave01 to 03). Not written: the fourth cave squad and the exploratory squad, which that run does not serve, the small cave ambient, the shore door device and the monitors. Authored from the row names.`,
      body(e) {
        return `def place_road():
    ${e.P("sq_fallen_road01", "sq_hive_road01", /^sq_hive_sea_surface0[1-3]$/, /^sq_hive_sea_cave0[1-3]$/)}`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("dark_within.mjs")) console.log(JSON.stringify(build(spec)));
