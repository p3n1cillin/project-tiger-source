// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY, build } from "../strike-gen/build.mjs";
import { INTERACT_CLASS, listenerBind } from "./common.mjs";

export const W = "act_mars_m03_penthouse";
const AT = "enc_atrium_m03";
const PH = "enc_penthouse_m03";

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["plains", "phase_m03_downtown_goto"],
  pad: 32,
  extraClasses: [[`${W}_interact`, INTERACT_CLASS(W, "Used by the penthouse's close interaction.", { listener: true })]],
  encountersComment: `The encounters are the mission's own bundles, each in the file named for its bundle (the FNV-1 of the file name is the bundle's group id; the names were recovered by hashing candidates against the export's group ids, see the README).`,
  rootComment: `The Buried City (world ${W}; activity 198 and the activities that name the same world). The root starts nothing of its own: it declares the eight phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from the live capture (Xbox 360, build 51539) of this same world (provenance label capture); every phase row carries an objective in the capture's order, the last one (phase_m03_penthouse_close) ends the mission by our choice; the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue and music sequences, its cinematics and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: plains is slice set 144, downtown 48, atrium 0, penthouse 136). The live capture (Xbox 360, build 51539; label capture) shows the party start in slice 144 (agreeing with the activity table) and move 144, 48, then slice 0 for the atrium and office stretch (the capture reads 0; that this is the atrium is inferred from the region name matching slice set 0 and the encounter bundle ${AT} being in it) and 136. A phase's region here is the slice its own name carries, the first phase the start slice. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "phase_m03_downtown_goto",
      region: "plains",
      short: "go to downtown",
      comment: `the walk out of the start slice; the first phase, so once the party is ready the activity goes live here. One objective whose trigger has no volume row and is bound to the phase's location row (downtown): done when the party enters downtown (slice 48).`,
      objectives: ["pf_objective_downtown_goto"],
      areas: { pf_objective_downtown_goto: "downtown" },
      decls: [["location", "downtown"]],
      body: `${READY}
pf_objective_downtown_goto.announce()
sleep_until(pf_objective_downtown_goto.reached())
pf_objective_downtown_goto.finish()`,
    },
    {
      name: "phase_m03_downtown",
      region: "downtown",
      short: "trigger, interact",
      comment: `downtown. Two objectives in the capture's order: trigger (a volume with its own trigger) and interact (the objective's phase-side object, row type 61, is not written and no interactable row is in the phase). What completes the interact objective is not observed: the 10 s wait is an open value, a placeholder of ours. The overlook trigger, volume and monitor (pt_downtown_overlook) are not written.`,
      objectives: ["pf_objective_downtown_trigger", "pf_objective_downtown_interact"],
      body: `pf_objective_downtown_trigger.announce()
sleep_until(pf_objective_downtown_trigger.reached())
pf_objective_downtown_trigger.finish()
pf_objective_downtown_interact.announce()
sleep(10)  # open value: ours, nothing observed says what completes the interact objective
pf_objective_downtown_interact.finish()`,
    },
    {
      name: "phase_m03_atrium_goto",
      region: "atrium",
      short: "go to the atrium",
      comment: `the walk to the atrium. One objective whose trigger has no volume row and is bound to the phase's location row (atrium): active in slice 48 and done when the party enters the atrium. The office squads of the encounter are placed meanwhile (ours).`,
      objectives: ["pf_objective_atrium_goto"],
      areas: { pf_objective_atrium_goto: "atrium" },
      decls: [["location", "atrium"]],
      encs: [AT],
      body: `${AT}.begin_office()
pf_objective_atrium_goto.announce()
sleep_until(pf_objective_atrium_goto.reached())
pf_objective_atrium_goto.finish()`,
    },
    {
      name: "phase_m03_atrium",
      region: "atrium",
      short: "the atrium",
      comment: `the atrium. One objective, trigger (a volume with its own trigger); the atrium's squads of the encounter are placed meanwhile (ours). The penthouse bubble monitor and the phase's location row (penthouse) are not written.`,
      objectives: ["pf_objective_atrium_trigger"],
      encs: [AT],
      body: `pf_objective_atrium_trigger.announce()
${AT}.begin_atrium()
sleep_until(pf_objective_atrium_trigger.reached())
pf_objective_atrium_trigger.finish()`,
    },
    {
      name: "phase_m03_penthouse_goto",
      region: "penthouse",
      short: "go to the penthouse",
      comment: `the walk to the penthouse. One objective whose trigger has no volume row and is bound to the phase's location row (penthouse): done when the party enters slice 136.`,
      objectives: ["pf_objective_penthouse_goto"],
      areas: { pf_objective_penthouse_goto: "penthouse" },
      decls: [["location", "penthouse"]],
      body: `pf_objective_penthouse_goto.announce()
sleep_until(pf_objective_penthouse_goto.reached())
pf_objective_penthouse_goto.finish()`,
    },
    {
      name: "phase_m03_penthouse",
      region: "penthouse",
      short: "the penthouse's rooms",
      comment: `the penthouse. One objective, trigger (a volume with its own trigger); the penthouse's first three rooms are placed meanwhile (ours).`,
      objectives: ["pf_objective_penthouse_trigger"],
      encs: [PH],
      body: `pf_objective_penthouse_trigger.announce()
${PH}.begin_rooms()
sleep_until(pf_objective_penthouse_trigger.reached())
pf_objective_penthouse_trigger.finish()`,
    },
    {
      name: "phase_m03_penthouse_darkness",
      region: "penthouse",
      short: "the last room, the major",
      comment: `the last room. One objective, generic: the room's three waves, then the major once the party is at the phase's major spawn volume (ours). The major's action point is not written.`,
      objectives: ["pf_objective_penthouse_generic"],
      trigs: ["pt_penthouse_major_spawn"],
      encs: [PH],
      body: `pf_objective_penthouse_generic.announce()
${PH}.begin_far_rooms()
sleep_until(pt_penthouse_major_spawn.is_triggered())
${PH}.begin_last_room()
sleep_until(${PH}.rooms_cleared())
sleep(2)
pf_objective_penthouse_generic.finish()`,
    },
    {
      name: "phase_m03_penthouse_close",
      region: "penthouse",
      short: "interact, the end",
      outro: true,
      comment: `the close. One objective, interact (the placement's object with its filter, an interaction: an object with an interactable bound to it). The capture shows the close touch the rows o_penthouse_ai_dummy, o_ghost_bottom_cage, o_ghost_top_cage and the interaction's object: what that does is not written. The mission then ends, by our choice (nothing observed says how the close ends it): the lifetime ends the game after the results (30 follows the #506 scripts' usage, unverified; the restored scripts were not read for this folder).`,
      objectives: ["pf_objective_penthouse_interact"],
      instances: [[`${W}_interact`, "pf_placement_penthouse_interact"]],
      userImport: [listenerBind(W, W, "phase_m03_penthouse_close", "pf_placement_penthouse_interact", "pf_objective_penthouse_interact")].filter(Boolean).map((b) => b.line),
      decls: [["object", "o_penthouse_ai_dummy"], ["object", "o_ghost_bottom_cage"], ["object", "o_ghost_top_cage"]],
      body: `o_penthouse_ai_dummy.create()
pf_objective_penthouse_interact.announce()
pf_placement_penthouse_interact.arm()
sleep_until(pf_placement_penthouse_interact.used())
pf_placement_penthouse_interact.disarm()
# the node lights, the dummy and the Ghost's cages follow the use (the values, the order and the waits are the 56578-era reference script's)
sleep(0.8)
pf_placement_penthouse_interact._object.set_device_position(0.89)
sleep(0.9)
o_penthouse_ai_dummy.set_device_position(1)
o_ghost_bottom_cage.create()
o_ghost_bottom_cage.set_device_position(0)
sleep(6)
o_ghost_top_cage.create()
o_ghost_top_cage.set_device_position(0)
sleep(3.8)
o_ghost_bottom_cage.set_device_position(1)
o_ghost_top_cage.set_device_position(1)
pf_placement_penthouse_interact._object.set_device_position(1)
sleep(1)
o_ghost_bottom_cage.delete_object()
o_ghost_top_cage.delete_object()
sleep(3.4)
pf_objective_penthouse_interact.finish()
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: AT,
      header: `The office and atrium: the encounter of phase_m03_atrium_goto and phase_m03_atrium, in the bundle ${AT} (slice set 0). Six office Cabal squads, the atrium's lower Cabal and Vex squads (with the Vex clouds and a minotaur) and its upper Cabal squads (with a centurion). Authored from the row names; the order, and which squads come at which volume, are ours (the rows say neither). Not written: the dummy doors (objects), the squad groups (the rows list no children), the third office volume (pt_office_third), the atrium's landing, balcony and up volumes and the encounter's AI objectives.`,
      body(e) {
        e.bools.push("office_done = false", "atrium_done = false");
        e.trig("pt_office_entry", "pt_office_third", "pt_office_exit", "pt_atrium_entry", "pt_atrium_mid", "pt_atrium_up");
        const OFFICE = ["sq_office_cabal_support1", "sq_office_cabal_support2", "sq_office_cabal_support3", "sq_office_cabal_support4", "sq_office_cabal_support5", "sq_office_cabal_support6"];
        const DN = ["sq_atrium_dn_cabal_support1", "sq_atrium_dn_cabal_support2", "sq_atrium_dn_cabal_support3", "sq_atrium_dn_cabal_support4", "sq_atrium_dn_vex_cloud1", "sq_atrium_dn_vex_cloud2", "sq_atrium_dn_vex_anchor1", "sq_atrium_dn_vex_support1", "sq_atrium_dn_vex_support2"];
        const UP = ["sq_atrium_up_cabal_anchor1", "sq_atrium_up_cabal_support1", "sq_atrium_up_cabal_support2", "sq_atrium_up_cabal_support3"];
        e.decl("objective", "obj_atrium_m03_office");
        e.decl("objective", "obj_atrium_m03_atrium");
        e.sq(...OFFICE, ...DN, ...UP);
        e.member("sq_atrium_dn_vex_cloud1__vex_cloud");
        e.member("sq_atrium_dn_vex_cloud2__vex_cloud");
        e.member("sq_atrium_up_cabal_anchor1__centurion");
        e.obj("o_dummy_door_low", "o_dummy_up_ele_door_ne", "o_dummy_up_ele_door_nw", "o_dummy_up_ele_door_se", "o_dummy_up_ele_door_sw", "o_dummy_dn_ele_door_sw", "o_dummy_dn_ele_door_ne", "o_dummy_dn_ele_door_nw", "o_dummy_dn_ele_door_se", "o_dummy_door_atrium_to_dt_portal");
        return `# One tick of a squad's thinning: true once a squad of this size has lost the given number of members.
def lost(sq, size, n):
    return sq.alive_count() <= size - n

# The office and the atrium. The squads, their tasks, their triggers and their waits are the values of the 56578-era reference script (build 41375: the 56578
# folder holds only its header); the task hashes are rows of this build's objectives. The elevator and portal doors stand open or shut as the party reaches
# the office, the first two office squads are out at once, and the rest come at their triggers.
def begin_office():
    for sq in ${e.list(OFFICE)}:
        sq.set_objective(obj_atrium_m03_office)
    for door in [o_dummy_door_low, o_dummy_up_ele_door_se, o_dummy_dn_ele_door_sw, o_dummy_dn_ele_door_ne, o_dummy_dn_ele_door_nw, o_dummy_dn_ele_door_se]:
        door.create()
        door.set_device_position(1)
    for door in [o_dummy_up_ele_door_ne, o_dummy_up_ele_door_nw, o_dummy_up_ele_door_sw, o_dummy_door_atrium_to_dt_portal]:
        door.create()
        door.set_device_position(0)
    place(sq_office_cabal_support1, "0x2A038087")
    place(sq_office_cabal_support2, "0xA176E21B")
    sc_office_second.wake()
    sc_office_third.wake()
    sc_office_front.wake()
    sc_office_back.wake()

script sc_office_second():
    sleep_until(pt_office_entry.is_triggered())
    sleep(1)
    place(sq_office_cabal_support3, "0x2A038084")
    sleep_until(lost(sq_office_cabal_support3, 2, 1))
    sq_office_cabal_support3.set_task("0xF26797C2")
    sleep_until(sq_office_cabal_support3.alive_count() == 0)
    sq_office_cabal_support3.set_task("0x7A8A82D7")

script sc_office_third():
    sleep_until(pt_office_third.is_triggered())
    sleep(1)
    place(sq_office_cabal_support5, "0x2A038085")
    sleep_until(lost(sq_office_cabal_support5, 2, 1))
    sq_office_cabal_support5.set_task("0xD4835EF0")

script sc_office_front():
    sleep_until(lost(sq_office_cabal_support1, 2, 1))
    sq_office_cabal_support1.set_task("0x428AA904")

script sc_office_back():
    sleep_until(lost(sq_office_cabal_support2, 2, 1))
    sq_office_cabal_support1.set_task("0xE11B49CF")
    sq_office_cabal_support2.set_task("0xE11B49CF")

# a Vex cloud: placed, and 0.8 s later its squads are lowered (its flight is not written)
def cloud_up(cloud):
    cloud.place()
    sleep(0.8)

def begin_atrium():
    for sq in ${e.list([...DN, ...UP])}:
        sq.set_objective(obj_atrium_m03_atrium)
    sc_atrium_down.wake()
    sc_atrium_up.wake()

script sc_atrium_down():
    sleep_until(pt_office_exit.is_triggered())
    sleep(1.5)
    place(sq_atrium_dn_cabal_support1, "0x791843AC")
    sleep_until(pt_atrium_entry.is_triggered())
    sleep(1)
    sq_atrium_dn_cabal_support1.set_task("0x12989F93")
    place(sq_atrium_dn_cabal_support3, "0xAC9556B9")
    place(sq_atrium_dn_cabal_support4, "0xDA3FE181")
    sc_atrium_cabal.wake()
    sc_cloud_one.wake()
    sleep(2)
    sc_cloud_two.wake()

script sc_cloud_one():
    cloud_up(sq_atrium_dn_vex_cloud1)
    sq_atrium_dn_vex_anchor1.set_task("0x754B10E3")
    sq_atrium_dn_vex_support2.set_task("0xC633272D")
    sq_atrium_dn_vex_cloud1__vex_cloud.drop_squad(sq_atrium_dn_vex_anchor1)
    sq_atrium_dn_vex_cloud1__vex_cloud.drop_squad(sq_atrium_dn_vex_support2)
    sc_atrium_vex.wake()
    sleep(7)
    sq_atrium_dn_vex_cloud1.remove()

script sc_cloud_two():
    cloud_up(sq_atrium_dn_vex_cloud2)
    sq_atrium_dn_vex_support1.set_task("0xDCB4F965")
    sq_atrium_dn_vex_cloud2__vex_cloud.drop_squad(sq_atrium_dn_vex_support1)
    sleep(6.3)
    sq_atrium_dn_vex_cloud2.remove()

script sc_atrium_cabal():
    sleep_until(lost(sq_atrium_dn_cabal_support3, 2, 1))
    sq_atrium_dn_cabal_support3.set_task("0xFF6FAE77")
    sleep_until(sq_atrium_dn_cabal_support3.alive_count() == 0)
    sq_atrium_dn_cabal_support3.set_task("0x077DFD1A")
    sq_atrium_dn_cabal_support4.set_task("0x077DFD1A")

script sc_atrium_vex():
    sleep_until(sq_atrium_dn_vex_support1.alive_count() == 3)
    sleep_until(lost(sq_atrium_dn_vex_support1, 3, 2))
    sq_atrium_dn_vex_support1.set_task("0xE8D502DB")
    sleep_until(sq_atrium_dn_vex_support1.alive_count() == 0)
    sq_atrium_dn_vex_anchor1.set_task("0xDC032616")
    sq_atrium_dn_vex_support1.set_task("0x1D2E4C56")
    sq_atrium_dn_vex_support2.set_task("0x1D2E4C56")

script sc_atrium_up():
    sleep_until(pt_atrium_mid.is_triggered())
    sleep(0.7)
    place(sq_atrium_up_cabal_support1, "0x29AEF815")
    place(sq_atrium_up_cabal_support2, "0x29AEF816")
    place(sq_atrium_up_cabal_support3, "0x29AEF816")
    sleep_until(pt_atrium_up.is_triggered())
    sleep(1)
    sq_atrium_up_cabal_anchor1.set_task("0x96EC5FC0")
    sq_atrium_up_cabal_anchor1__centurion.place()
    sleep_until(not sq_atrium_up_cabal_anchor1__centurion.is_alive())
    sq_atrium_up_cabal_anchor1.set_task("0x1AB5EF41")`;
      },
    },
    {
      bundle: PH,
      header: `The penthouse: the encounter of phase_m03_penthouse and phase_m03_penthouse_darkness, in the bundle ${PH} (slice set 136). Room 0 to 3: the first room's support, the second room's anchor and six supports, two supports of the third, and the last room's three waves with a major centurion. Authored from the row names; the order, and which squads come at which volume, are ours (the rows say neither). Not written: the courtyard door (object), the squad groups (the rows list no children), the second room's exit volume (pt_room2_exit) and the encounter's AI objectives.`,
      body(e) {
        e.bools.push("rooms_done = false");
        e.trig("pt_room0_entry", "pt_room1_entry", "pt_room2and3", "pt_room3_whole");
        e.obj("o_courtyard_door_dummy");
        const R = ["sq_room0_support1", "sq_room1_anchor1", "sq_room1_support1", "sq_room1_support2", "sq_room1_support3", "sq_room1_support4", "sq_room1_support5", "sq_room1_support6"];
        const R2 = ["sq_room2_support1", "sq_room2_support2"];
        const R3 = ["sq_room3_wave1_support1", "sq_room3_wave1_support2", "sq_room3_wave1_support3", "sq_room3_wave2_support1", "sq_room3_wave2_support2", "sq_room3_wave2_support3", "sq_room3_wave3_major1", "sq_room3_wave3_support1", "sq_room3_wave3_support2", "sq_room3_wave3_support3"];
        e.decl("objective", "obj_penthouse_m03_room0and1");
        e.decl("objective", "obj_penthouse_m03_room2");
        e.decl("objective", "obj_penthouse_m03_room3");
        e.sq(...R, ...R2, ...R3);
        e.member("sq_room3_wave3_major1__major_centurion");
        return `def lost(sq, size, n):
    return sq.alive_count() <= size - n

# Rooms 0 and 1 as the party reaches them, with the values, tasks and waits of the 56578-era reference script (build 41375: the 56578 folder holds only its
# header; the task hashes are rows of this build's objectives). The courtyard door stands shut.
def begin_rooms():
    for sq in ${e.list(R)}:
        sq.set_objective(obj_penthouse_m03_room0and1)
    o_courtyard_door_dummy.create()
    o_courtyard_door_dummy.set_device_position(0)
    sc_room_zero.wake()
    sc_room_one.wake()

script sc_room_zero():
    sleep_until(pt_room0_entry.is_triggered())
    sleep(1)
    place(sq_room0_support1, "0x45AE8441")

script sc_room_one():
    sleep_until(pt_room1_entry.is_triggered())
    sleep(0.6)
    place(sq_room1_anchor1, "0x305097EC")
    place(sq_room1_support1, "0x83C22064")
    place(sq_room1_support2, "0xEE1FD406")
    sc_room_one_front.wake()
    sleep_until(lost(sq_room1_support1, 2, 1))
    sq_room1_support1.set_task("0xC2985A44")
    sleep(0.5)
    place(sq_room1_support3, "0x4C3EF83B")
    place(sq_room1_support4, "0xB1A1D25B")
    sleep_until(lost(sq_room1_support4, 2, 1))
    sq_room1_support4.set_task("0x7B42698F")
    sleep_until(sq_room1_support4.alive_count() == 0)
    sq_room1_support3.set_task("0x7B42698C")
    sq_room1_support4.set_task("0x7B42698C")
    sleep(0.7)
    sq_room1_anchor1.set_task("0x3DC34355")

script sc_room_one_front():
    sleep_until(lost(sq_room1_support2, 2, 1))
    sq_room1_support1.set_task("0xC2985A47")
    sq_room1_support2.set_task("0xC2985A47")

# Rooms 2 and 3's first squads at their trigger
def begin_far_rooms():
    for sq in ${e.list([...R2, ...R3])}:
        sq.set_objective(obj_penthouse_m03_room2)
    for sq in ${e.list(R3)}:
        sq.set_objective(obj_penthouse_m03_room3)
    sc_rooms_two_three.wake()

script sc_rooms_two_three():
    sleep_until(pt_room2and3.is_triggered())
    sleep(1)
    place(sq_room2_support1, "0x9579890B")
    place(sq_room2_support2, "0x20385E0B")
    place(sq_room3_wave1_support2, "0x37CF0215")

# The last room: three waves, each placed when the one before is dead, and the major with the third; the room is clear once the third wave and room 2 are dead
def begin_last_room():
    sc_last_room.wake()

script sc_last_room():
    sq_room2_support1.set_task("0x15E47969")
    place(sq_room3_wave1_support1, "0xAF6E43E0")
    sc_room_two_wiped.wake()
    sleep(1)
    sleep_until(sq_room3_wave1_support1.alive_count() + sq_room3_wave1_support2.alive_count() == 0)
    sleep(1.3)
    place(sq_room3_wave2_support1, "0xF68C734C")
    place(sq_room3_wave2_support2, "0x3115532E")
    place(sq_room3_wave2_support3, "0x2F9462C3")
    sc_second_wave.wake()
    sleep(0.9)
    sleep_until(sq_room3_wave2_support1.alive_count() + sq_room3_wave2_support2.alive_count() + sq_room3_wave2_support3.alive_count() == 0)
    sleep(0.8)
    o_courtyard_door_dummy.set_device_position(1)
    sq_room3_wave3_major1.set_task("0xA95E207B")
    sq_room3_wave3_major1__major_centurion.place()
    place(sq_room3_wave3_support1, "0x45479DEC")
    place(sq_room3_wave3_support2, "0x47E3547A")
    place(sq_room3_wave3_support3, "0x47E3547A")
    sc_third_wave.wake()
    sleep(6.4)
    sleep_until(not sq_room3_wave3_major1__major_centurion.is_alive())
    sleep(0.7)
    sleep_until(${e.D("sq_room3_wave3_support1", "sq_room3_wave3_support2", "sq_room3_wave3_support3", "sq_room2_support1", "sq_room2_support2")})
    rooms_done = true

script sc_room_two_wiped():
    sleep_until(sq_room2_support1.alive_count() == 0)
    sq_room2_support1.set_task("0x4E337FDC")
    sq_room2_support2.set_task("0x4E337FDC")

script sc_second_wave():
    sleep_until(lost(sq_room3_wave2_support1, 2, 1))
    sq_room3_wave2_support1.set_task("0x5D9BEDA8")
    sleep_until(sq_room3_wave2_support1.alive_count() == 0)
    sq_room3_wave2_support1.set_task("0xCFDE351F")
    sq_room3_wave2_support2.set_task("0xCFDE351F")

script sc_third_wave():
    sleep_until(lost(sq_room3_wave3_support2, 2, 1))
    sq_room3_wave3_support1.set_task("0x94FE5D5B")

def rooms_cleared():
    return rooms_done`;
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

if (process.argv[1]?.endsWith("buried.mjs")) console.log(JSON.stringify(build(spec)));
