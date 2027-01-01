// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY, build } from "../strike-gen/build.mjs";

export const W = "act_venus_m06_ketch";
const DEN = "enc_thieves_den_m06";
const DOCK = "bundle_3a9ab084";
const KE = "enc_ketch_m06";
const START = "0x8E80D8BE"; // the region hash of slice set 24, a public slice whose name was not found

export const spec = {
  world: W,
  phaseBundle: W,
  start: [START, "phase_thieves_den_hunt_kell"],
  pad: 28,
  extraClasses: [],
  encountersComment: `The encounters are the mission's own bundles, each in the file named for its bundle (the FNV-1 of the file name is the bundle's group id; the names were recovered by hashing candidates against the export's group ids, see the README; the dock's bundle has no name found and its file is named for its group id).`,
  rootComment: `Scourge of Winter (world ${W}; activity 191 and the activities that name the same world). The root starts nothing of its own: it declares the five phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from the live capture (Xbox 360, build 51539) of this same world (provenance label capture; another run agrees); the place of the last phase (phase_ketch_outro) is inferred; the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue and music sequences, its cinematics and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: thieves_den is slice set 184, dock 48, ketch 88; the public slice set 24 the mission starts in has no name found, so the script writes its region hash). The live capture (Xbox 360, build 51539; label capture) shows the party start in slice 24 (agreeing with the activity table) and move 24, 72 (a transit slice), 184, 48, 88. A phase's region here is the slice its own name or its last objective carries, the first phase the start slice: the first goto is active in 24 and done after the party enters 184, the dock goto is active in 184 and done on entering 48. The capture is of one run (another run agrees): it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "phase_thieves_den_hunt_kell",
      region: START,
      short: "go to the den, kill Kell",
      comment: `the thieves' den; the first phase, so once the party is ready the activity goes live here. Two objectives in the capture's order: goto the den (active in slice 24, done after the party enters 184; the phase has no trigger row for it, so the script takes the party's presence at the encounter's bottom volume as the arrival, ours) and kill Kell (the den's squads, ours; which squad is Kell is not in the rows, the major vandals' filter of_major_vandal is not written). The phase's kill volume is not written.`,
      objectives: ["pf_goto_thieves_den", "pf_kill_kell"],
      encs: [DEN],
      body: `${READY}
pf_goto_thieves_den.announce()
sleep_until_timeout(${DEN}.arrived() or ${DOCK}.passed(), 180)  # ours: the waypoint is outside this volume; or a spot further on was passed
pf_goto_thieves_den.finish()
pf_kill_kell.announce()
${DEN}.begin_fight()
sleep_until(${DEN}.cleared())
pf_kill_kell.finish()`,
    },
    {
      name: "phase_ketch_infiltrate",
      region: "dock",
      short: "go to the dock, infiltrate the ketch",
      comment: `the dock and the ketch's hull. Two objectives in the capture's order: goto the dock (done by the phase's goto volume, active in slice 184 and done on entering 48) and infiltrate the ketch (the dock's squads, ours, then the party in the ketch's location row, slice 88: the phase's pt_ketch is bound to it). The door object (o_door) is only opened.`,
      objectives: ["pf_goto_dock", "pf_infiltrate_ketch"],
      decls: [["location", "ketch"], ["player_trigger", "pt_ketch"]],
      userImport: ["pt_ketch.import_only_bind(ketch)"],
      trigs: ["pt_goto_dock"],
      encs: [DOCK],
      body: `pf_goto_dock.announce()
sleep_until(pt_goto_dock.is_triggered())
pf_goto_dock.finish()
pf_infiltrate_ketch.announce()
${DOCK}.begin_fight()
sleep_until(pt_ketch.is_triggered())
pf_infiltrate_ketch.finish()`,
    },
    {
      name: "phase_ketch_goto_throne",
      region: "ketch",
      short: "go to the throne",
      comment: `the ketch's inside. One objective, goto the throne (the phase's goto volume; the equipment, hall and control squads of the encounter are placed meanwhile, ours).`,
      objectives: ["pf_goto_throne"],
      trigs: ["pt_goto_throne"],
      encs: [KE],
      body: `pf_goto_throne.announce()
${KE}.begin_approach()
sleep_until(pt_goto_throne.is_triggered())
pf_goto_throne.finish()`,
    },
    {
      name: "phase_ketch_kill_captain",
      region: "ketch",
      short: "kill the captain",
      comment: `the throne room. One objective, kill the captain (squad sq_throne_captain, member __captain, with the throne's squads and the captain's dregs, shanks and vandals, ours). The phase's door object is only opened; its lock-door monitor and boss volumes are not written.`,
      objectives: ["pf_kill_captain"],
      encs: [KE],
      body: `pf_kill_captain.announce()
${KE}.begin_throne()
sleep_until(${KE}.captain_placed())
sleep_until(${KE}.captain_dead())
pf_kill_captain.finish()`,
    },
    {
      name: "phase_ketch_outro",
      region: "ketch",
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
      bundle: DEN,
      header: `The thieves' den: the encounter of phase_thieves_den_hunt_kell, in the bundle ${DEN} (slice set 184). The caldera entry squad, the den's bottom, ledge and top squads, the major vandals (rifle and blade) and the ledge snipers. Not written: the top squad and the shank support (not in the recording), the candy objects (explosive), the squad groups (the rows list no children) and the encounter's AI objective.`,
      body(e) {
        e.bools.push("fight_done = false");
        e.trig("pt_bottom", "pt_top", "pt_vandals_advance");
        return `# The party's presence at the den's bottom volume (ours: the phase has no trigger of its own).
def arrived():
    return pt_bottom.is_triggered()

def begin_fight():
    sc_fight.wake()

# Who comes when is Project Golden Age's recording of the original: most of the den and the two majors from the start, two groups
# as the party goes on, and the majors' death ends it.
script sc_fight():
    ${e.P("sq_caldera_ent01", /^sq_den_bottom0[12]$/, /^sq_den_ledge0[12]$/, /^sq_ledge_sniper/, /^sq_major_vandals_/)}
    sc_bottom.wake()
    sc_ledge.wake()
    sleep_until(${e.D(/^sq_major_vandals_/)})
    fight_done = true

script sc_bottom():
    sleep_until(pt_bottom.is_triggered() or ${e.D(/^sq_den_bottom0[12]$/)})
    ${e.P("sq_den_bottom03")}

script sc_ledge():
    sleep_until(pt_vandals_advance.is_triggered() or pt_top.is_triggered() or ${e.D(/^sq_den_ledge0[12]$/)})
    ${e.P("sq_den_ledge03")}

def cleared():
    return fight_done`;
      },
    },
    {
      bundle: DOCK,
      id: 0x3a9ab084,
      header: `The dock: the encounter of phase_ketch_infiltrate, in the bundle 0x3a9ab084 (slice set 48; no name found for it). The den's entrance squad, the dock's four squads, anchor and snipers, the bridge's squads and snipers, the bay's squads, captain, vandals and snipers, and the skiff (with its pilot), which flies in, waits and leaves (ships.mjs). Not written: the candy objects (dynamic and explosive), the firing areas, the kill volumes, the squad groups (the rows list no children) and the encounter's AI objective.`,
      body(e) {
        e.sq("sq_dock03", "sq_bay02"); // never placed in the original
        e.trig("pt_dock01", "pt_dock03", "pt_bay01", "pt_skiff");
        return `def begin_fight():
    sc_fight.wake()

# Who comes when is Project Golden Age's recording of the original: the dock stands there, the skiff brings two at its volume, the
# bridge and the bay come as the party goes on. Nothing waits for them: the party may run to the ketch.
script sc_fight():
    ${e.P("sq_den_entrance", "sq_dock01", "sq_dock04", "sq_dock_anchor", /^sq_dock_sniper/, /^sq_bridge_sniper/, /^sq_bay_sniper/)}
    sc_skiff.wake()
    sc_bridge.wake()
    sc_bay.wake()

script sc_skiff():
    sleep_until(pt_skiff.is_triggered())
    ${e.P("sq_skiff")}
    sleep(4.8)
    ${e.P("sq_dock02")}

script sc_bridge():
    sleep_until(pt_dock01.is_triggered() or pt_dock03.is_triggered() or pt_bay01.is_triggered())
    ${e.P("sq_bridge01", "sq_bay01")}
    sleep(3)
    ${e.P("sq_bridge02")}
    sleep_until_timeout(pt_dock03.is_triggered(), 40)
    ${e.P("sq_bridge03")}

script sc_bay():
    sleep_until(pt_dock01.is_triggered() or pt_dock03.is_triggered() or pt_bay01.is_triggered())
    sleep_until_timeout(pt_bay01.is_triggered(), 25)
    ${e.P("sq_bay_vandals", "sq_bay_captain")}`;
      },
    },
    {
      bundle: KE,
      header: `The ketch: the encounter of phase_ketch_goto_throne and phase_ketch_kill_captain, in the bundle ${KE} (slice set 88). The equipment, hall and control squads (the control room's anchor, servitor and right side squad), the throne's squads and the captain (squad sq_throne_captain, member __captain) with his shanks. Not written: the left side squad, his dregs and vandals (not in the recording), the candy objects (explosive), the squad groups (the rows list no children) and the encounter's AI objective.`,
      body(e) {
        e.bools.push("throne_done = false", "throne_placed = false");
        e.trig("pt_hall", "pt_right_mc", "pt_front_throne", "pt_throne", "pt_spawn01", "pt_spawn02");
        e.member("sq_throne_captain__captain");
        return `def begin_approach():
    sc_approach.wake()

# Who comes when is Project Golden Age's recording of the original. The Captain stands on his throne from the start there; here he
# comes, with his entrance, as the party reaches the throne room.
script sc_approach():
    ${e.P("sq_equipment01")}
    sc_hall.wake()
    sc_equipment.wake()
    sc_right_mc.wake()
    sc_throne_guard.wake()

script sc_hall():
    sleep_until(pt_spawn01.is_triggered() or pt_hall.is_triggered())
    ${e.P("sq_equipment03", /^sq_hall_/, "sq_control_anchor", /^sq_control0/, "sq_control_servitor")}

script sc_equipment():
    sleep_until(pt_spawn02.is_triggered())
    ${e.P("sq_equipment02")}

script sc_right_mc():
    sleep_until(pt_right_mc.is_triggered())
    ${e.P("sq_control_right_mc")}

script sc_throne_guard():
    sleep_until(pt_spawn02.is_triggered() or pt_front_throne.is_triggered() or pt_throne.is_triggered())
    ${e.P("sq_throne_front", "sq_throne_back")}

def begin_throne():
    sc_throne.wake()

script sc_throne():
    ${e.P("sq_throne_captain")}
    throne_placed = true
    sc_shanks.wake()
    wait_fall(sq_throne_captain__captain)
    throne_done = true

script sc_shanks():
    sleep_until_timeout(pt_throne.is_triggered() or sq_throne_captain__captain.get_health_fraction() <= 0.5, 40)
    ${e.P(/^sq_captain_shanks/)}

def captain_placed():
    return throne_placed

def captain_dead():
    return throne_done`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("ketch.mjs")) console.log(JSON.stringify(build(spec)));
