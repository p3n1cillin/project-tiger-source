// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY, build } from "./build.mjs";

const W = "strike_tracker";
const NT = "strike_tracker_northerntides";
const ST = "strike_tracker_southerntides";
const TR = "strike_tracker_tracker";
const DOOR = "bundle_2b7394fe"; // no name was found for the tracker door's own bundle

const spec = {
  world: W,
  phaseBundle: "strike_tracker",
  generic: true, // the device orders below must not count as hand-tuned squads or doors (build.mjs)
  start: ["warp_ruins", "goto_southerntides_phase"],
  pad: 30,
  carry: "Used by the Southern Tides' charge, the Tracker's six relays and the phase's own initial carry.",
  rootComment: `Echo Chamber (world strike_tracker; activity 89 and the weekly, nightfall and playlist strike activities that name the same world). The root starts nothing of its own: it declares the six phase rows of its bundle (named strike_tracker: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the phase order, the start slice and each phase's slice come from the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: northern_tides is slice set 104, southern_tides 168, tracker 200). Each encounter bundle is in the slice set of the region its name carries. The live capture (Xbox 360, build 51539; label capture) shows the party start in the public slice 224 (warp_ruins) and move 224, 168, 104, 200: the start and the phase regions here follow it. A goto objective is active in the slice before its destination and is done by a trigger volume in the destination, so goto_southerntides_phase plays in warp_ruins (224) and goto_tracker_phase in the Northern Tides (104), the slice the party leaves for the Tracker; the other phases play in the slice their own name carries. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  phases: [
    {
      name: "goto_southerntides_phase",
      region: "warp_ruins",
      short: "to the Southern Tides",
      comment: `to the Southern Tides; the first phase, so once the party is ready the activity goes live here. One goto objective whose trigger has no volume row and is bound to the phase's location row (southern_tides).`,
      objectives: ["pf_obj_goto_southerntides"],
      areas: { pf_obj_goto_southerntides: "southern_tides" },
      decls: [["location", "southern_tides"]],
      body: `${READY}
pf_obj_goto_southerntides.announce()
sleep_until(pf_obj_goto_southerntides.reached())
pf_obj_goto_southerntides.finish()`,
    },
    {
      name: "gates_southerntides_phase",
      region: "southern_tides",
      short: "find, get and bring the charge through the campus",
      comment: `the Southern Tides' gates. Three objectives in the order their names give: find the charge (a volume with its own trigger), get it and bring it (no trigger rows). The campus squads stand while the party looks for the charge; the charge zone's guards and Fallen come when it is found; the party carries it to its place, and then one charge of each of the two sets of four; a gate opens with each of the three. The phase's own player objective po_left_behind (a bare objective with no lines) and the monitors are not written.`,
      objectives: ["pf_find_charge", "pf_get_charge", "pf_bring_charge"],
      encs: [ST],
      body: `${ST}.shut_gates()
pf_find_charge.announce()
${ST}.begin_campus()
sleep_until(pf_find_charge.reached())
pf_find_charge.finish()
pf_get_charge.announce()
${ST}.arm_charge()
${ST}.begin_charge()
sleep_until(${ST}.charge_taken())
pf_get_charge.finish()
pf_bring_charge.announce()
${ST}.begin_timotaurs()
sleep_until(${ST}.charge_brought())
${ST}.open_first_gate()
${ST}.arm_second()
sleep_until(${ST}.first_delivered())
${ST}.open_second_gate()
${ST}.arm_third()
sleep_until(${ST}.delivered())
${ST}.open_last_gate()
# two recordings of the original end it under 1 s after the last delivery: the timotaurs are fought on behind it (ours)
pf_bring_charge.finish()`,
    },
    {
      name: "fallen_northerntides_phase",
      region: "northern_tides",
      short: "to the Northern Tides, the Vex and the Taken there, the tracker door",
      comment: `to and through the Northern Tides. The first objective points at the Northern Tides (its trigger has no volume row: it is bound to the phase's location row, northern_tides). The Vex, the cyclops, the Taken and the cave stand on the way and are driven by the encounter's own triggers. The second objective (the tracker door, rows with no trigger of their own) is done when the party reaches the gate (pt_gate). The order is the capture's (Xbox 360, build 51539); the flow inside is ours (row names only).`,
      objectives: ["pf_obj_goto_northerntides", "pf_tracker_door_obj"],
      areas: { pf_obj_goto_northerntides: "northern_tides" },
      decls: [["location", "northern_tides"]],
      encs: [NT],
      handles: [ST, DOOR],
      body: `${ST}.open_gates()
${DOOR}.shut_tracker_door()
${NT}.arm_relic()
pf_obj_goto_northerntides.announce()
${NT}.begin_approach()
sleep_until(pf_obj_goto_northerntides.reached())
pf_obj_goto_northerntides.finish()
pf_tracker_door_obj.announce()
sleep_until(${NT}.relic_brought())
sleep(4)  # as in both recordings
${DOOR}.open_tracker_door()
sleep_until(${NT}.at_gate())
pf_tracker_door_obj.finish()`,
    },
    {
      name: "goto_tracker_phase",
      region: "northern_tides",
      short: "to the Tracker",
      comment: `to the Tracker. One goto objective whose trigger has no volume row and is bound to the phase's location row (tracker).`,
      objectives: ["pf_obj_goto_tracker"],
      areas: { pf_obj_goto_tracker: "tracker" },
      decls: [["location", "tracker"]],
      handles: [DOOR],
      body: `${DOOR}.open_tracker_door()
pf_obj_goto_tracker.announce()
sleep_until(pf_obj_goto_tracker.reached())
pf_obj_goto_tracker.finish()`,
    },
    {
      name: "boss_tracker_phase",
      region: "tracker",
      short: "enter, disrupt the power, kill the harpy",
      comment: `the Tracker. Three objectives in the order their names give: enter the Tracker (done when the party reveals the boss, pt_reveal_boss in the encounter's bundle), disrupt the power (the phase's own initial carry prefab: it brings the boss out) and kill the boss (the ultra harpy), who can only be hurt for a while after each relay carry; the last two come in turn until he is down. The shenanigans monitor and its volume are not written.`,
      objectives: ["pf_obj_enter_tracker", "pf_obj_disrupt_power", "pf_obj_kill_boss"],
      instances: [["strike_tracker_carry", "pf_carry_initial"]],
      encs: [TR],
      body: `${TR}.show_arena()
pf_obj_enter_tracker.announce()
sleep_until(${TR}.revealed())
pf_obj_enter_tracker.finish()
pf_obj_disrupt_power.announce()
pf_carry_initial.arm()
${TR}.begin_pickup()
sleep_until(pf_carry_initial.used())
pf_obj_disrupt_power.finish()
${TR}.begin_boss()
${TR}.begin_relays()
${TR}.begin_deliver()
pf_obj_kill_boss.announce()
sleep_until(${TR}.boss_cleared())
pf_obj_kill_boss.finish()`,
    },
    {
      name: "end_tracker_phase",
      region: "tracker",
      short: "the end of the strike",
      outro: true,
      comment: `the end of the strike. The phase row carries nothing; when the boss is down the strike is complete and the lifetime ends the game after the results (30 follows the #506 scripts' usage, unverified, e.g. cosmo_portal_2, which this folder follows).`,
      objectives: [],
      body: `sleep(3)
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: NT,
      header: `The Northern Tides: the encounter of fallen_northerntides_phase, in the bundle ${NT} (slice set 104). The Vex near, mid, far and on the hill with their sniper, the cyclopes (one at the crush turret), the Taken in ten squads, three skiffs and four step drops, the spider tank and the cave's captain and dregs, with the gate, step, enter and cave volumes. Authored from the row names; the order, and which squads come at which volume, are ours (the rows say neither). Not written: the seven intro skiffs' flight, the Blight prefabs (their Taken, polyps and tendril clouds), the Vex clouds and the warpgate, the carry prefab, the four turrets, the ammo drops, the firing areas and squad groups (the rows list no children), the boss pillar and the monitor of the shenanigans.`,
      extraDecls: ["strike_tracker_carry pf_carry_object"],
      body(e) {
        e.bools.push("approach_done = false");
        e.trig("pt_trigger_lower_steps", "pt_trigger_upper_steps", "pt_cave_approach", "pt_gate");
        e.member("sq_spider__tank");
        e.member("sq_cave_captain__captain");
        return `def begin_approach():
    sc_approach.wake()

# The Vex first; the cyclopes when the party reaches the lower steps; the Taken,
# the step drops and the skiffs at the upper steps; the spider tank and the cave
# at the cave approach.
script sc_approach():
    ${e.F(/^sq_vex_/)}
    sleep_until(pt_trigger_lower_steps.is_triggered())
    ${e.F(/^sq_cyclops/)}
    sleep_until(pt_trigger_upper_steps.is_triggered())
    ${e.F("sq_taken", "sq_steps_drop", /^sq_skiff_/)}
    sleep_until(pt_cave_approach.is_triggered())
    ${e.P("sq_spider", /^sq_cave_/)}
    wait_fall(sq_spider__tank)
    wait_fall(sq_cave_captain__captain)
    sleep_until(${e.D("sq_spider", /^sq_cave_/)})
    approach_done = true

def approach_cleared():
    return approach_done

def arm_relic():
    pf_carry_object.arm()

def relic_brought():
    return pf_carry_object.used()

def at_gate():
    return pt_gate.is_triggered()`;
      },
    },
    {
      bundle: ST,
      header: `The campus gates (d_door, devices): in both recordings of the original each of the three opens as a charge is placed. The Southern Tides: the encounter of gates_southerntides_phase, in the bundle ${ST} (slice set 168). The campus squads with their drops and snipers and the campus skiff, the charge zone's guards, Fallen and extras and the three charge skiffs, the timotaurs and the wanderer, and the three carry prefabs (the charge, then two sets of four delivery points). Authored from the row names; the order is ours. The campus, charge-zone and extras squads exist in three variants (no suffix or _fallen, _vex and _taken): the Fallen set is placed and the other two are not written (which one a run uses is not in the rows). Not written: the Vex clouds, the warpgates, the Blight prefabs, the polyps, the ammo drops, the monitors, the firing areas and squad groups (the rows list no children).`,
      extraDecls: ["strike_tracker_carry pf_carry_object0", "static_array<strike_tracker_carry, 4> pf_carry_object1", "static_array<strike_tracker_carry, 4> pf_carry_object2"],
      body(e) {
        e.bools.push("charge_done = false");
        e.decl("device", "d_door");
        return `def shut_gates():
    for gate in d_door:
        gate.set_device_position(0)

def open_first_gate():
    d_door[0].set_device_position(1)

def open_second_gate():
    d_door[1].set_device_position(1)

def open_last_gate():
    d_door[2].set_device_position(1)

def open_gates():
    for gate in d_door:
        gate.set_device_position(1)

def begin_campus():
    sc_campus.wake()

script sc_campus():
    ${e.F("sq_campus", "sq_skiff_campus")}
    ${e.F("sq_campus_drop", "sq_campus_sniper")}

def begin_charge():
    sc_charge.wake()

script sc_charge():
    ${e.F("sq_charge_guard", "sq_charge_zone_fallen")}
    ${e.F("sq_extras_fallen", /^sq_skiff_charge/)}
    charge_done = true

def arm_charge():
    pf_carry_object0.arm()

def charge_taken():
    return pf_carry_object0.taken()

def charge_brought():
    return pf_carry_object0.used()

# one charge of each set: both recordings of the original lay out the one with index 1, and never another of its set
def arm_second():
    pf_carry_object1[1].arm()

def first_delivered():
    return pf_carry_object1[1].used()

def arm_third():
    pf_carry_object2[1].arm()

def delivered():
    return pf_carry_object2[1].used()

def begin_timotaurs():
    sc_timotaurs.wake()

script sc_timotaurs():
    sleep_until(charge_done)
    ${e.F("sq_timotaur", "sq_wanderer")}`;
      },
    },
    {
      bundle: TR,
      header: `The Tracker: the encounter of boss_tracker_phase, in the bundle ${TR} (slice set 200). The two initial harpies, the pickup guards and adds, three snipers, the pickup, third-stage and delivery adds, the ultra harpy (squad sq_boss, member __ultra_harpy), the six relay carries (pf_carry_90_270 and its five siblings) and the reveal volume. Authored from the row names; the order is ours. Not written: the pickup, delivery and Vex clouds, the walls and centre avoidance object, the walls and centre pieces that move in the fight (devices: they can block the way), the exit door (no order for it is seen), the sweeps of the kill volumes (their resting state is switched as a recording does it), the firing areas and squad groups (the rows list no children), the machine and the sniper influencer.`,
      extraDecls: ["strike_tracker_carry pf_carry_90_270", "strike_tracker_carry pf_carry_90_180", "strike_tracker_carry pf_carry_180_90", "strike_tracker_carry pf_carry_180_270", "strike_tracker_carry pf_carry_270_90", "strike_tracker_carry pf_carry_270_180"],
      body(e) {
        e.decl("device", "d_beam");
        e.decl("device", "d_pit_floor");
        e.decl("hop_on", "ho_boss_invulnerability");
        e.decl("object_filter", "of_boss");
        e.bools.push("pickup_done = false", "boss_done = false");
        e.trig("pt_reveal_boss");
        e.member("sq_boss__ultra_harpy");
        return `# The beam and the pit floor are at position 1 when the original creates them. The floor's drop at the end is not written, so that nobody
# is dropped.
def show_arena():
    d_beam.set_device_position(1)
    d_pit_floor.set_device_position(1)

def revealed():
    return pt_reveal_boss.is_triggered()

def begin_pickup():
    sc_pickup.wake()

script sc_pickup():
    ${e.F("sq_initial_harpies", "sq_initial_pickup_adds", /^sq_sniper/)}
    ${e.F("sq_pickup_adds")}
    pickup_done = true

def begin_relays():
    sc_relays.wake()

# One relay after the other, in the order of both recordings, the last two in turn until the boss is down (recorded). The beam goes out
# with each and is back with the next; as long as it is out the boss can be hurt (gamewiki: "will drop its shield and become vulnerable to
# damage for a short time"; that the time is the beam's is ours).
script sc_relays():
    beam_out(3, 12.5)
    sleep(15)
    relay(pf_carry_180_270)
    relay(pf_carry_270_90)
    while not boss_done:
        relay(pf_carry_90_180)
        relay(pf_carry_180_90)

def relay(c):
    if boss_done:
        return
    c.arm()
    sleep_until(c.used() or boss_done)
    if c.used():
        beam_out(0.3, 30)

def beam_out(after, seconds):
    sleep(after)
    d_beam.set_device_position(0)
    ho_boss_invulnerability.clear_filter()
    sleep(seconds)
    ho_boss_invulnerability.set_filter(of_boss)
    d_beam.set_device_position(1)

def begin_deliver():
    sc_deliver.wake()

# Not waited on: the strike ends with its boss.
script sc_deliver():
    sleep_until(pickup_done)
    ${e.F("sq_deliver_adds")}
    ${e.F("sq_third_stage_adds")}

def begin_boss():
    ${e.P("sq_boss")}
    of_boss.add(sq_boss)
    ho_boss_invulnerability.set_filter(of_boss)  # off while the beam is out, see beam_out
    sc_boss.wake()

script sc_boss():
    wait_fall(sq_boss__ultra_harpy)
    boss_done = true

def boss_cleared():
    return boss_done`;
      },
    },
    {
      bundle: DOOR,
      id: 0x2b7394fe,
      header: `The tracker door, alone in its bundle (0x2b7394fe; no name found for it). Both recordings of the original create it at position 1 as the Northern Tides' goto objective is announced and move it to 0 four seconds after the relic is placed: 1 is shut.`,
      body(e) {
        e.decl("device", "d_tracker_door");
        return `def shut_tracker_door():
    d_tracker_door.set_device_position(1)

def open_tracker_door():
    d_tracker_door.set_device_position(0)`;
      },
    },
  ],
};

console.log(JSON.stringify(build(spec)));
