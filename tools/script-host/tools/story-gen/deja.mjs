// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { HDR } from "../strike-gen/lib.mjs";
import { all, buildBatch7, el, plainObjective, sections } from "./batch7_common.mjs";

export const W = "mission_deja";
// The regions are slice sets' own names (lowercitadel 40, selection 80, strength 88, launchtubes 24). No name was found for the mission's
// four script bundles: each is a file named for its group id (ours). The objective rows carry no phase prefix (except the crystal
// phase's dummy objective): the host binds a phase member under the phase's name and then bare.
const START = "lowercitadel";
const CITADEL = "bundle_f9ce1750";
const STRENGTH = "bundle_63e75cfa";
const SELECTION = "bundle_72133705";
const TUBES = "bundle_f3b33635";

// Taniks' Ketch, the secret of the heroic mission (slice set 56): two rooms and the boss's.
const KETCH_1 = "bundle_96e58c53";
const KETCH_2 = "bundle_d502800f";
const KETCH_3 = "bundle_d1250fdc";

const OBJECTIVE = plainObjective(W);
const obj = (name) => [OBJECTIVE.cls, name];

// The door locks are prefab rows (<name>[i].lock_device and its relic): a class of ours holds them.
const LOCK = `${W}_lock`;
const LOCK_CLASS = `${HDR.trim()}
#
# es\\${W}\\${LOCK}.esu
#
# One lock of a door as the bundle keeps it (rows <name>[i].key_object, .receptacle_object, .interact_object, .lock_device and
# .key_holder_filter): the relic a player carries, the stand it lies on, the spot at the door where it is placed, and the lock's light.
# Two recordings of the original agree on the positions: the stand 0.5 with its relic and 0.1 without, the spot 0 as the relic is
# taken and 1 as it is placed, the lock 0.1 and, two seconds after that, 1. A relic that is lost is back on its stand after about
# ten seconds, the spot at 0.1 until then. Only its bearer can place it. The lock_object is not ordered in either recording. Our
# name for the class.

object key_object
object receptacle_object
object interact_object
device lock_device
object_filter key_holder_filter
interactable _use
bool _armed = false
bool _placed = false
bool _open = false

def user_import():
    _use.import_only_bind(interact_object)

# lays the relic out, once
def arm():
    if not _armed:
        _armed = true
        sc_key.wake()

def opened():
    return _open

script sc_key():
    lock_device.set_device_position(0.1)
    receptacle_object.create()
    while not _placed:
        key_holder_filter.clear()
        key_object.make_carryable()
        key_object.create()
        _use.set_enabled_player_filter(key_holder_filter)
        interact_object.create()
        receptacle_object.set_device_position(0.5)
        while key_object.is_alive() and not _placed:
            carried()
        key_object.delete_object()
        if not _placed:
            interact_object.set_device_position(0.1)
            sleep(10)
    sleep(2)
    lock_device.set_device_position(1)
    _open = true

# One bearer, until he has placed it or has it no more.
def carried():
    # nobody but a bearer can use it in the game: is_active() without one is the lab assist's stand-in for him
    sleep_until(key_object.holder() != "" or not key_object.is_alive() or _use.is_active(), 0.1)
    bearer = key_object.holder()
    if bearer == "":
        _placed = key_object.is_alive()
        return
    receptacle_object.set_device_position(0.1)
    interact_object.set_device_position(0)
    _use.next_user()  # what was used before is not his
    key_holder_filter.clear()
    key_holder_filter.add_player(bearer)
    while key_object.holder() == bearer and key_object.is_alive() and not _placed:
        _placed = _use.next_user() != ""
        sleep(0.1)
    if _use.next_user() != "":
        _placed = true
    key_holder_filter.clear()  # a use comes without a name and goes to the object open to him: this one no more
    if _placed:
        interact_object.set_device_position(1)
`;
const POLYP = `${W}_polyp`;
const POLYP_CLASS = `${HDR.trim()}
#
# es\\${W}\\${POLYP}.esu
#
# A blight as the bundle keeps it (rows polyps[i].o_blight and .o_polyp): the script raises both objects. The Taken squad beside them
# (.sq_taken) has no members in the content and is not used. Our name for the class.

object o_blight
object o_polyp

def raise():
    o_blight.create()
    o_polyp.create()
`;
// Aboard the Ketch or on the way out: the two phases at the launch tubes end by either.
const wayOut = `sleep_until(destination_trigger.is_triggered() or secret_door_trigger.is_triggered() or ${KETCH_1}.aboard())
if not destination_trigger.is_triggered() and not ${KETCH_1}.aboard():
    explore_ketch_objective.announce()
    sleep_until(destination_trigger.is_triggered() or ${KETCH_1}.aboard())`;
const SECRET = {
  instances: [obj("explore_ketch_objective"), ["device", "secret_door_device"], ["trigger_volume", "secret_door_volume"], ["player_trigger", "secret_door_trigger"]],
  userImport: ["secret_door_trigger.import_only_bind(secret_door_volume)"],
};
// The strength doors and the launch-tubes door are device rows of the phase bundle itself: the phases that order them declare them.
const STRENGTH_DOORS = ["a", "b", "c", "d", "e"].map((x) => `strength_door_${x}_device`);

export const spec = {
  world: W,
  phaseBundle: W,
  start: [START, "goto_selection_phase"],
  pad: 24,
  generic: true, // the doors are not a hand tuning of the squads: the other bundles keep their helpers
  binds: {
    1: [["destination_trigger", "destination_volume"]],
    4: [["boss_room_trigger", "boss_room_volume"], ["exit_trigger", "exit_volume"]],
    5: [["quarantine_trigger", "quarantine_volume"]],
    6: [["destination_trigger", "destination_volume"]],
    8: [["destination_trigger", "destination_volume"]],
    9: [["destination_trigger", "destination_volume"]],
  },
  extraClasses: [[OBJECTIVE.cls, OBJECTIVE.text], [LOCK, LOCK_CLASS], [POLYP, POLYP_CLASS]],
  encountersComment: `The encounters are the mission's own bundles; none has a name found, so each is a file named for its group id. Which phase and objective a squad belongs to is ours; that one run of the live capture serves it, and in which order, is capture (see the README). The bundles of the slices that run does not visit (0xd1250fdc and 0x61b7ee6b) are not used.`,
  rootComment: `Lost to Light (world ${W}; activity 238, the normal path, and the activities that name the same world; activity 230 is a derived cinematic row of it). The root starts nothing of its own: it declares the eleven phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order the export lists them, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); which phase holds which objective is inferred from the phases' names, and the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The secret branch (the ketch objectives and the secret door; activity 239) is not in the normal path and is not scripted (open). The mission's music, its cinematics and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: lowercitadel is slice set 40, strength 88, selection 80 and launchtubes 24). One run of the live capture (Xbox 360, build 51539; label capture) shows the party start in slice 40 and move 40, 88, 80, 88, 24. A phase's region here is the slice its first objective is served in; the phases that hold no objective take the slice the objectives around them are in, and the last three phases take launchtubes, the slice that run ends in (the last phase's own location, moonbay, is slice set 56, which that run does not visit). The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "goto_selection_phase",
      region: START,
      short: "go to the selection (the start)",
      comment: `the start, so once the party is ready the activity goes live here. One objective, goto_selection_objective (its row carries no phase prefix, so placing it here is ours; no trigger of its own), active in slice 40 and then 88. The citadel's bundle (${CITADEL}, served on the entry to slice 40) places its ambient squads, in the order one run of the live capture shows them change (the third, the second, the first); the strength bundle's (${STRENGTH}, served on the entry to 88) first ambient squads (the skirmisher, the hunter and the wizard) follow. They are placed as the objective starts and not waited on (ambient: ours). The phase is done once its trigger (selection_trigger, bound to the phase's location selection: inferred from the names) has fired. The five strength doors (of the phase bundle) are created open as the objective goes active, in both runs of the live capture (capture); they are device rows, sent only with D1_AH_SCRIPTS_DEVICE_ROWS=1, like every device row here.`,
      objectives: [],
      instances: [obj("goto_selection_objective"), ...STRENGTH_DOORS.map((d) => ["device", d])], // phase-bundle rows with no phase prefix, as the objectives are
      decls: [["location", "selection"], ["player_trigger", "selection_trigger"]],
      userImport: ["selection_trigger.import_only_bind(selection)"],
      encs: [CITADEL, STRENGTH],
      body: `${READY}
goto_selection_objective.announce()
${STRENGTH_DOORS.map((d) => `${d}.set_device_position(1)`).join("\n")}
${CITADEL}.begin_ambient()
${STRENGTH}.begin_ambient()
sleep_until(selection_trigger.is_triggered())
goto_selection_objective.finish()`,
    },
    {
      name: "selection_entrance_phase",
      region: "selection",
      short: "the selection entrance",
      comment: `the entrance. The goto objective is announced again, as one run of the live capture shows it re-announced in slice 80 (the mapping of this phase to it is inferred from the names). The selection's bundle (${SELECTION}, served on the entry to slice 80) places its ambient squads in the order that run shows them change (the first, the second, the third and fourth together, the fifth, the sixth), as the objective starts, not waited on (ours). The phase is done once its destination trigger (destination_trigger, with its volume destination_volume) has fired (inferred from the name; trigger firing is never on the wire).`,
      objectives: [],
      instances: [obj("goto_selection_objective")],
      decls: [["trigger_volume", "destination_volume"], ["player_trigger", "destination_trigger"]],
      encs: [SELECTION],
      body: `${SELECTION}.create_boss_door()
goto_selection_objective.announce()
${SELECTION}.begin_ambient()
sleep_until(destination_trigger.is_triggered())
goto_selection_objective.finish()`,
    },
    {
      name: "selection_boss_phase",
      region: "selection",
      short: "kill the boss, gather the shard",
      comment: `the boss. Two objectives in the order one run of the live capture shows them, both active in slice 80: kill_boss_objective (shown announced only: that it is done once the boss squad is dead is ours) and gather_shard_objective (what completes it is not observed: its wait is an open value of ours). The objective rows carry no phase prefix, so placing them here is ours. The selection's bundle places the boss squad with the three ambient reinforcement squads, the first boss thrall squad, and the second boss thrall squad with the four boss anchors, in the order that run shows them change, as the first objective starts (one step at a time, ours); it is done once the boss squad is dead. The boss door (an object, created as the party enters the selection) is shut here by the original (both runs of the live capture order position 1); ours leaves it open, as no order opens it again and the way out is behind it. The phase's quarantine volume is not written.`,
      objectives: [],
      instances: [obj("kill_boss_objective"), obj("gather_shard_objective")],
      encs: [SELECTION],
      body: `kill_boss_objective.announce()
${SELECTION}.begin_boss()
sleep_until(${SELECTION}.boss_cleared())
kill_boss_objective.finish()
gather_shard_objective.announce()
sleep(10)  # open value: ours, nothing observed says what completes the shard
gather_shard_objective.finish()`,
    },
    {
      name: "selection_crystal_phase",
      region: "selection",
      short: "the crystal (dummy objective)",
      comment: `the crystal. One objective, dummy_objective (the only objective row that carries its phase's prefix; it has no incoming or completion sequence), shown announced only in slice 80 in one run of the live capture, after the shard. It is announced, held for a short time and completed (ours: nothing observed says what it waits for). In one filmed run the restricted zone is back about 30 s after the crystal is taken, and the escape objective comes about 8 s after that; the lines that play from the crystal on (dialog_40_sequence, recorded at the shard's end) last 28.9 s in the content. So Oryx's squad comes 30 s in, and the phase ends 10 s later (round figures, ours). That he comes only after the crystal, not in the fight, is from a published transcript of the mission; that run of the live capture has his squad after the boss's and before the ambush's, which fits. One run of the live capture shuts the boss door again as this objective goes active; not written, so that nobody is shut out. The phase's third-door volume (no phase prefix) is not written.`,
      objectives: [],
      bare: ["dummy_objective"],
      encs: [SELECTION],
      body: `dummy_objective.set_incoming()
dummy_objective.set_active()
sleep(30)  # ours: the lines after the crystal last 28.9 s (content), and one filmed run is quiet for about 30 s
${SELECTION}.begin_oryx()
sleep(10)  # ours: about 8 s in that run
dummy_objective.set_complete()
dummy_objective.clear()`,
    },
    {
      name: "selection_escape_phase",
      region: "selection",
      short: "escape the selection",
      comment: `the escape. One objective, escape_objective (its row carries no phase prefix, so placing it here is ours; no trigger of its own), active in slice 80 and then 88. The selection's bundle places the ambush as it starts, in the order one run of the live capture shows it change: the Taken boss squad, the rear squads, the chaser squads and the forward squads A, B and C (the grouping is ours); the objective is done once the phase's strength trigger (strength_trigger, bound to the phase's location strength: inferred from the names) has fired. The phase's boss-room and exit triggers (with their volumes) are declared; what they gate is not observed. The locks of the first and second doors (the strength bundle) are created at 0.1 as the objective goes active (capture, both runs).`,
      objectives: [],
      instances: [obj("escape_objective"), ...STRENGTH_DOORS.map((d) => ["device", d])],
      decls: [
        ["location", "strength"], ["player_trigger", "strength_trigger"],
        ["trigger_volume", "boss_room_volume"], ["player_trigger", "boss_room_trigger"],
        ["trigger_volume", "exit_volume"], ["player_trigger", "exit_trigger"],
      ],
      userImport: ["strength_trigger.import_only_bind(strength)"],
      encs: [SELECTION],
      handles: [STRENGTH],
      body: `escape_objective.announce()
${STRENGTH_DOORS.map((d) => `${d}.set_device_position(1)`).join("\n")}
${STRENGTH}.arm_doors()
${SELECTION}.begin_escape()
strength_trigger.reset()  # twice: the way in crossed it, and the first reset keeps an older crossing (src/early_triggers.mjs)
strength_trigger.reset()
sleep_until(strength_trigger.is_triggered())
escape_objective.finish()`,
    },
    {
      name: "strength_escape_a_phase",
      region: "strength",
      short: "pick up the key",
      comment: `the return to slice 88. One objective, pick_up_key_objective (its row carries no phase prefix; no trigger of its own), active in slice 88 in one run of the live capture. Which phase holds it is not observed: the escape phases are listed in an order the type-60 rows give and this one is where the return to 88 fits (ours). The strength bundle places the three ambush groups the export holds (a, b and c) together as it starts, as that run shows them change on the return to slice 88, and the objective is done once the phase's quarantine trigger (quarantine_trigger, with its volume quarantine_volume) has fired (inferred from the name; trigger firing is never on the wire). Both runs of the live capture shut strength door d in slice 88 at the first-door monitor; not written, so that nobody is shut out. The first door opens once its relic is placed, and the objective is done with it (ours: which of the two ends it is not observed). The door to the launch tubes opens as the phase starts. The first-door monitor of the bundle is not written.`,
      objectives: [],
      instances: [obj("pick_up_key_objective"), ...STRENGTH_DOORS.map((d) => ["device", d]), ["device", "launchtubes_door_a_device"]],
      decls: [["trigger_volume", "quarantine_volume"], ["player_trigger", "quarantine_trigger"]],
      encs: [STRENGTH],
      body: `pick_up_key_objective.announce()
${STRENGTH_DOORS.map((d) => `${d}.set_device_position(1)`).join("\n")}
${STRENGTH}.arm_doors()
launchtubes_door_a_device.set_device_position(1)
${STRENGTH}.begin_ambush()
quarantine_trigger.reset()  # twice: the way in crossed it, and the first reset keeps an older crossing (src/early_triggers.mjs)
quarantine_trigger.reset()
sleep_until(${STRENGTH}.first_open())
sleep_until(quarantine_trigger.is_triggered())
pick_up_key_objective.finish()`,
    },
    {
      name: "strength_escape_b_phase",
      region: "strength",
      short: "escape again",
      comment: `the second escape. The escape objective is announced again in slice 88 and stays active through the phases after this one until the last phase finishes it (one run of the live capture shows it announced again in 88 and then active until the activity completes; one escape objective across the phases is inferred, and which phase announces it again is ours). The second door opens once its two relics are placed. The doors are armed again and the door to the launch tubes is opened again for a start at this phase. One run or both of the live capture create the third door's locks (0.1) and the fourth door (0.5) around here (capture). The phase is done once its destination trigger (destination_trigger, with its volume destination_volume) has fired (inferred from the name; trigger firing is never on the wire).`,
      objectives: [],
      handles: [STRENGTH, TUBES],
      instances: [obj("escape_objective"), ["device", "launchtubes_door_a_device"]],
      decls: [["trigger_volume", "destination_volume"], ["player_trigger", "destination_trigger"]],
      body: `escape_objective.announce()
${STRENGTH}.arm_doors()
launchtubes_door_a_device.set_device_position(1)
${TUBES}.arm_door()
sleep_until(destination_trigger.is_triggered())`,
    },
    {
      name: "goto_launchtubes_phase",
      region: "strength",
      short: "go to the launch tubes",
      comment: `the walk to the launch tubes. The phase holds no objective: it ends when its trigger (launchtubes_trigger, bound to the phase's location launchtubes: inferred from the names) has fired, which one run of the live capture puts around the move from slice 88 to 24 (trigger firing is never on the wire).`,
      objectives: [],
      instances: [["device", "launchtubes_door_a_device"]],
      decls: [["location", "launchtubes"], ["player_trigger", "launchtubes_trigger"]],
      userImport: ["launchtubes_trigger.import_only_bind(launchtubes)"],
      body: `launchtubes_door_a_device.set_device_position(1)  # again, for a start at this phase
sleep_until(launchtubes_trigger.is_triggered())`,
    },
    {
      name: "launchtubes_escape_a_phase",
      region: "launchtubes",
      short: "the first ambush at the launch tubes",
      comment: `the first launch-tubes ambush. The phase holds no objective (the escape objective is still active). The launch tubes' bundle (${TUBES}, served on the entry to slice 24) places the D ambush's first waves in the order one run of the live capture shows them change (the first wave's anchors 0 and 2, then 1; the second wave's anchors and skirmishers; the third wave's Hive anchors with the first assault squad; the second assault squad), one step at a time, each once the one before is dead (ours; that the steps are sequential is not observed). The third door opens once its three relics are placed, as both runs of the live capture show. The phase is done once its destination trigger (destination_trigger, with its volume destination_volume) has fired (inferred from the name). It does not wait for the squads: this is an escape, and a tester who ran through reached the trigger before they were dead, after which nothing ended the phase.`,
      objectives: [],
      decls: [["trigger_volume", "destination_volume"], ["player_trigger", "destination_trigger"]],
      ...SECRET,
      encs: [TUBES],
      handles: [KETCH_1],
      body: `secret_door_device.set_device_position(1)  # the host lets it open in the heroic mission only, and not after a wipe
${TUBES}.arm_door()  # again, for a start at this phase
${TUBES}.begin_d()
${wayOut}`,
    },
    {
      name: "launchtubes_escape_b_phase",
      region: "launchtubes",
      short: "the second ambush at the launch tubes",
      comment: `the second launch-tubes ambush. The phase holds no objective. The launch tubes' bundle places the rest of what one run of the live capture shows change, in that order: the D ambush's first-wave snipers, the third wave's Fallen anchor and snipers and the third assault squad, then the E ambush's snipers, skirmishers and turret squad, one step at a time, each once the one before is dead (ours). The phase is done once its destination trigger (destination_trigger, with its volume destination_volume) has fired (inferred from the name). It does not wait for the squads: this is an escape, and a tester who ran through reached the trigger before they were dead, after which nothing ended the phase.`,
      objectives: [],
      decls: [["trigger_volume", "destination_volume"], ["player_trigger", "destination_trigger"]],
      ...SECRET,
      encs: [TUBES],
      handles: [KETCH_1],
      body: `secret_door_device.set_device_position(1)  # again, for a start at this phase
${TUBES}.begin_e()
${wayOut}`,
    },
    {
      name: "moonbay_phase",
      region: "launchtubes",
      short: "the moon bay (the end)",
      outro: true,
      comment: `the end. The phase's own location (moonbay) and trigger (moonbay_trigger, bound to it) are declared; one run of the live capture shows the activity complete in slice 24, without a visit to the moon bay (slice set 56). The launch tubes' bundle places the F ambush's wizard and hunter squads and the phase waits for them to be dead or for a player to be out in the moon bay (ours); the escape objective is then finished and the activity completed after a short wait (an open value of ours). The lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified).`,
      objectives: [],
      instances: [obj("escape_objective"), obj("explore_ketch_objective"), obj("clear_ketch_objective")],
      decls: [["location", "moonbay"], ["player_trigger", "moonbay_trigger"]],
      userImport: ["moonbay_trigger.import_only_bind(moonbay)"],
      encs: [TUBES],
      handles: [KETCH_1, KETCH_2, KETCH_3],
      defs: `# Taniks' Ketch, the secret: every Taken aboard within ten minutes, or the party goes home with nothing. The order of the rooms and
# doors is Project Golden Age's recording of the original (the second room's door 183 s after the secret door, its way out 100 s later,
# the boss's door 33 s after that, the end 329 s later); the ten minutes and the rule are in several guides of 2015.
script sc_ketch():
    ${KETCH_1}.begin_room()
    sleep_until(${KETCH_1}.room_cleared())
    ${KETCH_2}.open_entrance()
    ${KETCH_2}.begin_room()
    sleep_until(${KETCH_2}.room_cleared())
    ${KETCH_2}.open_exit()
    ${KETCH_2}.begin_hall()
    sleep_until(${KETCH_2}.hall_cleared())
    ${KETCH_3}.open_entrance()
    ${KETCH_3}.begin_boss()`,
      body: `if ${KETCH_1}.aboard():
    sc_ketch.wake()
    explore_ketch_objective.finish()
    clear_ketch_objective.announce()
    clear_ketch_objective._player_objective.timer_activate(600)
    clear_ketch_objective._player_objective.timer_start()
    sleep_until(${KETCH_3}.boss_cleared() or clear_ketch_objective._player_objective.timer_is_complete())
    if not ${KETCH_3}.boss_cleared():
        clear_ketch_objective._player_objective.set_failed()
        sleep(5)  # ours
        return
    clear_ketch_objective.finish()
    sleep(3)  # ours
    set_activity_complete()
    return
${TUBES}.begin_f()
# the party is at the way out: the original ends about 20 s from here with nothing left to kill (footage); the 30 s are ours
sleep_until_timeout(${TUBES}.f_cleared() or moonbay_trigger.is_triggered(), 30)
escape_objective.finish()
sleep(3)  # open value: ours
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: CITADEL,
      id: 0xf9ce1750,
      header: `The lower citadel: the bundle 0xf9ce1750 (slice set 40; no name found for it). Written: the squads one run of the live capture shows change, in that order: ambient squads 2, 1 and 0. Not written: the AI objective, the two kill volumes and the squad group: one run of the live capture does not show them change and what places them is not in the rows.`,
      body(e) {
        return sections(e, { ambient: [{ p: el(e, "ambient_squads", 2) }, { p: el(e, "ambient_squads", 1) }, { p: el(e, "ambient_squads", 0) }] });
      },
    },
    {
      bundle: STRENGTH,
      id: 0x63e75cfa,
      extraDecls: [`static_array<${LOCK}, 1> first_door_locks`, `static_array<${LOCK}, 2> second_door_locks`],
      header: `The strength: the bundle 0x63e75cfa (slice set 88; no name found for it). Written: the squads one run of the live capture shows change, in that order: ambient skirmisher 0, ambient hunter 0 and the ambient wizard squad; then, on the return to slice 88, the A, B and C ambush squads together. The first and second doors, their locks and the relics that open them are ordered. Not written: the other ambient skirmishers and hunter, the first-door monitor and ghost link, the ambush triggers and volumes, the objective rows, the Taken fx object, the kill volumes, the trooper utility objects and the squad groups: one run of the live capture does not show them change and what places them is not in the rows.`,
      body(e) {
        e.decl("device", "first_door_device");
        e.decl("device", "second_door_device");
        e.bools.push("first_done = false", "doors_armed = false", "second_done = false");
        return `${sections(e, {
          ambient: [{ p: el(e, "ambient_skirmisher_squads", 0) }, { p: el(e, "ambient_hunter_squads", 0) }, { p: ["ambient_wizard_squad"] }],
          ambush: [{ p: [/^ambush_[abc]_.*_squads$/] }],
        })}

# Each door has its relics: one for the first, two for the second. It opens four seconds after its last lock (recorded).
# Several steps ask for it; only the first counts: a script woken while it waits stops waiting, and the door would open without its relics.
def arm_doors():
    if not doors_armed:
        doors_armed = true
        sc_first_door.wake()
        sc_second_door.wake()
        sc_turret_a.wake()
        sc_turret_b.wake()

script sc_first_door():
    first_door_locks[0].arm()
    sleep_until(first_door_locks[0].opened())
    sleep(4)
    first_door_device.set_device_position(1)
    first_done = true

def first_open():
    return first_done

script sc_second_door():
    second_door_locks[0].arm()
    second_door_locks[1].arm()
    sleep_until(second_door_locks[0].opened() and second_door_locks[1].opened())
    sleep(4)
    second_door_device.set_device_position(1)
    second_done = true

# one recording: a turret squad comes back after 10 s empty, up to 2 bodies for A's and 5 for B's; not once the second door is open (ours)
${[["a", 1], ["b", 4]].map(([x, n]) => `script sc_turret_${x}():
    left = ${n}
    empty = 0
    while left > 0 and not second_done:
        sleep(1)
        if ambush_${x}_turret_squads[0].was_reported_alive() and ambush_${x}_turret_squads[0].alive_count() == 0:
            empty = empty + 1
        else:
            empty = 0
        if empty >= 10:
            ambush_${x}_turret_squads[0].respawn()
            left = left - 1
            empty = 0`).join("\n\n")}`;
      },
    },
    {
      bundle: SELECTION,
      id: 0x72133705,
      header: `The selection: the bundle 0x72133705 (slice set 80; no name found for it). Written: the squads one run of the live capture shows change, in that order: ambient squads 0, 1, 2 and 3, 4, 5; the boss squad with the ambient reinforcement squads 0 to 2; boss thrall squad 0; boss thrall squad 1 with the boss anchors 0 to 3; Oryx's squad; the Taken boss squad, the rear squads, the chaser squads and the forward squads A, B and C. The boss door object is created and moved. Not written: the Taken fx, blight and crystal objects, the invulnerability hop-on and filter, the blight and closet spawners, the performances, the boss, forward and rear-advance triggers and volumes, the objective rows and the squad groups: one run of the live capture does not show them change and what places them is not in the rows.`,
      body(e) {
        e.obj("boss_door_object", "taken_fx_object");
        e.sq("boss_thrall_squads");
        e.trig("ambush_forward_c_trigger:ambush_forward_c_volume");
        e.member("boss_squad__boss");
        return `# The door is a wall of smoke and its position 1 is shut (seen by a tester, 28 December 2026: the script shut it with the party still 35 m in
# front of it). The original shuts it in the boss phase. Ours leaves it open: no order opens it again and the way out is behind it.
def create_boss_door():
    boss_door_object.create()
    boss_door_object.set_device_position(0)
${sections(e, {
          ambient: [
            { p: el(e, "ambient_squads", 0) },
            { p: el(e, "ambient_squads", 1) },
            { p: el(e, "ambient_squads", 2, 3) },
            { p: el(e, "ambient_squads", 4) },
            { p: el(e, "ambient_squads", 5) },
          ],
          boss: [
            // his Thrall: Project Golden Age's recording of the original; the other groups are not in it
            { p: ["boss_squad"] },
            { x: ["sc_boss_thralls.wake()"] },
            // Baxx cannot be killed: a tester's run of 28 December 2026 has his health stop at 0.036 for good, as the boss of Queen's Ransom
            // does (traitor.mjs). The blight takes him; Oryx himself comes after the crystal (begin_oryx). Ours: the 5 %, the seconds, and that he is removed while the effect plays; his
            // performance (boss_performance) is not started, because no source gives the name of its scene.
            { x: ["sleep_until_timeout(boss_squad__boss.is_alive(), 30)", "sleep_until(boss_squad__boss.get_health_fraction() < 0.05 or squads_dead([boss_squad], []))  # he is taken: he cannot be killed", "taken_fx_object.create()", "sleep(4)", "boss_squad.remove()"] },
          ],
          oryx: [{ p: ["oryx_squad"] }],
          escape: [
            // the order and the clock: Project Golden Age's recording of the original (Oryx is there since the crystal)
            { x: ["sleep(4.2)"] },
            { p: [...all(e, "ambush_forward_a_squads"), ...el(e, "ambush_chaser_squads", 3)] },
            { x: ["sleep(2.9)"] },
            { p: el(e, "ambush_chaser_squads", 1) },
            { x: ["sleep(0.7)"] },
            { p: ["taken_boss_squad", ...all(e, "ambush_rear_squads")] },
            { x: ["sleep(2.2)"] },
            { p: [...all(e, "ambush_forward_b_squads"), ...el(e, "ambush_chaser_squads", 0)] },
            { x: ["sc_forward_c.wake()", "sleep(3.3)"] },
            { p: el(e, "ambush_chaser_squads", 2) },
            { x: ["sc_chasers.wake()"] },
          ],
        })}

script sc_boss_thralls():
    sleep(13.9)
    if boss_done:
        return
    place_squads([boss_thrall_squads[0]], [])
    sleep(29.7)
    if not boss_done:
        boss_thrall_squads[0].respawn()

script sc_forward_c():
    sleep_until(ambush_forward_c_trigger.is_triggered())
    place_squads([${all(e, "ambush_forward_c_squads").join(", ")}], [])

# three more rounds, one group after the other
script sc_chasers():
    for w in range(3):
        sleep(14.9)
        ambush_chaser_squads[3].respawn()
        sleep(2.9)
        ambush_chaser_squads[1].respawn()
        sleep(3)
        ambush_chaser_squads[0].respawn()
        sleep(3.2)
        ambush_chaser_squads[2].respawn()`;
      },
    },
    {
      bundle: TUBES,
      id: 0xf3b33635,
      extraDecls: [`static_array<${LOCK}, 3> third_door_locks`],
      header: `The launch tubes: the bundle 0xf3b33635 (slice set 24; no name found for it). Written: the squads one run of the live capture shows change, in that order: the D ambush's first-wave anchors 0 and 2, then 1; the second wave's anchors and skirmishers; the third wave's Hive anchors 0 and 1 with Hive assault 0; Hive assault 1; the first-wave snipers, the third wave's Fallen anchor and snipers, Hive assault 2; the E ambush's snipers, skirmishers and turret squad; the F ambush's wizard 0 with hunter 0; the third and fourth door devices, the third door's locks and the relics that open them. Not written: the F ambush's suppressor, the E ambush's suppressors, the E and F triggers and volumes, the Taken fx object, the kill volumes, the trooper utility objects and the squad groups: one run of the live capture does not show them change and what places them is not in the rows.`,
      body(e) {
        e.decl("device", "third_door_device");
        e.decl("device", "fourth_door_device");
        e.bools.push("door_armed = false");
        return `# Three relics open it, three seconds after the last lock (recorded). The fourth door stays at 0.5, as recorded.
def arm_door():
    fourth_door_device.set_device_position(0.5)
    if not door_armed:  # once: woken again it would stop waiting for the relics
        door_armed = true
        sc_third_door.wake()

script sc_third_door():
    third_door_locks[0].arm()
    third_door_locks[1].arm()
    third_door_locks[2].arm()
    sleep_until(third_door_locks[0].opened() and third_door_locks[1].opened() and third_door_locks[2].opened())
    sleep(3)
    third_door_device.set_device_position(1)

${sections(e, {
          d: [
            { pw: [...el(e, "ambush_d_wave_1_anchor_squads", 0, 2)] },
            { pw: el(e, "ambush_d_wave_1_anchor_squads", 1) },
            { pw: [...all(e, "ambush_d_wave_2_anchor_squads"), ...all(e, "ambush_d_wave_2_skirmisher_squads")] },
            { pw: [...all(e, "ambush_d_wave_3_hive_anchor_squads"), ...el(e, "ambush_d_wave_3_hive_assault_squads", 0)] },
            { pw: el(e, "ambush_d_wave_3_hive_assault_squads", 1) },
          ],
          e: [
            { pw: all(e, "ambush_d_wave_1_sniper_squads") },
            { pw: [...all(e, "ambush_d_wave_3_fallen_anchor_squads"), ...all(e, "ambush_d_wave_3_fallen_sniper_squads")] },
            { pw: el(e, "ambush_d_wave_3_hive_assault_squads", 2) },
            { pw: all(e, "ambush_e_sniper_squads") },
            { pw: all(e, "ambush_e_skirmisher_squads") },
            { pw: ["ambush_e_turret_squad"] },
          ],
          f: [{ pw: [...el(e, "ambush_f_wizard_squads", 0), ...el(e, "ambush_f_hunter_squads", 0)] }],
        })}`;
      },
    },
    {
      bundle: KETCH_1,
      id: 0x96e58c53,
      extraDecls: [`static_array<${POLYP}, 2> polyps`],
      header: `Taniks' Ketch, the first room (slice set 56; no name found for it). Two blights with the room's squads, and the hallway's squads as a player enters it. No recording shows the squads: which stand together is inferred from the rows' names.`,
      body(e) {
        e.trig("hallway_trigger:hallway_volume");
        return `def aboard():
    return anchor_squad.area_entered()

${sections(e, {
          room: [
            { x: ["for p in polyps:", "    p.raise()"] },
            { p: ["anchor_squad", ...all(e, "primary_squads")] },
            { w: all(e, "primary_squads") },
            { p: all(e, "secondary_squads") },
            { g: "hallway_trigger" },
            { p: all(e, "hallway_squads") },
            { w: ["anchor_squad", ...all(e, "primary_squads"), ...all(e, "secondary_squads"), ...all(e, "hallway_squads")] },
          ],
        })}`;
      },
    },
    {
      bundle: KETCH_2,
      id: 0xd502800f,
      extraDecls: [`static_array<${POLYP}, 3> polyps`],
      header: `Taniks' Ketch, the second room (slice set 56; no name found for it). Three blights with the room's squads; its way out opens once they are dead, and the squads of the hall behind hold the boss's door. No recording shows the squads: which stand together is inferred from the rows' names.`,
      body(e) {
        e.decl("device", "entrance_door_device");
        e.decl("device", "exit_door_device");
        return `def open_entrance():
    entrance_door_device.set_device_position(1)

def open_exit():
    exit_door_device.set_device_position(1)

${sections(e, {
          room: [
            { x: ["for p in polyps:", "    p.raise()"] },
            { p: [...all(e, "anchor_squads"), ...all(e, "primary_squads")] },
            { w: all(e, "primary_squads") },
            { p: [...all(e, "secondary_squads"), ...all(e, "shadow_squads")] },
            { w: [...all(e, "anchor_squads"), ...all(e, "primary_squads"), ...all(e, "secondary_squads"), ...all(e, "shadow_squads")] },
          ],
          hall: [{ pw: all(e, "hallway_squads") }],
        })}`;
      },
    },
    {
      bundle: KETCH_3,
      id: 0xd1250fdc,
      extraDecls: [`static_array<${POLYP}, 8> polyps`],
      header: `Taniks' Ketch, the boss's room (slice set 56; no name found for it). The Taken boss, and four waves: each brings two of the eight blights with their squads (guides of 2015: eight blights, two at a time) and its own. No recording shows the squads.`,
      body(e) {
        e.decl("device", "entrance_door_device");
        const wave = (n) => [...el(e, "primary_squads", 2 * n, 2 * n + 1), ...all(e, `wave_${n + 1}_squads`)];
        return `def open_entrance():
    entrance_door_device.set_device_position(1)

${sections(e, {
          boss: [
            { p: ["boss_squad"] },
            ...[0, 1, 2, 3].flatMap((n) => [{ x: [`polyps[${2 * n}].raise()`, `polyps[${2 * n + 1}].raise()`] }, { pw: wave(n) }]),
            { w: ["boss_squad"] },
          ],
        })}`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("deja.mjs")) console.log(JSON.stringify(buildBatch7(spec)));
