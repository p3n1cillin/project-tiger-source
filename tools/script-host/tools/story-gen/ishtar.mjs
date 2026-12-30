// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY, build } from "../strike-gen/build.mjs";
import { HDR, comment } from "../strike-gen/lib.mjs";
import { INTERACT_CLASS, listenerBind } from "./common.mjs";

export const W = "act_venus_m02_southern_tides";
const ST = "enc_southern_tides_m02";
const HEAD = "bundle_b9d50318"; // the headlands' own bundle
const CORE_LIMIT = 300; // seconds, ours: longer than the way to the Cyclops and its fight
const START = "0x8E80D8BE"; // the region hash of slice set 24, a public slice whose name was not found

// The enemy that drops the mind core. The loot objective's own _squad row and this squad carry the same identifier (0x8C52C41D).
const MIND = `${HDR.trim()}
#
# es\\${W}\\${W}_mind.esu
#
${comment(`The Cyclops that carries the mind core, as the headlands' bundle keeps it (rows vex_dropship_m2_cyclops._squad[0], ._objective and ._dropship_squad__pilot). That it is the one is the content's: the loot objective's squad row and this squad share one identifier. A Vex cloud lowers it and goes; the seconds and the longest wait for the drop (12 s) are ours, as in Venus patrol. Our name for the class.`)}

static_array<squad, 1> _squad
objective _objective
squad_member _dropship_squad__pilot

def start():
    _squad[0].set_objective(_objective)
    _dropship_squad__pilot.place()
    sleep(1)
    _dropship_squad__pilot.drop_squad(_squad[0])
    sleep_until_timeout(not _dropship_squad__pilot.is_dropping(), 12)
    sleep(1)
    _dropship_squad__pilot.remove()

# The game reported it alive and then gone for 3 s, as in the shared wait on a squad. Not its count: for a squad with an
# identifier that one follows the kill incidents.
def is_down():
    return _squad[0].was_reported_alive() and _squad[0].held_down(3)
`;

export const spec = {
  world: W,
  phaseBundle: W,
  start: [START, "phase00"],
  pad: 28,
  extraClasses: [[`${W}_interact`, INTERACT_CLASS(W, "Used by the analyze interaction.", { listener: true })], [`${W}_mind`, MIND]],
  encountersComment: `The encounter is the mission's own bundle, in the file named for its bundle (the FNV-1 of the file name is the bundle's group id; the name was recovered by hashing candidates against the export's group ids, see the README).`,
  rootComment: `Ishtar Collective (world ${W}; activity 187 and the activities that name the same world). The root starts nothing of its own: it declares the five phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the place of the last phase (phase_southern_tides_outro) is inferred; the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue and music sequences, its cinematics and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: headlands is slice set 80, southern_tides 168; the public slice set 24 the mission starts in has no name found, so the script writes its region hash). The live capture (Xbox 360, build 51539; label capture) shows the party start in slice 24 (agreeing with the activity table) and move 24, 160, 80, 224, 168 (160 and 224 are transit slices). The first objective is active in slice 24 and done when the party enters the headlands; a phase's region here is the slice its own name carries, the first phase the start slice (the goto to the tides plays in 80 and 224 and is done on entering 168). The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "phase00",
      region: START,
      short: "enter the bubble, collect loot",
      comment: `the first phase, so once the party is ready the activity goes live here. Two objectives in the capture's order: enter the bubble (a trigger with no volume row, bound to the phase's location row, headlands: active in slice 24 and done when the party enters slice 80) and collect loot (slice 80). The loot row is enabled as the objective starts (the original orders it there too, one run of the live capture) and the Cyclops that carries the core is placed (${HEAD}). It is done when the pickup is counted. Ours, for a pickup nobody reports: 30 s after the Cyclops has fallen, as in The World's Grave; ${CORE_LIMIT} s after the start; or once a player is in Southern Tides.`,
      objectives: ["ch2m2_enter_bubble", "ch2m2_collect_loot"],
      loot: ["ch2m2_collect_loot"],
      encs: [HEAD],
      handles: [ST],
      areas: { ch2m2_enter_bubble: "headlands" },
      decls: [["location", "headlands"]],
      body: `${READY}
ch2m2_enter_bubble.announce()
sleep_until(ch2m2_enter_bubble.reached())
ch2m2_enter_bubble.finish()
ch2m2_collect_loot.announce()
ch2m2_collect_loot._loot.enable()  # before the Cyclops comes, so that it cannot die first
${HEAD}.begin_mind()
sleep_until_timeout(ch2m2_collect_loot._loot.get_count() >= 1 or ${HEAD}.mind_down() or ${ST}.entered(), ${CORE_LIMIT})  # the limit is ours: a silent client does not hold the mission
if ${HEAD}.mind_down():
    sleep_until_timeout(ch2m2_collect_loot._loot.get_count() >= 1 or ${ST}.entered(), 30)  # ours: the pickup may not be reported
ch2m2_collect_loot.finish()`,
    },
    {
      name: "phase_goto_tides",
      region: "southern_tides",
      short: "go to the tides",
      comment: `the walk to Southern Tides. One objective whose trigger has no volume row and is bound to the phase's location row (southern_tides): active in slice 80 (and the transit slice 224 after it) and done when the party enters slice 168.`,
      objectives: ["southern_tides_objective"],
      areas: { southern_tides_objective: "southern_tides" },
      decls: [["location", "southern_tides"]],
      body: `southern_tides_objective.announce()
sleep_until(southern_tides_objective.reached())
southern_tides_objective.finish()`,
    },
    {
      name: "phase01",
      region: "southern_tides",
      short: "follow Vex, secure",
      comment: `the first phase in Southern Tides. Two objectives in the capture's order: objective01 (a volume with its own trigger; the Vex cloud squads of the encounter are placed with it, ours) and secure (the Fallen of the encounter and their two dropships, ours). The phase's elimination volume (tv_eliminate) is not written.`,
      objectives: ["southern_tides_objective01", "pf_po_secure"],
      encs: [ST],
      body: `southern_tides_objective01.announce()
${ST}.begin_follow()
sleep_until(southern_tides_objective01.reached())
southern_tides_objective01.finish()
pf_po_secure.announce()
${ST}.begin_secure()
sleep_until(${ST}.secured())
pf_po_secure.finish()`,
    },
    {
      name: "phase02",
      region: "southern_tides",
      short: "analyze, defend, return",
      comment: `the dome. Three objectives in the capture's order: analyze (the dome's trigger, then the analyze interaction, an object with an interactable bound to it; that the objective is done by using it is inferred from the rows), defend (the encounter's four waves, ours) and return (a volume with its own trigger). The terminal cage object (o_m02_terminal_cage) is only opened; the objectives' phase-side objects (row type 61) are not written.`,
      objectives: ["pf_po_analyze", "pf_po_defend", "pf_po_return"],
      instances: [[`${W}_interact`, "pf_ia_analyze"]],
      userImport: [listenerBind(W, W, "phase02", "pf_ia_analyze", "pf_po_analyze")].map((b) => b.line),
      trigs: ["pt_dome"],
      encs: [ST],
      // One run of the live capture: the console reads 1 about 5 s after the return comes up.
      defs: `script sc_analyzed():
    sleep(5)
    pf_ia_analyze._object.set_device_position(1)`,
      body: `pf_po_analyze.announce()
sleep_until(pt_dome.is_triggered())
pf_ia_analyze.arm()
sleep_until(pf_ia_analyze.used())
pf_ia_analyze.disarm()
pf_ia_analyze._object.set_device_position(0.5)  # 1 once the party is told to return
pf_po_analyze.finish()
pf_po_defend.announce()
${ST}.begin_defend()
sleep_until(${ST}.defended())
pf_po_defend.finish()
pf_po_return.announce()
sc_analyzed.wake()
sleep_until(pf_po_return.reached())
pf_po_return.finish()`,
    },
    {
      name: "phase_southern_tides_outro",
      region: "southern_tides",
      short: "the end (inferred: the outro)",
      outro: true,
      comment: `the end of the mission. The phase row carries no objective and the capture never shows what it does; its place (last) is inferred from its name. The lifetime ends the game after the results (30 follows the #506 scripts' usage, unverified).`,
      objectives: [],
      body: `sleep(3)  # open value: ours
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: HEAD,
      id: 0xb9d50318,
      header: `The headlands: the bundle 0xb9d50318 (slice set 80; no name found for it). Written: the Cyclops of the mind core and its Vex cloud (the prefab vex_dropship_m2_cyclops), and the monitor pm_m2_trigger with its volume. The Cyclops comes when a player is in that volume, or after 50 s, the wait of the same area's clouds in Venus patrol (both ours: read from the names). Not written: the three waves beside it (vex_dropship_m2_second_wave to fourth_wave; no recording read here says when they come) and the area's patrol groups.`,
      extraDecls: ["trigger_volume tv_m2_trigger", "player_monitor pm_m2_trigger bind(tv_m2_trigger)", `${W}_mind vex_dropship_m2_cyclops`],
      body() {
        return `def begin_mind():
    sc_mind.wake()

script sc_mind():
    sleep_until_timeout(pm_m2_trigger.test_any_inside(), 50)  # open value, ours
    vex_dropship_m2_cyclops.start()

def mind_down():
    return vex_dropship_m2_cyclops.is_down()`;
      },
    },
    {
      bundle: ST,
      header: `Southern Tides: the encounter of phase01 and phase02, in the bundle ${ST} (slice set 168). Nine Fallen squads and two dropships (with pilots), eight Vex cloud squads (with pilots), and four waves of Vex (the fourth with a hydra). Authored from the row names; the order, and which squads belong to which objective, are ours (the rows say neither). Not written: the dynamic and explosive candy objects, the firing areas and their influencers, the squad groups (the rows list no children), the follow task (obj_southern_tides_m02__follow_vex_task), the bubble and drop monitors, the dropships' control-point sets and the kill volumes.`,
      body(e) {
        e.bools.push("secure_done = false", "defend_done = false");
        e.trig("pt_fallen_fallback01", "pt_fallen_fallback02");
        return `def begin_follow():
    sc_follow.wake()

script sc_follow():
    ${e.P(/^sq_vexcloud_/)}

def begin_secure():
    sc_secure.wake()

# Seven groups at once and two more after 60 and 105 s, or sooner when the first are down (Project Golden Age's recording of the original).
script sc_secure():
    ${e.P(/^sq_fallen0[1-589]$/)}
    sleep_until_timeout(${e.D(/^sq_fallen0[1-4]$/)}, 60)
    ${e.P("sq_fallen07")}
    sleep_until_timeout(${e.D(/^sq_fallen0[1-589]$/)}, 45)
    ${e.P("sq_fallen06")}
    sleep_until(${e.D(/^sq_fallen0[1-9]$/)})
    secure_done = true

def secured():
    return secure_done

def begin_defend():
    sc_defend.wake()

# one recording: three waves, each squad on these clocks, the next 11 s after the last kill (ours: the groups may be picked at random there)
script sc_defend():
    ${e.P("sq_wave1_v1")}
    sleep(9.8)
    ${e.P("sq_wave1_v3")}
    sleep(4.3)
    ${e.P("sq_wave1_v4")}
    sleep_until(${e.D(/^sq_wave1_/)})
    sleep(11)
    ${e.P("sq_wave2_v1")}
    sleep(9.7)
    ${e.P("sq_wave2_v6", "sq_wave2_v7")}
    sleep(9.4)
    ${e.P("sq_wave2_v3", "sq_wave2_v4")}
    sleep_until(${e.D(/^sq_wave2_/)})
    sleep(11)
    ${e.P("sq_wave4_v2")}
    sleep(18)
    ${e.P(/^sq_wave3_/, "sq_wave4_v5")}
    sleep_until(${e.D(/^sq_wave[34]_/)})
    defend_done = true

def defended():
    return defend_done`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("ishtar.mjs")) console.log(JSON.stringify(build(spec)));
