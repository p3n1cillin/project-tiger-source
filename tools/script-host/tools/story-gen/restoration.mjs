// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { buildBatch9 } from "./batch9_common.mjs";
import { INTERACT_CLASS } from "./common.mjs";

export const W = "act_cosmo_m0_5_hangar";

const PLACE = "bundle_d7f68da0";
const AMB = "bundle_7556a7bb";
const FALLEN = "bundle_b41e2f1d";
const LINES = "bundle_0de80b0d";

const AMBIENT_SQUADS = ["sq_amb_fallen_north_2", "sq_amb_fallen_south_1"];
const VANDALS = ["sq_amb_fallen_vandal_1", "sq_amb_fallen_vandal_2", "sq_amb_fallen_vandal_3"];
const ULTRA = "sq_amb_fallen_ultra";

// Open values (ours, not from the game). The shared objective classes use a 15-second stand-in limit for dialogue only; here each squad is
// tracked from its own placement so an early kill still counts if the next squad has yet to spawn. A squad's alive_count() is held up by the
// kills the host credited (a count the client reports dropping does not lower it by itself, and a drop with no kill report is never
// credited), so the client's own raw count (count_at_firing_area()) at 0 also counts, the way Chamber of Night's wizards do (moon_m5.mjs).
// No wait ends on a clock. A script cannot tell a squad the client reported from one it never did: both alive_count() and
// count_at_firing_area() answer the roster count a squad is seeded with at placement until a report replaces it (read in the activity host's
// replay of both ambient squads, the Ultra and the Vandals), so a cap that applied only to an unreported squad cannot be written, and a cap
// that applied to all would complete the mission on a timer for a squad the client does report. A squad the client never reports therefore
// holds the mission, and the script says so every logEvery s (the log names the squad).
const OV = {
  holdZero: 3, // s (open value, ours; the Sword of Crota ogre's pattern): a count at 0 must hold this long (a squad spawned in stages dips to 0)
  logEvery: 60, // s (open value, ours): how often a wait on a squad writes a script line
};

const GONE = `# Stand-ins (ours; which actor/what completes this is not in our data). A squad is gone when credited kills took alive_count() to 0, or when the
# client's own raw count reads 0, and either has held for ${OV.holdZero} s (a squad that spawns in stages dips to 0 on the way). The wait starts once alive_count() and the raw
# count reads above 0, so a 0 the client reported before the squad spawned is not a kill. No wait has a cap: a squad the client reports is
# waited on for as long as it stands, and a squad it never reports holds the mission (a script line names it every ${OV.logEvery} s).
def squad_fell(sq):
    return sq.alive_count() == 0 or sq.count_at_firing_area() == 0

def sleep_until_gone(sq, name):
    sleep_until(sq.alive_count() > 0 and sq.count_at_firing_area() > 0)
    print("restoration: " + name + " is placed, waiting for it to fall (no cap)")
    fell = false
    while not fell:
        sleep_until(squad_fell(sq))
        sleep_until_timeout(not squad_fell(sq), ${OV.holdZero})
        if squad_fell(sq):
            fell = true
    return 0`;

function trackClear(encounter, squads) {
  encounter.sq(...squads);
  for (const squad of squads) encounter.bools.push(`${squad}_cleared = false`);
  return squads.map((squad) => `script watch_${squad}():
    log_${squad}.wake()
    rc = sleep_until_gone(${squad}, "${squad}")
    ${squad}_cleared = true

script log_${squad}():
    while not ${squad}_cleared:
        sleep(${OV.logEvery})
        if not ${squad}_cleared:
            print("restoration: ${squad} has not fallen yet (no credited kills and no raw client count of 0 for it)")`).join("\n\n");
}

function placeTracked(squad, objective, task) {
  const command = task ? `    ${squad}.set_task("${task}")\n` : "";
  return `    ${squad}_cleared = false
    ${squad}.set_objective(${objective})
${command}    ${squad}.place()
    watch_${squad}.wake()`;
}

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["delta_s", "cosmo_m0_5_phase00_delta_s"],
  pad: 30,
  extraClasses: [[`${W}_interact`, INTERACT_CLASS(W, "The two Restoration placements use the interaction flag recorded as their object import identifier. Ours: arming forgets a use that came before it (clear()), so a use of the second placement before it was armed cannot release its wait.").replace("def arm():\n    _object.create()", "def arm():\n    _use.clear()\n    _object.create()")]],
  encountersComment: "The slice-56 placement bundle, the two slice-104 encounter bundles and the dialogue bundle are bound by their 56578 export group ids.",
  rootComment: "Restoration, activity 166. Authored for the 56578 content rows. The 51539 live capture shows the opening interactions, the travel from the Steppes to the hangar and the squads served there. The 56578 Fukugen Daihon reference supplies the phase order, combat gates and the pacing of the waves and sequences. See the README for the loot stand-in.",
  regionsComment: "The capture starts in delta_s (slice set 56) and reaches hangar (104) during phase 1. The hangar phase declares its destination region and waits for the bound entry trigger before placing its squads.",
  phases: [
    {
      name: "cosmo_m0_5_phase00_delta_s",
      region: "delta_s",
      short: "use the two Ghost placements",
      comment: "Each objective ends on use of its own placement. The export supplies the object and filter rows and the import identifiers that match the activity flags in the live capture. The flare and the dialogue follow the 56578 reference. The marker remains with the first placement as in the preceding generator.",
      objectives: ["obj_m0_5_o1", "obj_m0_5_o2"],
      decls: [["object", "o_crashed_ship_flare"]],
      encs: [PLACE, LINES],
      body: `${READY}
o_crashed_ship_flare.create()
${LINES}.start_intro()
sleep(1.3)  # 56578 reference: pace the first objective
${LINES}.queue_opening_line()
obj_m0_5_o1.announce()
${PLACE}.arm_first()
sleep_until(${PLACE}.first_used())
${PLACE}.disarm_first()
o_crashed_ship_flare.delete_object()
obj_m0_5_o1.finish()
${LINES}.after_first_scan()
obj_m0_5_o2.announce()
${PLACE}.arm_second()
sleep_until(${PLACE}.second_used())
${PLACE}.disarm_second()
obj_m0_5_o2.finish()
${LINES}.after_second_scan()`,
    },
    {
      name: "cosmo_m0_5_phase01_hangar",
      region: "hangar",
      short: "reach the hangar and kill the Ultra",
      comment: "The hangar location trigger gates the opening encounter. Both placed ambient squads must be seen alive and then clear before the Ultra arrives. The travel objective clears as the Ultra appears. Stand-in: the loot objective waits for the Ultra's death because the activity host has no Restoration pickup event for the sidecar. The reference requires the loot pickup.",
      objectives: ["obj_m0_5_goto_hangar", "obj_m0_5_loot"],
      areas: { obj_m0_5_goto_hangar: "hangar" },
      decls: [["location", "hangar"]],
      encs: [AMB, FALLEN, LINES],
      body: `${LINES}.start_hangar()
obj_m0_5_goto_hangar.announce()
sleep_until(obj_m0_5_goto_hangar.reached())
${LINES}.hangar_entered()
${AMB}.place_ambient()
sleep_until(${AMB}.ambient_cleared())
${FALLEN}.begin_reinforcements()
sleep_until(${FALLEN}.ultra_seen())
obj_m0_5_goto_hangar.finish()
${LINES}.announce_reinforcements()
obj_m0_5_loot.announce()
sleep_until(${FALLEN}.ultra_dead())  # stand-in: the Ultra kill takes the place of the unsupported pickup
obj_m0_5_loot.finish()`,
    },
    {
      name: "cosmo_m0_5_phase02_hangar",
      region: "hangar",
      short: "clear the three Vandals",
      comment: "The 56578 reference assigns the generic objective to the three Vandal squads. Each must have been seen alive and then reported at zero. The 2.1 s after the clear and the 1.6 s between the closing cues are the reference's pacing.",
      objectives: ["obj_m0_5_generic"],
      encs: [FALLEN, LINES],
      body: `${LINES}.stop_hangar_music()
obj_m0_5_generic.announce()
sleep_until(${FALLEN}.vandals_cleared())
obj_m0_5_generic.finish()
${LINES}.before_results()
set_activity_complete()
${LINES}.play_outro()
c_lifetime_script_utilities.get_lifetime_sensor().end_game(30)  # 56578 reference: results duration`,
    },
  ],
  encounters: [
    {
      bundle: PLACE,
      id: 0xd7f68da0,
      header: "The crash and beacon interactions use the placements and filters served by the public Steppes instance. The mission arms each in turn.",
      extraDecls: [`${W}_interact obj_placement_m0_5_o1`, `${W}_interact obj_placement_m0_5_o2`],
      body(e) {
        e.obj("o_m0_5_map_marker");
        return `def arm_first():
    obj_placement_m0_5_o1.arm()
    o_m0_5_map_marker.create()

def first_used():
    return obj_placement_m0_5_o1.used()

def disarm_first():
    obj_placement_m0_5_o1.disarm()

def arm_second():
    obj_placement_m0_5_o2.arm()

def second_used():
    return obj_placement_m0_5_o2.used()

def disarm_second():
    obj_placement_m0_5_o2.disarm()`;
      },
    },
    {
      bundle: AMB,
      id: 0x7556a7bb,
      header: "The two hangar ambient squads that change in the live capture. They use the bundle's own AI objective. The remaining ambient squads and fallback trigger are outside this encounter.",
      body(e) {
        const objective = e.decl("objective", "obj_hangar_amb_fallen");
        const trackers = trackClear(e, AMBIENT_SQUADS);
        return `def place_ambient():
${AMBIENT_SQUADS.map((squad) => placeTracked(squad, objective)).join("\n")}

def ambient_cleared():
    return ${AMBIENT_SQUADS.map((squad) => `${squad}_cleared`).join(" and ")}

${GONE}

${trackers}`;
      },
    },
    {
      bundle: FALLEN,
      id: 0xb41e2f1d,
      header: "The Ultra and the first three Vandal squads are the reinforcements seen in the live capture. The 56578 reference supplies the stagger and the task selections. The task hashes belong to this bundle's AI objective in the export.",
      body(e) {
        const objective = e.decl("objective", "obj_hangar_m0_5_fallen");
        e.obj("o_ultra_audio");
        e.bools.push("ultra_placed = false");
        const trackers = [trackClear(e, [ULTRA]), trackClear(e, VANDALS)].join("\n\n");
        return `def begin_reinforcements():
    ultra_placed = false
    ${[ULTRA, ...VANDALS].map((squad) => `${squad}_cleared = false`).join("\n    ")}
    sc_reinforcements.wake()

def ultra_seen():
    return ultra_placed and ${ULTRA}.alive_count() > 0

def ultra_dead():
    return ${ULTRA}_cleared

def vandals_cleared():
    return ${VANDALS.map((squad) => `${squad}_cleared`).join(" and ")}

script sc_reinforcements():
    o_ultra_audio.create()
    sleep(2.2)
${placeTracked(ULTRA, objective, "0x56A597B9")}
    ultra_placed = true
    o_ultra_audio.delete_object()
    sleep(5)
${placeTracked(VANDALS[0], objective, "0x1CFA66C9")}
    sleep(0.5)
${placeTracked(VANDALS[1], objective, "0x1CFA66C9")}
    sleep(1.3)
${placeTracked(VANDALS[2], objective, "0x1CFA66C9")}
    sleep(1.8)
    ${ULTRA}.set_task("0x56A597B8")
    sleep(0.1)
    ${ULTRA}.set_task("0x357DB49D")

${GONE}

${trackers}`;
      },
    },
    {
      bundle: LINES,
      id: 0x0de80b0d,
      header: "Dialogue and music rows from the 56578 export. All delays and cue masks here follow the 56578 Fukugen Daihon reference.",
      body(e) {
        for (const name of [
          "seq_m_intro", "seq_m_cue1", "seq_m_ascent", "seq_d_o1_s01", "seq_d_o1_s02",
          "seq_d_o2_s02", "seq_d_o2_s04", "seq_d_o2_s05", "seq_d_o2_s06",
          "seq_d_o4_s01", "seq_d_o4_s02", "seq_d_o4_s03", "seq_d_o4_s05",
        ]) e.decl("sequence", name);

        return `def start_intro():
    seq_m_intro.start()

def queue_opening_line():
    sc_opening_line.wake()

script sc_opening_line():
    sleep(1.3)
    seq_d_o1_s01.start()

def after_first_scan():
    seq_d_o1_s02.start()
    sleep(27.4)
    seq_d_o2_s02.start()
    seq_d_o2_s04.start()

def after_second_scan():
    seq_d_o2_s04.stop()
    seq_d_o2_s05.start()
    sleep(7.8)
    seq_d_o2_s06.start()
    sleep(2.9)

def start_hangar():
    seq_m_cue1.start()
    seq_m_cue1.set_switch_mask(3)
    seq_d_o4_s01.start()
    seq_d_o4_s02.start()

def hangar_entered():
    seq_m_cue1.set_switch_mask(7)

def announce_reinforcements():
    sleep(2.1)
    seq_m_cue1.set_switch_mask(15)
    seq_d_o4_s03.start()
    sleep(2.9)

def stop_hangar_music():
    seq_m_cue1.stop()

def before_results():
    seq_d_o4_s01.stop()
    seq_d_o4_s02.stop()
    sleep(2.1)

def play_outro():
    seq_m_ascent.start()
    sleep(1.6)
    seq_d_o4_s05.start()`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("restoration.mjs")) console.log(JSON.stringify(buildBatch9(spec)));
