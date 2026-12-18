// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY, build } from "../strike-gen/build.mjs";
import { HDR, comment } from "../strike-gen/lib.mjs";

export const W = "mission_touchdown";
const P = "phase_touchdown_";
// No name was found for the mission's encounter bundles: each is a file named for its group id (ours).
const CAVE = "bundle_9405a5b0";
const COURT = "bundle_9e35e180";
const GUARD = "bundle_45de78dc";
const DEF = "bundle_9e7d3c02";
const ASL = "bundle_0c6ea3a4";

const CUTSCENE = `${HDR.trim()}
#
# es\\${W}\\${W}_cutscene.esu
#
${comment(`A cutscene as the bundle keeps it (row <group>._cinematic). Plays for the party and is done once every player has watched or skipped it. Our name for the class.`)}

cinematic _cinematic

def play():
    _cinematic.start()

def done():
    return _cinematic.is_done()
`;

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["shroud", `${P}cinematic_landing`],
  pad: 34,
  extraClasses: [[`${W}_cutscene`, CUTSCENE]],
  encountersComment: `The encounters are the mission's own bundles; none has a name found, so each is a file named for its group id. Which phase and objective a squad belongs to is ours; that one run of the live capture serves it, and from when to when, is capture (see the README).`,
  rootComment: `The Dreadnaught (world ${W}; activity 275 and the activities that name the same world). The root starts nothing of its own: it declares the six phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the places of the first phase (${P}cinematic_landing) and the last (${P}outro) are inferred; the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue and music sequences, its other cinematics and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: shroud is slice sets 128 and 129, which share one region hash, core is 72 and breech is 8). One run of the live capture (Xbox 360, build 51539; label capture) shows the party start in slice 129 (the landing cinematic) and move 129, 128, 72, 8. The first two phases play in shroud, the disable-core phase in core and the last three in breech. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  phases: [
    {
      name: `${P}cinematic_landing`,
      region: "shroud",
      short: "the landing cinematic (inferred first)",
      comment: `the start (inferred: the capture starts in slice 129, the landing cinematic, and the phase row holds only the cinematic and its objective row). Once the party is ready the activity goes live and the cinematic plays; the phase ends when it is done (a player watching or skipping it). What the cinematic shows is not written.`,
      objectives: [],
      instances: [[`${W}_cutscene`, "pf_cinematic_bookend"]],
      body: `${READY}
pf_cinematic_bookend.play()
sleep_until(pf_cinematic_bookend.done())`,
    },
    {
      name: `${P}infiltrate_shroud`,
      region: "shroud",
      short: "goto the core, find a path",
      comment: `the way into the shroud. The cave squads (cave1_h1_squad, cave2_h1_squad of bundle 0x9405a5b0, served from the start until slice 72 loads, capture) and the courtyard's door sentries and first summoner (bundle 0x9e35e180, served from the start until slice 8 loads, capture) are placed as the phase starts (ours). Four objective announcements in the order one run of the live capture shows: goto_core, find_path, goto_core again, then goto_core_fallback. What switches between them is not observed. Ours: find_path follows at once and is done at its own trigger; goto_core is announced again; and goto_core_fallback follows after a wait (one run of the live capture shows each fallback objective after its main one; what brings it is not observed, the phase's objective_fallback_trigger or a timer; the 60 s hold is an open value: ours) and is done at its own trigger. The phase's other trigger sets (platforms, caves, exploring, the ghost prompt) and nav points are not written.`,
      objectives: ["goto_core", "find_path", "goto_core_fallback"],
      encs: [CAVE, COURT],
      decls: [["trigger_volume", "fallback_volume"]],
      instances: [["player_trigger", "objective_fallback_trigger bind(fallback_volume)"]],
      body: `goto_core.announce()
${CAVE}.place_caves()
${COURT}.place_courtyard()
find_path.announce()
sleep_until(find_path.reached())
find_path.finish()
goto_core.announce()
sleep_until_timeout(objective_fallback_trigger.is_triggered(), 60)  # open value: ours
goto_core.finish()
goto_core_fallback.announce()
sleep_until(goto_core_fallback.reached())
goto_core_fallback.finish()`,
    },
    {
      name: `${P}disable_core`,
      region: "core",
      short: "goto the core, disable the shroud",
      comment: `the core. The three guard squads of bundle 0x45de78dc (guard01..03, the ambient guard-engaged task; served from the start until slice 8 loads, capture) are placed as the phase starts (ours). Three objectives in the order one run of the live capture shows: goto_core, goto_core_fallback and disable_shroud. None of the three has a trigger of its own (the rows hold none), so what completes them is ours, read from the phase's own trigger names: the view trigger (the party has the core in view) completes goto_core; one run of the live capture shows the fallback after its main one (the 60 s hold is an open value: ours), done at the view trigger or at the fallback trigger; disable_shroud is done once the shroud's three nodes (breech, passage, wall) have each had their capture trigger fire (inferred from the row names; one run of the live capture shows none of them). The phase's devices, ghost links, turret squads, shells, stun hop-on and look triggers are not written.`,
      objectives: ["goto_core", "goto_core_fallback", "disable_shroud"],
      decls: [
        ["trigger_volume", "view_volume"],
        ["trigger_volume", "fallback_volume"],
        ["trigger_volume", "breech_node_capture_volume"],
        ["trigger_volume", "passage_node_capture_volume"],
        ["trigger_volume", "wall_node_capture_volume"],
      ],
      instances: [
        ["player_trigger", "view_trigger bind(view_volume)"],
        ["player_trigger", "fallback_trigger bind(fallback_volume)"],
        ["player_trigger", "breech_node_capture_trigger bind(breech_node_capture_volume)"],
        ["player_trigger", "passage_node_capture_trigger bind(passage_node_capture_volume)"],
        ["player_trigger", "wall_node_capture_trigger bind(wall_node_capture_volume)"],
      ],
      encs: [GUARD, DEF],
      body: `goto_core.announce()
${GUARD}.place_guards()
${DEF}.begin_core()
sleep_until_timeout(view_trigger.is_triggered(), 60)  # open value: ours
goto_core_fallback.announce()
sleep_until(view_trigger.is_triggered() or fallback_trigger.is_triggered())
${DEF}.after_view()
goto_core.finish()
goto_core_fallback.finish()
disable_shroud.announce()
# the three nodes in the reference's order; the core falls 51 s after the last one, the objective ends 3 s after that
sleep_until(passage_node_capture_trigger.is_triggered())
${DEF}.after_passage()
sleep_until(wall_node_capture_trigger.is_triggered())
sleep_until(breech_node_capture_trigger.is_triggered())
${DEF}.after_breech_node()
sleep(48)
${DEF}.core_falls()
sleep(3)
disable_shroud.finish()`,
    },
    {
      name: `${P}goto_breech`,
      region: "breech",
      short: "investigate the Cabal, deploy the link",
      comment: `the breech. The breech task's squads of bundle 0x9e7d3c02 (breech_d1_squad, both anchors, the first minion; served from the start until slice 8 loads, capture) are placed as the phase starts (ours). Two objectives in the order one run of the live capture shows: investigate_cabal (a volume with its own trigger, active in slice 8) and deploy_link (no trigger of its own). What deploys the link is not observed: the 10 s wait is an open value, a placeholder of ours (the phase's placement object and its filter are not written).`,
      objectives: ["investigate_cabal", "deploy_link"],
      encs: [DEF, ASL],
      decls: [["location", "breech"]],
      body: `investigate_cabal.announce()
${DEF}.place_breech()
${DEF}.begin_retreat()
${ASL}.begin_breech()
sleep_until(investigate_cabal.reached())
sleep(3)
investigate_cabal.finish()
${ASL}.begin_assault()
deploy_link.announce()
sleep(10)  # open value: ours, nothing observed says what deploys the link
deploy_link.finish()
${ASL}.link_deployed()`,
    },
    {
      name: `${P}secure_breech`,
      region: "breech",
      short: "eliminate the Cabal",
      comment: `securing the breech. One objective, eliminate_cabal (no trigger of its own). The assault bundle's ten Cabal squads (cabal_w1s1..5, cabal_w2s1..5), which one run of the live capture serves to the end of the mission, are placed and the objective is done once they are dead (ours; which squads it counts is not observed). The heavy caches, the dustoff cinematic (lz_dustoff_cinematic) and the breech trigger are not written.`,
      objectives: ["eliminate_cabal"],
      encs: [ASL],
      decls: [["location", "breech"]],
      body: `${ASL}.begin_counterattack()
eliminate_cabal.announce()
sleep_until(${ASL}.assault_cleared())
eliminate_cabal.finish()`,
    },
    {
      name: `${P}outro`,
      region: "breech",
      short: "the end (inferred last)",
      outro: true,
      comment: `the end of the mission. Inferred: the phase row has no objective and no other row; it is placed last (one run of the live capture shows the activity completing after the last objective). The phase waits a short time and completes the activity. The lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified; the restored scripts were not read for this folder).`,
      objectives: [],
      body: `sleep(18)  # the 56578 reference script's waits before the end (6 s and 12 s)
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: CAVE,
      id: 0x9405a5b0,
      extraDecls: ["player_trigger shroud_trigger", "player_trigger hall_kickoff_trigger", "player_trigger hall_fallback_trigger"],
      header: `The caves: the encounter of phase_touchdown_infiltrate_shroud, in the bundle 0x9405a5b0 (no name found for it). Written (the 56578 reference script's values and order): the cave and hall squads that come at the shroud trigger, with their tasks, and the two lures with their triggers. Not written: the Taken effect, the other cave, exterior and hall squads, the monitors. Authored from the row names.`,
      body(e) {
        e.decl("objective", "infiltrate_objective");
        e.sq("cave2_h1_squad", "hall1_h1_squad");
        e.obj("hall_lure", "chasm_lure");
        return `# the cave and hall squads wait for the shroud trigger, with their tasks (the 56578 reference script's values); the lures stand while the party crosses the hall
def place_caves():
    cave2_h1_squad.set_objective(infiltrate_objective)
    hall1_h1_squad.set_objective(infiltrate_objective)
    sc_shroud_squads.wake()
    sc_lures.wake()

script sc_shroud_squads():
    sleep_until(shroud_trigger.is_triggered())
    place(cave2_h1_squad, "0x88697CA4")
    place(hall1_h1_squad, "0xC73B9F5D")

script sc_lures():
    hall_lure.create()
    sleep_until(hall_kickoff_trigger.is_triggered())
    chasm_lure.create()
    sleep(2)
    hall_lure.delete_object()
    sleep_until(hall_fallback_trigger.is_triggered())
    sleep(4)
    chasm_lure.delete_object()`;
      },
    },
    {
      bundle: COURT,
      id: 0x9e35e180,
      header: `The courtyard: the encounter of phase_touchdown_infiltrate_shroud, in the bundle 0x9e35e180 (no name found for it). Written: the three door sentries (the courtyard objective's door sentry task) and the first summoner, served by the capture from the start until slice 8 loads. Not written: the mezzanine, sentry, shard, blight and champion squads, the other summoners, the triggers and the objects. Authored from the row names.`,
      body(e) {
        return `def place_courtyard():
    ${e.P("door_sentry1_squad", "door_sentry2_squad", "door_sentry3_squad", "summoner1_squad")}`;
      },
    },
    {
      bundle: GUARD,
      id: 0x45de78dc,
      header: `The guards: the encounter of phase_touchdown_disable_core, in the bundle 0x45de78dc (no name found for it). Written: guard01_squad, guard02_squad and guard03_squad (the ambient objective's guard-engaged task), served by the capture from the start until slice 8 loads. Not written: the officers, hall and engine guards, the blight and champion squads, the triggers and the Taken effect objects. Authored from the row names.`,
      body(e) {
        return `def place_guards():
    ${e.P("guard01_squad", "guard02_squad", "guard03_squad")}`;
      },
    },
    {
      bundle: DEF,
      id: 0x9e7d3c02,
      extraDecls: ["player_trigger null_trigger", "player_trigger wall_trigger", "player_trigger breech_trigger"],
      header: `The core's defence: the encounter of phase_touchdown_disable_core and phase_touchdown_goto_breech, in the bundle 0x9e7d3c02 (no name found for it). Written (the 56578 reference script's values, order and waits): the intro minion, the wall, breech, transept and gateway squads at the three nodes, the core's fall, and the retreat. Not written: the Taken effect, the ring of blood's floor and its objects, the core gateway object, the dialogue sequences and the other triggers. Authored from the row names.`,
      body(e) {
        const sqs = ["intro_minion1_squad", "wall_minion1_squad", "wall_minion2_squad", "breech_minion1_squad", "breech_minion3_squad", "breech_anchor1_squad", "breech_anchor2_squad", "breech_summon1_squad", "breech_summon2_squad", "shroud_transept_minion0_squad", "shroud_transept_taken1_squad", "wall_transept_minion0_squad", "wall_transept_taken1_squad", "breech_transept_minion0_squad", "breech_transept_taken1_squad", "null_transept_minion0_squad", "null_transept_taken1_squad", "gateway_minion1_squad", "gateway_anchor1_squad", "transept_h1_squad"];
        e.decl("objective", "defend_objective");
        e.decl("objective", "transept_objective");
        e.sq(...sqs, "breech_d1_squad");
        return `# The nodes of the core, one handler per node, with the squads, tasks and waits of the 56578 reference script (its values and order). ours: the squads are
# pointed at their objective as the core phase starts, and the node triggers are read by the phase.
def begin_core():
    for sq in ${e.list(sqs.slice(0, 9))}:
        sq.set_objective(defend_objective)
    for sq in ${e.list(sqs.slice(9))}:
        sq.set_objective(transept_objective)
    place(intro_minion1_squad, "0xF5B47242")

def after_view():
    sleep(1)
    intro_minion1_squad.set_task("0x87B3B833")

def after_passage():
    sc_passage_wave.wake()

script sc_passage_wave():
    sleep(15)
    place(wall_minion1_squad, "0x8035DEA7")
    place(wall_minion2_squad, "0x8035DEA7")
    sleep(1)
    place(breech_anchor1_squad, "0xEE61A05E")
    place(breech_summon1_squad, "0x5C19FE06")
    sleep(8)
    place(shroud_transept_minion0_squad, "0x1ACD0C25")
    place(wall_transept_minion0_squad, "0x71FFF76C")
    place(breech_transept_minion0_squad, "0x9CAB2474")
    place(null_transept_minion0_squad, "0x27AD6437")
    sc_null_side.wake()
    sc_wall_side.wake()
    sc_breech_side.wake()

script sc_null_side():
    sleep_until(null_trigger.is_triggered())
    sleep(1)
    place(null_transept_taken1_squad, "0x01C718D9")
    sleep(3)
    null_transept_minion0_squad.set_task("0x01C718D9")

script sc_wall_side():
    sleep_until(wall_trigger.is_triggered())
    sleep(1)
    place(wall_transept_taken1_squad, "0x2C13E609")
    sleep(3)
    breech_anchor1_squad.set_task("0x23E66702")

script sc_breech_side():
    sleep_until(breech_trigger.is_triggered())
    sleep(1)
    place(breech_transept_taken1_squad, "0xC7CF30D1")

def after_breech_node():
    sc_breech_node_squads.wake()

script sc_breech_node_squads():
    sleep(3)
    place(shroud_transept_taken1_squad, "0x802903C0")
    sleep(3)
    place(gateway_anchor1_squad, "0x3FD4E60E")
    sleep(2)
    place(gateway_minion1_squad, "0x3FD4E60E")
    sleep(7)
    place(breech_anchor2_squad, "0xEE61A05E")
    place(breech_summon2_squad, "0x5C19FE06")
    sleep(2)
    breech_anchor2_squad.set_task("0x23E66702")
    sleep(6)
    breech_anchor1_squad.set_task("0xEE61A05E")
    breech_anchor2_squad.set_task("0xEE61A05E")
    sleep(2)
    place(breech_minion1_squad, "0x31570B4C")
    sleep(2)
    place(breech_minion3_squad, "0x31570B4C")

def core_falls():
    sleep(2)
    gateway_minion1_squad.set_task("0x5A26612F")
    gateway_anchor1_squad.set_task("0x5A26612F")

# the retreat: a second wave's squad 6 s into the breech phase, then the transept squads all fall back
def begin_retreat():
    sc_retreat_squads.wake()

script sc_retreat_squads():
    sleep(6)
    place(transept_h1_squad, "0xC1615B2C")
    sleep(4)
    for sq in [wall_transept_minion0_squad, wall_transept_taken1_squad, breech_transept_minion0_squad, breech_transept_taken1_squad, null_transept_minion0_squad]:
        sq.set_task("0x1AA01489")

def place_breech():
    pass`;
      },
    },
    {
      bundle: ASL,
      id: 0x0c6ea3a4,
      header: `The assault: the encounter of phase_touchdown_goto_breech and phase_touchdown_secure_breech, in the bundle 0x0c6ea3a4 (no name found for it). Written (the 56578 reference script's values, order and waits): the Cabal and Hive squads of the breech, the assault, the link's flag, the counterattack with the goliath and the stern door. Not written: the cutters and the goliath's pilots, the kickoff and approach triggers, the dustoff cinematic and the heavy caches. Authored from the row names.`,
      body(e) {
        e.bools.push("assault_done = false");
        const cabal = ["cabal_w1s1_squad", "cabal_w1s2_squad", "cabal_w1s3_squad", "cabal_w1s4_squad", "cabal_w2s1_squad", "cabal_w2s2_squad", "cabal_w2s3_squad", "cabal_w2s4_squad"];
        const hive = ["hive_intro_squad", "hive_w1s1_squad", "hive_w1s2_squad", "hive_w2s1_squad", "hive_w3s2_squad", "hive_w3s3_squad", "hive_w3s4_squad"];
        e.decl("objective", "assault_objective");
        e.sq(...cabal, ...hive, "goliath_squad");
        e.obj("door_stern", "flag", "playership_target");
        return `# The first Cabal and Hive squads stand at the breech as the phase begins, each with its task (the 56578 reference script's values and order); the stern door is
# ajar. ours: every squad is pointed at the assault's objective here, and the cutters' flight, the goliath's own entry and the heavy caches are not written.
def begin_breech():
    for sq in ${e.list([...cabal, ...hive, "goliath_squad"])}:
        sq.set_objective(assault_objective)
    door_stern.create()
    door_stern.set_device_position(0.4)
    for sq in [hive_intro_squad, hive_w1s1_squad, hive_w1s2_squad]:
        place(sq, "0x44E90289")
    for sq in [cabal_w1s1_squad, cabal_w1s2_squad, cabal_w1s3_squad]:
        place(sq, "0xE5135CA6")
    place(cabal_w1s4_squad, "0xF420502A")

# the assault begins: the first squads go for the party
def begin_assault():
    for sq in [hive_intro_squad, hive_w1s1_squad, hive_w1s2_squad]:
        sq.set_task("0x091F7F8C")
    for sq in [cabal_w1s1_squad, cabal_w1s2_squad, cabal_w1s3_squad]:
        sq.set_task("0x5AAD454A")

def link_deployed():
    sc_flag_up.wake()

script sc_flag_up():
    sleep(1)
    flag.create()
    sleep(4)
    place(hive_w2s1_squad, "0xF42F359B")

# the counterattack: the first squads change task, the goliath comes in and the stern door opens, the second Cabal wave follows, then the playership's marker
# comes and goes, and the Hive's third wave arrives; the objective is done when the goliath is dead
def begin_counterattack():
    sc_counterattack.wake()

script sc_counterattack():
    for sq in [hive_w1s1_squad, hive_w1s2_squad]:
        sq.set_task("0xFAAE66F7")
    for sq in [cabal_w1s1_squad, cabal_w1s2_squad, cabal_w1s3_squad]:
        sq.set_task("0xD09F3EB8")
    place(goliath_squad, "0x56BE3A40")
    door_stern.set_device_position(1)
    sleep(1)
    for sq in [cabal_w2s1_squad, cabal_w2s2_squad, cabal_w2s3_squad]:
        place(sq, "0xD09F3EB8")
    sleep(8)
    playership_target.create()
    sleep(5)
    playership_target.delete_object()
    sleep(14)
    place(hive_w3s3_squad, "0x574867BF")
    place(hive_w3s4_squad, "0x574867BF")
    place(cabal_w2s4_squad, "0xF420502A")
    sleep(19)
    place(hive_w3s2_squad, "0xFAAE66F7")
    sleep(1)
    hive_w3s4_squad.set_task("0xC6E18C7D")
    sleep_until(${e.D("goliath_squad")})
    assault_done = true

def assault_cleared():
    return assault_done`;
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

if (process.argv[1]?.endsWith("dreadnaught.mjs")) console.log(JSON.stringify(build(spec)));
