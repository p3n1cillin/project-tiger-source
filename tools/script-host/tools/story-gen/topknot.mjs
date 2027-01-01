// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { HDR, comment } from "../strike-gen/lib.mjs";
import { READY } from "../strike-gen/build.mjs";
import { PREFAB_DECLS, PREFAB_SHIPS, prefabFlight } from "../strike-gen/ships.mjs";
import { CUTSCENE_CLASS, buildBatch6 } from "./batch6_common.mjs";
import { echoComes } from "./echo.mjs";

export const W = "mission_topknot";
// No name was found for the mission's encounter bundles: each is a file named for its group id (ours).
const PATROLS = "bundle_4e8d6ed0";
const WALL = "bundle_71a2d9c5";
const COURT = "bundle_9e35e180";
const TOWER = "bundle_9caeadd0";
// The Ogre of the henchmen: the one entrance in his own list of sequences (table 0x81271A0B), by its name's hash.
const ogre = echoComes({ squad: "ogre_squad", performance: "ogre_machine", hopOn: "ogre_immune_hopon", filter: "ogre_immune_filter", scene: "0x36CD86BB", from: "spawn_monster_closet_intro" });
const SHROUD = "bundle_efe9269e";
const ORB = "bundle_d07a6888";
const ORYX = "bundle_a8d24bcb";
const SHIP = "bundle_6c4aec54";
const CATACOMB = "bundle_92fe2532";
const ARENA = "bundle_e57d6be6";
const OUTER = "bundle_e617722b";

// The patrol prefabs of the first bundle each keep their squads in rows <name>._squad[i] (and a dropship squad <name>._dropship_squad):
// a class per shape, the instance named for the prefab. Our names for the classes.
const PREFAB_NOTE = "The script places the squads; the prefab's objective and monitor are not written. Our name for the class.";
const patrolClass = (name, count, ship, methods) => `${HDR.trim()}
#
# es\\${W}\\${W}_${name}.esu
#
${comment(`A patrol prefab as the bundle keeps it (rows <name>._squad[0..${count - 1}]${ship ? " and <name>._dropship_squad" : ""}). ${PREFAB_NOTE}${ship ? " Its ship flies in, waits and leaves (strike-gen/ships.mjs); the squad is placed beside it as before (ours)." : ""}`)}

static_array<squad, ${count}> _squad
${ship ? `squad _dropship_squad\n${PREFAB_DECLS}` : ""}
${methods}
`;
const CLASSES = [
  [`${W}_patrol1`, patrolClass("patrol1", 1, false, "def place_squad():\n    _squad[0].place()")],
  [`${W}_patrol1_ship`, patrolClass("patrol1_ship", 1, true, "def place_squad():\n    _squad[0].place()\n\ndef place_dropship():\n    sc_fly__dropship_squad.wake()\n\n" + prefabFlight(PREFAB_SHIPS[W].patrol1))],
  [`${W}_patrol3`, patrolClass("patrol3", 3, false, "def place_one(i):\n    _squad[i].place()")],
  [`${W}_patrol4`, patrolClass("patrol4", 4, false, "def place_all():\n    for sq in _squad:\n        sq.place()")],
  [`${W}_gateway`, `${HDR.trim()}
#
# es\\${W}\\${W}_gateway.esu
#
${comment("A gateway the party walks through, as the recordings of the original (Project Golden Age's and ours) show it: the gateway stands from the moment it is made usable, its two push objects go again 2 s later, and its device rests at 0, sent as a snap. Position 1 is the other state, in which Oryx's henchmen come out. Our name for the class.")}

object gateway_object
object _o_gateway_push_1
object _o_gateway_push_2
device gateway_device

def activate():
    gateway_object.create()
    _o_gateway_push_1.create()
    _o_gateway_push_2.create()
    gateway_device.snap_device_position(0)
    sc_pushes.wake()

script sc_pushes():
    sleep(2)
    _o_gateway_push_1.delete_object()
    _o_gateway_push_2.delete_object()

def move(position):
    gateway_device.set_device_position(position)
`],
  [`${W}_cutscene`, CUTSCENE_CLASS(W)],
];

// The steps (each a list of squad rows) of the encounters, in the order one run of the live capture shows them change.
const WALL_TAKEN = ["taken_anchor1_squad", "taken_minion1_squad", "taken_summon1_squad", "taken_turret1_squad", "taken_minion2_squad", "taken_turret2_squad"];
const COURT_SQUADS = ["summoner1_squad", "summoner2_squad", "summoner3_squad", "sentry1_squad", "sentry2_squad", "sentry4_squad"];
const DOOR_SQUADS = [1, 2, 3, 4, 5, 6, 7].map((n) => `door_minion${n}_squad`).concat("door_anchor1_squad");
const SHROUD_SQUADS = ["door_minion1_squad", "door_minion2_squad", "door_minion3_squad"];


export const spec = {
  world: W,
  phaseBundle: W,
  start: ["breech", "phase_topknot_goto_wall"],
  pad: 34,
  generic: true, // the gateway's device position must not switch off the squad arming and door stand-ins of every bundle
  binds: { 1: [["gateway_activate_trigger", "gateway_activate_volume"]] },
  extraClasses: CLASSES,
  encountersComment: `The encounters are the mission's own bundles; none has a name found, so each is a file named for its group id. Which phase and objective a squad belongs to is ours; that one run of the live capture serves it, and in which order, is capture (see the README). The patrol bundle (0x4e8d6ed0) is a public-style set of patrol encounters that one run of the live capture serves on the mission host; it is written as that run shows it. The other slice bundles (0xabd45f37, 0x41b37e9c, 0x50e92c05 and the rest) are not written. Doors that are device rows (type 22) are sent only with D1_AH_SCRIPTS_DEVICE_ROWS=1.`,
  rootComment: `Regicide (world ${W}; activity 273 and the activities that name the same world). The root starts nothing of its own: it declares the ten phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the place of the outro phase (phase_topknot_cri_outro) is inferred; the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue and music sequences, its cinematics (but the outro's) and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: breech is slice set 8, wall 152, block 0, tower 136, shroud 128, and orb slice sets 104 and 105, which share one hash). One run of the live capture (Xbox 360, build 51539; label capture) shows the party start in slice 8 (the fixture's) and move 8, 152, 0, 136, 128, 104, 105 (the completion). A phase's region here is the slice its first objective is served in: the walk to the wall in breech (8), the wall assault in wall (152), the walk to the tower in block (0), the tower phases and the walks to the shroud and the orb in tower (136) and the Dead King's two stages and the outro in orb (104). The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "phase_topknot_goto_wall",
      region: "breech",
      short: "go to the wall (the start)",
      comment: `the start, so once the party is ready the activity goes live here. One objective, goto_volume_wall (a volume with its own trigger), active in slice 8 and then in 152: that it is done when the party is in the volume is inferred from the row names. The patrol bundle (${PATROLS}, served on the entry to slice 8) places its squads in the order one run of the live capture shows them change, as the objective starts (ours: which objective they belong to is not observed; they are not waited on). The phase's navigation point is not written.`,
      objectives: ["goto_volume_wall"],
      encs: [PATROLS],
      handles: [SHIP],
      body: `${READY}
goto_volume_wall.announce()
# one run of the live capture creates both of these at position 1 as the party arrives
${SHIP}.open_stern_door()
${PATROLS}.open_landing_zone()
${PATROLS}.place_patrols()
sleep_until(goto_volume_wall.reached())
goto_volume_wall.finish()`,
    },
    {
      name: "phase_topknot_assault_wall",
      region: "wall",
      short: "assault the wall, enter the gateway",
      comment: `the wall. Two objectives in the order one run of the live capture shows them, both active in slice 152: assault_gateway (no trigger of its own) and enter_gateway (a volume with its own trigger; done when the party is in the volume is inferred from the row names). The wall's bundle (${WALL}, served on the entry to slice 152) places its squads in the eight steps that run shows them change (Cabal and Hive minions and anchor, three more Hive minions, then the Taken minion, anchor, turrets and summoner), each once the one before is dead (ours: that the steps are sequential is not observed), as the first objective starts; it is done once the last is dead (ours). The wall's gateway prefab stands as the assault starts. Once the first objective is done, the second waits for the gateway trigger (gateway_activate_trigger, with its volume gateway_activate_volume) and then activates the prefab (ours: read from the row names; the live capture shows neither). The enter volume also ends that wait, so a party that crossed the trigger too early is not stuck. The phase's gateway look trigger and point (no verb reads a look trigger), rapture hop-on and filter (what turning the hop-on on would do is not known) and the wall monitor are not written.`,
      objectives: ["assault_gateway", "enter_gateway"],
      decls: [["trigger_volume", "gateway_activate_volume"], ["player_trigger", "gateway_activate_trigger"]],
      encs: [WALL],
      handles: [CATACOMB, TOWER],
      body: `assault_gateway.announce()
${WALL}.begin_assault()
sleep_until(${WALL}.assault_cleared())
assault_gateway.finish()
enter_gateway.announce()
${CATACOMB}.open_gate()  # one run of the live capture creates it at 1 as this objective starts
sleep_until_timeout(gateway_activate_trigger.is_triggered() or enter_gateway.reached(), 10)  # the original's comes 10 s after the last Taken
${WALL}.activate_gateway()
sleep_until(enter_gateway.reached())
enter_gateway.finish()
${TOWER}.rest_lures()  # ours: at 0 before the phase that moves them; the run shows them at 0 before it raises them`,
    },
    {
      name: "phase_topknot_goto_tower",
      region: "block",
      short: "go to the tower",
      comment: `the way to the tower. One objective, goto_volume_tower (a volume with its own trigger), active in slice 0 and then in 136: that it is done when the party is in the volume is inferred from the row names. The courtyard's bundle (${COURT}, served on the entry to slice 0) places the six squads that run shows change (the three summoners and the first, second and fourth sentries) as the objective starts (ours). The phase's tower trigger is not written.`,
      objectives: ["goto_volume_tower"],
      encs: [COURT],
      handles: [TOWER],
      body: `goto_volume_tower.announce()
# one run of the live capture raises it during this walk, at the door anchor squad; this script places that squad later, so the order comes here (inferred)
${TOWER}.open_entrance_lure()
${COURT}.place_courtyard()
sleep_until(goto_volume_tower.reached())
goto_volume_tower.finish()`,
    },
    {
      name: "phase_topknot_assault_tower",
      region: "tower",
      short: "assault the tower",
      comment: `the tower. One objective, kill_ai (no trigger of its own), active in slice 136. The tower's bundle (${TOWER}, served on the entry to slice 136) places its door squads in the order that run shows them change, and the objective is done once the last is dead (ours: what counts is not observed). The phase's tower trigger and door point are not written.`,
      objectives: ["kill_ai"],
      encs: [TOWER],
      handles: [ARENA],
      body: `kill_ai.announce()
${TOWER}.open_encounter_lure()  # one run of the live capture shows it as this objective starts
${ARENA}.open_arena_door()  # one run of the live capture opens it once these are dead; here as the phase starts, so it is never in the way
${TOWER}.begin_door()
sleep_until(${TOWER}.door_cleared())
kill_ai.finish()`,
    },
    {
      name: "phase_topknot_henchmen_tower",
      region: "tower",
      short: "pursue Oryx, kill the henchmen",
      comment: `the henchmen. Two objectives, pursue_oryx_tower and kill_henchmen (no trigger of its own), both in slice 136. One run of the live capture shows the tower objectives overlap in time; here they run one after the other (ours). The first is announced and done once the visage squad is dead, 30 s after it is placed at the latest (ours). The second is announced in that run but never shown active: it is scripted as reached, labelled so; its squads (the gladiator and ogre, then the arena anchors and minion, in the order that run shows them change) are placed one step at a time, each once the one before is dead (ours). The phase's quarantine monitor and trigger and the look trigger and points are not written.`,
      objectives: ["pursue_oryx_tower", "kill_henchmen"],
      encs: [TOWER],
      handles: [ARENA],
      body: `pursue_oryx_tower.announce()
${ARENA}.open_arena_door()  # again, for a start at this phase (one run of the live capture shows it as this objective starts)
${ARENA}.rest_gateway()
${TOWER}.place_visage()
sleep_until_timeout(${TOWER}.visage_gone(), 30)  # ours; oryx_spawn_line_volume lies in another area, so it is no use here
# One run of the live capture shuts the arena door again after the visage appears; not written, so that nobody is shut out.
pursue_oryx_tower.finish()
kill_henchmen.announce()
${TOWER}.begin_henchmen()
# one run of the live capture opens the tower gateway as the gladiator appears
${ARENA}.open_gateway()
sleep_until(${TOWER}.henchmen_cleared())
kill_henchmen.finish()`,
    },
    {
      name: "phase_topknot_goto_shroud",
      region: "tower",
      short: "go to the shroud",
      comment: `the way to the shroud. One objective, goto_volume_shroud (a volume with its own trigger), active in slice 136: that it is done when the party is in the volume is inferred from the row names. The phase's teleport trigger and volume, the shroud trigger and the nav point are not written.`,
      objectives: ["goto_volume_shroud"],
      handles: [ARENA],
      body: `${ARENA}.invite()
goto_volume_shroud.announce()
sleep_until(goto_volume_shroud.reached())
goto_volume_shroud.finish()`,
    },
    {
      name: "phase_topknot_goto_orb",
      region: "tower",
      short: "go to the orb",
      comment: `the way to the orb. One objective, goto_volume_orb (a volume with its own trigger), active in slice 136 and then in 128: that it is done when the party is in the volume is inferred from the row names. One run of the live capture raises the bridge and opens the outer door during this walk, the door at its squads, and the inner door as the objective ends. Where, is read from the content (inferred): the bridge has a kickoff trigger of its own in this phase, 40 m before it (or the wider one of the door's bundle, for a party that walks past it), the door's bundle one on the platform beyond the bridge, and the objective's volume lies between the two doors. The bridge's objects are made as slice 128 loads: an order from the tower went out before they were there, and a tester saw no bridge the first time (that the one is the reason for the other is inferred). The orb flame door opens as the walk starts: its place is not known. The flame look trigger and the suppress waypoint volume are not written.`,
      objectives: ["goto_volume_orb"],
      encs: [SHROUD],
      handles: [ORB, OUTER],
      decls: [["trigger_volume", "bridge_kickoff_volume"]],
      instances: [["player_trigger", "bridge_kickoff_trigger bind(bridge_kickoff_volume)"], ["device", "orb_flame_door_device"]], // the device is a row of the phase bundle with no phase prefix
      defs: `bool door_open = false

def open_the_door():
    if not door_open:
        door_open = true
        ${OUTER}.open_outer_door()
        ${SHROUD}.place_door()

script sc_way_to_the_orb():
    bridge_kickoff_trigger.reset()
    sleep_until_timeout(bridge_kickoff_trigger.is_triggered() or ${SHROUD}.near_the_bridge() or goto_volume_orb.reached(), 60)  # open value: ours, nobody is left before a bridge that never comes
    ${SHROUD}.raise_bridge()
    sleep_until_timeout(${SHROUD}.at_the_door() or goto_volume_orb.reached(), 60)  # open value: ours
    open_the_door()`,
      body: `goto_volume_orb.announce()
orb_flame_door_device.set_device_position(0.1)  # recorded value
${SHROUD}.watch_the_door()
sc_way_to_the_orb.wake()
sleep_until(goto_volume_orb.reached())
open_the_door()  # for whoever is still on the way, if the party was never reported at it
${ORB}.open_inner_door()
goto_volume_orb.finish()`,
    },
    {
      name: "phase_topknot_deadking_opening_orb",
      region: "orb",
      short: "the Dead King, the opening stage",
      comment: `the orb, first half. One objective, opening_stage (no trigger of its own), active in slice 104. The orb's bundle (${ORB}, served on the entry to slice 104) places its first-stage squads (the two minions with their turrets) as the objective starts, then the Dead King's squad and the first anchor in the order one run of the live capture (Xbox 360, build 51539) shows them change (ours: which stage belongs to which objective); it is done once the minions, turrets and anchor are dead (ours: the Dead King's squad is not waited on here). The phase's quarantine volume and orb point are not written.`,
      objectives: ["opening_stage"],
      encs: [ORB],
      body: `opening_stage.announce()
${ORB}.begin_opening()
${ORB}.open_inner_door()  # again, for a start at this phase
# One run of the live capture shuts the inner door again as this stage starts; not written, so that nobody is shut out.
sleep_until(${ORB}.opening_cleared())
opening_stage.finish()`,
    },
    {
      name: "phase_topknot_deadking_closing_orb",
      region: "orb",
      short: "the Dead King, the closing stage",
      comment: `the orb, second half. One objective, closing_stage (no trigger of its own), active in slice 104 and then in 105. The orb's second to fourth stage squads (the second stage's minion and anchor, the third stage's two minions and anchor and three fourth-stage nodes, in the order one run of the live capture shows them change) come on the clocks and at the Dead King's health of Project Golden Age's recording, and the objective is done once the Dead King's squad is dead (ours: what counts is not observed). The mass state change that run shows on entering slice 105 is not an activation and is not written. The phase's encounter and veil quarantine volumes and orb point are not written.`,
      objectives: ["closing_stage"],
      encs: [ORB],
      body: `closing_stage.announce()
${ORB}.begin_closing()
sleep_until(${ORB}.closing_cleared())
closing_stage.finish()`,
    },
    {
      name: "phase_topknot_cri_outro",
      region: "orb",
      short: "the outro cinematic (inferred last)",
      outro: true,
      comment: `the end of the mission. One run of the live capture shows a cinematic after the completion; which cinematic it is is not observed, so that this phase is that one is inferred from its name and its cinematic row (pf_190_swd) and it is scripted last. The activity is completed as the phase starts (that run shows the completion before the cinematic), then the cinematic plays. The lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified). What the cinematic shows is not written; playback is never on the wire.`,
      objectives: [],
      instances: [[`${W}_cutscene`, "pf_190_swd"]],
      body: `set_activity_complete()
pf_190_swd.play()
sleep_until(pf_190_swd.done())`,
    },
  ],
  encounters: [
    {
      bundle: PATROLS,
      id: 0x4e8d6ed0,
      header: `The patrols: the bundle 0x4e8d6ed0 (slice set 8; no name found for it), a public-style set of patrol encounters that one run of the live capture serves on the mission host. Written: the prefabs one run of the live capture shows change on the entry to slice 8, in that order (the Cabal power patrols a and then ribs a, the Hive plateau patrol a, the Cabal ribs patrol a with its dropship, the Cabal power patrol b, the Cabal plateau patrol a's squads 0, 2 and 1, then the power ribs patrol a's dropship). Which squads of the Hive plateau patrol changed is not stated: all four are placed (open). Not written: every other prefab of the bundle (the other patrols, the champion encounters, the Taken blight sets, the objectives and monitors, the beacons and screens, the champion summon terminals): one run of the live capture does not show them change and what places them is not in the rows.`,
      extraDecls: [
        `${W}_patrol1 sp_pow_ca_ent_a`, `${W}_patrol1_ship sp_pow_ca_ribs_a`, `${W}_patrol4 sp_enc_hi_plateau_a`,
        `${W}_patrol1_ship sp_enc_ca_ribs_a`, `${W}_patrol1 sp_pow_ca_ent_b`, `${W}_patrol3 sp_enc_ca_plateau_a`,
      ],
      body(e) {
        e.decl("device", "lz_device");
        return `def open_landing_zone():
    lz_device.set_device_position(1)

def place_patrols():
    sp_pow_ca_ent_a.place_squad()
    sp_pow_ca_ribs_a.place_squad()
    sp_enc_hi_plateau_a.place_all()
    sp_enc_ca_ribs_a.place_squad()
    sp_enc_ca_ribs_a.place_dropship()
    sp_pow_ca_ent_b.place_squad()
    sp_enc_ca_plateau_a.place_one(0)
    sp_enc_ca_plateau_a.place_one(2)
    sp_enc_ca_plateau_a.place_one(1)
    sp_pow_ca_ribs_a.place_dropship()`;
      },
    },
    {
      bundle: WALL,
      id: 0x71a2d9c5,
      header: `The wall: the bundle 0x71a2d9c5 (slice set 152; no name found for it). Written: the squads one run of the live capture shows change after the party enters slice 152, in that order (the Cabal minion, the Hive minions and anchor; then the Taken minion and anchor, the first turret and summoner, the second minion and the second turret). Not written: the second Cabal anchor, the fifth Hive minion, the Taken major, the second anchor and summoner, the blight spawners, the approach triggers and the assault objective: one run of the live capture does not show them change and what places them is not in the rows.`,
      extraDecls: [`${W}_gateway wall_gateway`],
      body(e) {
        e.bools.push("assault_done = false");
        e.trig("gateway_approach_trigger:gateway_approach_volume");
        e.trig("bow_approach_trigger:bow_approach_volume");
        return `def begin_assault():
    sc_assault.wake()

def activate_gateway():
    wall_gateway.activate()

# The order is one run of the live capture; the clocks are Project Golden Age's recording of the original, which brings the Taken when somebody comes near the gateway.
script sc_assault():
    ${e.P("cabal_minion1_squad", "hive_anchor1_squad", "hive_minion2_squad")}
    sleep(0.9)
    ${e.P("hive_minion1_squad")}
    sleep(0.9)
    ${e.P("hive_minion3_squad")}
    sleep(1.2)
    ${e.P("hive_minion4_squad")}
    sleep_until(gateway_approach_trigger.is_triggered() or bow_approach_trigger.is_triggered() or ${e.D("cabal_minion1_squad", "hive_anchor1_squad", "hive_minion1_squad", "hive_minion2_squad", "hive_minion3_squad", "hive_minion4_squad")})
    sleep(4.1)
    ${e.P("taken_anchor1_squad", "taken_minion1_squad")}
    sleep(1)
    ${e.P("taken_summon1_squad", "taken_turret1_squad")}
    sleep(14.9)
    ${e.P("taken_minion2_squad")}
    sleep(0.8)
    ${e.P("taken_turret2_squad")}
    sleep_until(${e.D(...WALL_TAKEN)})
    assault_done = true

def assault_cleared():
    return assault_done`;
      },
    },
    {
      bundle: COURT,
      id: 0x9e35e180,
      header: `The courtyard: the bundle 0x9e35e180 (slice set 0; no name found for it). Written: the squads one run of the live capture shows change after the party enters slice 0 (the three summoners and the first, second and fourth sentries). Not written: the mezzanine, the other sentries, the door sentries, the champion, shard and blight squads, the blight and shard objects, the monitors, the triggers and the objectives: one run of the live capture does not show them change and what places them is not in the rows.`,
      body(e) {
        return `def place_courtyard():
    ${e.P(...COURT_SQUADS)}`;
      },
    },
    {
      bundle: TOWER,
      id: 0x9caeadd0,
      header: `The tower: the bundle 0x9caeadd0 (slice set 136; no name found for it). Written: the squads one run of the live capture shows change after the party enters slice 136, in that order (the first three door minions, then the sixth and seventh, the first door anchor, the fourth and fifth door minions; the visage; the gladiator and the ogre; then the first arena anchor, the first arena minion and the fourth arena anchor). The split into the door steps, the visage and the henchmen steps is ours. Not written: the other door and arena squads, the portal blight, the gladiator's immune hop-on and filter, his and the Visage's performances, the monitors, the triggers and the objectives: one run of the live capture does not show them change and what places them is not in the rows.`,
      body(e) {
        e.bools.push("door_done = false", "backfield_in = false", "henchmen_done = false");
        e.trig("midfield_trigger:midfield_volume");
        e.trig("backfield_trigger:backfield_volume");
        e.decl("device", "entrance_lure_device");
        e.decl("device", "encounter_lure_device");
        ogre.declare(e);
        return `def rest_lures():
    entrance_lure_device.set_device_position(0)
    encounter_lure_device.set_device_position(0)

def open_entrance_lure():
    entrance_lure_device.set_device_position(1)

def open_encounter_lure():
    encounter_lure_device.set_device_position(1)

def begin_door():
    sc_door.wake()

# The order is one run of the live capture; the clocks are Project Golden Age's recording of the original. While the door's champion lives his two groups fill up again.
script sc_door():
    ${e.P("door_minion1_squad", "door_minion2_squad", "door_minion3_squad")}
    sc_backfield.wake()
    sleep_until_timeout(midfield_trigger.is_triggered(), 4.3)
    ${e.P("door_minion6_squad", "door_minion7_squad")}
    sleep(4)
    ${e.P("door_anchor1_squad")}
    sc_refill.wake()
    sleep_until(backfield_in and ${e.D(...DOOR_SQUADS)})
    sc_refill.kill()
    door_done = true

script sc_backfield():
    sleep_until_timeout(backfield_trigger.is_triggered(), 34)
    ${e.P("door_minion4_squad", "door_minion5_squad")}
    backfield_in = true

# The recording adds seven to the one and six to the other within 70 s, one at a time; a refill here brings what is missing.
script sc_refill():
    for round in [1, 2, 3]:
        sleep(14)
        if not ${e.D("door_anchor1_squad")}:
            door_minion6_squad.respawn()
        sleep(10)
        if not ${e.D("door_anchor1_squad")}:
            door_minion7_squad.respawn()

def door_cleared():
    return door_done

def place_visage():
    ${e.P("visage_squad")}

def visage_gone():
    return ${e.D("visage_squad")}

def begin_henchmen():
    sc_henchmen.wake()

# The order is one run of the live capture; the clocks are Project Golden Age's recording of the original. The room keeps filling while the Colossus and the Ogre stand; their deaths end it.
script sc_henchmen():
    ${e.P("gladiator_squad")}
    sc_arena.wake()
    sleep(12.2)
    ${ogre.before.join("\n    ")}
    ${e.P("ogre_squad")}
    ${ogre.after.join("\n    ")}
    sleep_until(${e.D("gladiator_squad", "ogre_squad")})
    sc_arena.kill()
    henchmen_done = true

${ogre.script}

script sc_arena():
    sleep(7)
    ${e.P("arena_anchor1_squad")}
    sleep(20)
    ${e.P("arena_minion1_squad")}
    sleep(24.9)
    arena_anchor1_squad.respawn()
    sleep(20.1)
    arena_minion1_squad.respawn()
    sleep(25.8)
    arena_anchor1_squad.respawn()
    ${e.P("arena_anchor4_squad")}
    sleep(19)
    arena_minion1_squad.respawn()

def henchmen_cleared():
    return henchmen_done`;
      },
    },
    {
      bundle: SHROUD,
      id: 0xefe9269e,
      header: `The shroud door: the bundle 0xefe9269e (slice set 128; no name found for it). Written: the three door minions one run of the live capture shows change after the party enters slice 128. The five bridge objects are ordered as that run orders them. Not written: the door defenders, the Taken effect object, the shroud objective and the other triggers: one run of the live capture does not show them change and what places them is not in the rows.`,
      body(e) {
        e.obj("bridge00", "bridge01", "bridge02", "bridge03", "bridge04");
        const bridge = [0, 1, 2, 3, 4];
        e.trig("door_platform_trigger:door_platform_volume", "door_fallback_trigger:door_fallback_volume");
        return `def place_door():
    ${e.P(...SHROUD_SQUADS)}

# The platform before the door, beyond the bridge; and the bigger volume round it, which begins on the near side: a party can walk past
# the bridge's kickoff volume, not past this one.
def watch_the_door():
    door_platform_trigger.reset()
    door_fallback_trigger.reset()

def near_the_bridge():
    return door_fallback_trigger.is_triggered() or at_the_door()

def at_the_door():
    return door_platform_trigger.is_triggered()

def raise_bridge():
${bridge.map((i) => `    bridge0${i}.create()`).join("\n")}
    sc_bridge.wake()

# One after another, about half a second apart, as one run of the live capture has them.
script sc_bridge():
${bridge.map((i) => `    bridge0${i}.set_device_position(1)`).join("\n    sleep(0.5)\n")}`;
      },
    },
    {
      bundle: ORB,
      id: 0xd07a6888,
      header: `The orb: the bundle 0xd07a6888 (slice set 104; no name found for it). Written: the squads one run of the live capture shows change after the party enters slice 104, in that order (the first stage's first two minions with two turrets, the Dead King's squad, the first anchor; the second stage's minion and anchor; the third stage's two minions and anchor; three nodes of the fourth stage's first minion); the veil, made present as the veil stage of the closing fight begins and gone once the king is dead (a tester: his wings did not block the outside; the moments are ours). Which turret squads the first stage's turrets are is read from the names (the first two minions'): open. Not written: the other minions, anchors and nodes, the blight spawners, the Dead King's camouflage and teleport destinations, the intro prefab, the hop-ons and filters, the monitor, the kickoff trigger and the objectives: one run of the live capture does not show them change and what places them is not in the rows.`,
      body(e) {
        e.bools.push("opening_done = false", "closing_done = false");
        e.decl("device", "orb_inner_door_device");
        e.decl("object", "veil");
        e.member("deadking_squad__deadking");
        e.trig("deadking_kickoff_trigger:deadking_kickoff_volume");
        return `def open_inner_door():
    orb_inner_door_device.set_device_position(1)

def begin_opening():
    sc_opening.wake()

def king_down():
    return ${e.D("deadking_squad")}

# The Dead King stands first and his health brings the stages; their groups and clocks: Project Golden Age's recording of the original.
script sc_opening():
    ${e.P("deadking_squad")}
    sleep_until_timeout(deadking_kickoff_trigger.is_triggered(), 60)
    sc_stage1.wake()
    sleep_until(king_down() or deadking_squad__deadking.get_health_fraction() <= 0.75)
    sc_stage1.kill()
    if not king_down():
        sc_stage2.wake()
    sleep_until(king_down() or deadking_squad__deadking.get_health_fraction() <= 0.5)
    sc_stage2.kill()
    opening_done = true

script sc_stage1():
    ${e.P("stage1_minion1_squad", "stage1_minion2_squad", "stage1_minion1_turret_squad", "stage1_minion2_turret_squad")}
    sleep(20.7)
    ${e.P("stage1_anchor1_squad")}
    sleep(9.3)
    stage1_minion2_turret_squad.respawn()
    sleep(14.8)
    stage1_minion2_turret_squad.respawn()
    sleep(16.1)
    for sq in [stage1_minion1_squad, stage1_minion1_turret_squad, stage1_minion2_squad, stage1_minion2_turret_squad]:
        sq.respawn()

script sc_stage2():
    sleep(14.9)
    ${e.P("stage2_minion1_squad", "stage2_anchor1_squad")}

def opening_cleared():
    return opening_done

def begin_closing():
    sc_closing.wake()

script sc_closing():
    sc_stage3.wake()
    sleep_until(king_down() or deadking_squad__deadking.get_health_fraction() <= 0.25)
    sc_stage3.kill()
    if not king_down():
        veil.create()
        sc_veil.wake()
    sleep_until(king_down())
    sc_veil.kill()
    veil.delete_object()
    closing_done = true

script sc_stage3():
    sleep(4.5)
    ${e.P("stage3_minion1_squad", "stage3_minion2_squad")}
    sleep(36.1)
    ${e.P("stage3_anchor1_squad")}
    sleep(24.9)
    stage3_minion1_squad.respawn()

script sc_veil():
    sleep(29.7)
    ${e.P("stage4_minion1_node5_squad")}
    sleep(35.6)
    stage4_minion1_node5_squad.respawn()
    sleep(34.4)
    ${e.P("stage4_minion1_node3_squad")}
    sleep(40.1)
    ${e.P("stage4_minion1_node2_squad")}

def closing_cleared():
    return closing_done`;
      },
    },
    {
      bundle: SHIP,
      id: 0x6c4aec54,
      header: `The ship's stern door: the bundle 0x6c4aec54 (no name found for it). Written: its one device row, which one run of the live capture creates at position 1 as the party arrives.`,
      body(e) {
        e.decl("device", "stern_door_device");
        return `def open_stern_door():
    stern_door_device.set_device_position(1)`;
      },
    },
    {
      bundle: CATACOMB,
      id: 0x92fe2532,
      header: `The catacomb gate: the bundle 0x92fe2532 (no name found for it). Written: the catacomb gate device. Not written: the tower door device (that run does not show it ordered).`,
      body(e) {
        e.decl("device", "catacomb_gate_device");
        return `def open_gate():
    catacomb_gate_device.set_device_position(1)`;
      },
    },
    {
      bundle: ARENA,
      id: 0xe57d6be6,
      header: `The tower arena's doors: the bundle 0xe57d6be6 (no name found for it). Written: the arena door device and the tower gateway prefab. Not written: the cell door: one run of the live capture does not show it ordered.`,
      extraDecls: [`${W}_gateway tower_gateway`],
      body(e) {
        e.decl("device", "tower_arena_door_device");
        return `def open_arena_door():
    tower_arena_door_device.set_device_position(1)

def rest_gateway():
    tower_gateway.move(0)

def open_gateway():
    sc_henchmen_out.wake()

script sc_henchmen_out():
    tower_gateway.move(1)
    sleep(7)
    tower_gateway.move(0)
    sleep(7.1)
    tower_gateway.move(1)

def invite():
    sc_henchmen_out.kill()
    tower_gateway.activate()`;
      },
    },
    {
      bundle: OUTER,
      id: 0xe617722b,
      header: `The outer door of the orb: the bundle 0xe617722b (no name found for it). Written: its door device.`,
      body(e) {
        e.decl("device", "orb_outter_door_device");
        return `def open_outer_door():
    orb_outter_door_device.set_device_position(1)`;
      },
    },
    {
      bundle: ORYX,
      id: 0xa8d24bcb,
      header: `The Oryx spawn line: the bundle 0xa8d24bcb (served in every slice; no name found for it). Written: the Oryx spawn line trigger one run of the live capture shows change, with its volume. Not written: the music and the dialogue sequences (50 rows in all).`,
      body(e) {
        e.trig("oryx_spawn_line_trigger:oryx_spawn_line_volume");
        return `def oryx_line_crossed():
    return oryx_spawn_line_trigger.is_triggered()`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("topknot.mjs")) console.log(JSON.stringify(buildBatch6(spec)));
