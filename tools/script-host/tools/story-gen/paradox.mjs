// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { buildBatch6, plainObjective } from "./batch6_common.mjs";

export const W = "mission_paradox";
// The start region is a slice whose name was not found, so the script writes its region hash. No name was found for the mission's two
// encounter bundles: each is a file named for its group id (ours).
const START = "0x4623E38F";
const BRIDGE = "bundle_f93d2241";
const PIT = "bundle_f9440ab9";
const VAULT = "bundle_795379bc";

// The objective class of the rows with an incoming and a completion line and no trigger. Paradox's five story objectives are rows of
// the phase bundle that carry no phase prefix (open_vault_objective._player_objective, not <phase>.open_vault_objective...).
const OBJECTIVE = plainObjective(W);
const obj = (name) => [OBJECTIVE.cls, name];
const THRONE = "bundle_ed748528";

// One platform of the way to the time gate. Its times are those of the recording of the secret path, which are also the Vault's.
const BLOCK = [`${W}_timed_block`, `# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\\${W}\\${W}_timed_block.esu
#
# One platform on the way to the time gate (rows blocks[n].o_block and fake_blocks[n].o_block): it takes shape, carries for a
# few seconds and fades. Our name for the class; the seconds are those of one recording of the secret path.

object o_block

def raise():
    sc_block.restart()

script sc_block():
    o_block.create()
    o_block.set_device_position(0)
    sleep(0.5)
    o_block.set_device_position(1)
    sleep(5)
    o_block.set_device_position(0)
    sleep(3)
    o_block.delete_object()
`];

export const spec = {
  world: W,
  phaseBundle: W,
  start: [START, "goto_baby_ruins_phase"],
  pad: 24,
  generic: true, // the doors are not a hand tuning of the squads: the other bundles keep their helpers
  binds: { 1: [["destination_trigger", "destination_volume"]], 2: [["gate_trigger", "gate_volume"]] },
  extraClasses: [[OBJECTIVE.cls, OBJECTIVE.text], BLOCK],
  rootDecls: ["static_array<object, 3> memory_objects", "sequence memory_a_sequence", "sequence memory_b_sequence", "sequence memory_c_sequence", "bool found_all = false", "bool scanned = false"].join("\n"),
  rootDefs: `# Praedyth's three Ghosts, in the Daily Heroic (activity 260) only. They have to be found in their order (Kotaku, Gameranx and
# mein-MMO, October 2015), so each lies out once the one before it is taken: ours.
@startup()
script sc_memories():
    if memory_objects[0].is_activity(260):
        for i in range(0, 3):
            memory_objects[i].create()
            memory_objects[i].enable_all_players()
            sleep_until(memory_objects[i].is_active())
            memory_objects[i].delete_object()
            sleep(1)
            if i == 0:
                memory_a_sequence.cue_start()
            if i == 1:
                memory_b_sequence.cue_start()
            if i == 2:
                memory_c_sequence.cue_start()
        found_all = true

def ghosts_found():
    return found_all

# Whoever scans the remains first ends the mission there
def remains_scanned():
    scanned = true

def secret_open():
    return memory_objects[0].is_activity(260) and not scanned`,
  encountersComment: `The encounters are the mission's own bundles; none has a name found, so each is a file named for its group id. Which phase and objective a squad belongs to is ours; that one run of the live capture serves it, and in which order, is capture (see the README). The vault's bundle (0x795379bc) is written for its gate trigger alone (its squads never change in that run); the baby ruins' bundle (0xa83a643e) is not written.`,
  rootComment: `Paradox (world ${W}; activity 259, and its secret variant, activity 260, which shares the world). The root starts nothing of its own: it declares the ten phase rows from its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the places of the chase, boss, scan and buffer phases are inferred; the flow inside a phase is read from row names and is ours or inferred wherever it says so. The two throne phases and the secret objectives belong to the secret variant and end at once in activity 259. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue and music sequences, its cinematics and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: baby_ruins is slice set 16, raid_bridge 128 and raid_pit 136; the start slice, 224, is a slice whose name was not found, so the script writes its region hash 0x4623E38F). One run of the live capture (Xbox 360, build 51539; label capture) shows the party start in slice 224 and move 224, 16, 128, 136. A phase's region here is the slice the phase is entered in: the first phase in 224, the walk to the bridge in 16, the bridge and the walk to the pit in 128, and the pit phases in 136. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "goto_baby_ruins_phase",
      region: START,
      short: "open the vault, explore (the start)",
      comment: `the start, so once the party is ready the activity goes live here. Two objectives in the order one run of the live capture shows them, active in the start slice: open_vault_objective and explore_vault_objective (neither has a trigger of its own). Their rows carry no phase prefix, so they belong to no phase by name: placing them in this first phase is ours. What completes the first is not observed. Inferred: the vault's gate trigger (in the vault's bundle) finishes the objective; reaching the baby ruins also does, so the phase is not stuck if that trigger is never reported. The vault's gate (warp_ruins_gate_device, a device row, sent only with D1_AH_SCRIPTS_DEVICE_ROWS=1, like every device row here) is opened as the phase starts: one run of the live capture shows it open a few seconds after a squad report at the vault (capture); where the gate trigger lies is not known, so it is not waited for (inferred). The phase ends as the party enters the baby ruins (its trigger baby_ruins_trigger, bound to its location baby_ruins); the second objective stays up until the bridge, as that run shows it (slice 128): the next phase ends it.`,
      objectives: [],
      instances: [obj("open_vault_objective"), obj("explore_vault_objective")],
      decls: [["location", "baby_ruins"], ["player_trigger", "baby_ruins_trigger"]],
      userImport: ["baby_ruins_trigger.import_only_bind(baby_ruins)"],
      encs: [VAULT],
      body: `${READY}
open_vault_objective.announce()
${VAULT}.open_gate()
${VAULT}.arm_gate()
sleep_until(${VAULT}.gate_reached() or baby_ruins_trigger.is_triggered())  # ours: inferred from the row names
open_vault_objective.finish()
explore_vault_objective.announce()
sleep_until(baby_ruins_trigger.is_triggered())`,
    },
    {
      name: "goto_bridge_phase",
      region: "baby_ruins",
      short: "go to the bridge",
      comment: `the walk to the bridge. The phase row holds no objective: it ends when its destination trigger (destination_trigger, with its volume destination_volume) has fired, which one run of the live capture shows around the entry to slice 128 (trigger firing is never on the wire; inferred from that and the name). The bridge door (in the bridge's bundle) is created already open during this walk, one run of the live capture, in slice 16 (capture; ordered as the phase starts, the moment inside the phase is inferred). The phase's nav point is not written.`,
      objectives: [],
      instances: [obj("explore_vault_objective")],
      handles: [BRIDGE],
      decls: [["trigger_volume", "destination_volume"], ["player_trigger", "destination_trigger"]],
      body: `${BRIDGE}.open_bridge_door()
sleep_until(destination_trigger.is_triggered())
explore_vault_objective.finish()`,
    },
    {
      name: "bridge_phase",
      region: "raid_bridge",
      short: "destroy the Taken on the bridge",
      comment: `the bridge. One objective, destroy_taken_objective (its row carries no phase prefix, so placing it here is ours; no trigger of its own), active in slice 128. The bridge's bundle (${BRIDGE}, served on the entry to slice 128) holds the waves: its squads in the six steps one run of the live capture shows them change are placed one step at a time, each once the one before is dead (ours: that the steps are sequential is not observed), and the objective is done once the last is dead. The vault is to be explored again from here to the pit (Destinypedia's list of the mission's objectives has it twice, before and after the Taken, and a player missed it here; that run does not show it a second time). The phase then ends when its gate trigger has fired (gate_trigger, with its volume gate_volume; inferred from the name). One run of the live capture shows the Taken area effect (to 0.9) go up around the start of this fight and down as the last secondary squad is done (capture); the script does both. That run also raises two walls for the fight: they go up once every player has been in the room and down with the last of the Taken. The bridge door is ordered open again (for a start at this phase). The phase's trigger raid_pit_trigger is bound to its location raid_pit and declared; the quarantine volume, nav point and the phase's other location (raid_bridge) are not written.`,
      objectives: [],
      instances: [obj("destroy_taken_objective"), obj("explore_vault_objective")],
      decls: [
        ["location", "raid_pit"], ["player_trigger", "raid_pit_trigger"],
        ["trigger_volume", "gate_volume"], ["player_trigger", "gate_trigger"],
      ],
      userImport: ["raid_pit_trigger.import_only_bind(raid_pit)"],
      encs: [BRIDGE],
      body: `${BRIDGE}.open_bridge_door()
${BRIDGE}.raise_effect()
destroy_taken_objective.announce()
${BRIDGE}.begin_waves()
sleep_until(${BRIDGE}.waves_cleared())
${BRIDGE}.drop_effect()
destroy_taken_objective.finish()
explore_vault_objective.announce()
sleep_until(gate_trigger.is_triggered())`,
    },
    {
      name: "goto_pit_phase",
      region: "raid_bridge",
      short: "go to the pit",
      comment: `the walk to the pit. The phase row holds no objective: it ends when its trigger raid_pit_trigger (bound to the phase's location raid_pit) has fired, which one run of the live capture shows on the entry to slice 136 (trigger firing is never on the wire; inferred from that and the name). The phase's nav point is not written.`,
      objectives: [],
      instances: [obj("explore_vault_objective")],
      decls: [["location", "raid_pit"], ["player_trigger", "raid_pit_trigger"]],
      userImport: ["raid_pit_trigger.import_only_bind(raid_pit)"],
      body: `sleep_until(raid_pit_trigger.is_triggered())
explore_vault_objective.finish()`,
    },
    {
      name: "pit_chase_phase",
      region: "raid_pit",
      short: "the pit waves, the chase (inferred)",
      comment: `the waves in the pit (the phase's place and role are inferred from its name and from the wave-4 chase trigger of the pit's bundle; it holds no objective). The pit's bundle (${PIT}, served on the entry to slice 136) is placed in the order one run of the live capture shows its squads change: the sniper and the boss squad with the first wave's forward and rear squads, the second wave's assault and sniper squads and rear squads, the third wave's forward and rear squads, each wave once the one before is dead (ours); the phase ends as the boss is there, and the waves go on in the next one (footage of the original, one run with a restart: the objective to kill him comes within seconds of his arrival, with his first enemies around him). The fourth wave (the hobgoblin and minotaur squads) is placed once the chase trigger (wave_4_chase_trigger, with its volume wave_4_chase_volume; inferred from the name) has fired. The pit's door (door_a_device) is shut as the phase starts; it opens in the scan phase.`,
      objectives: [],
      encs: [PIT],
      body: `${PIT}.close_door()
${PIT}.begin_waves()
sleep_until_timeout(${PIT}.boss_seen(), 30)  # open value: ours, a boss nobody reports does not hold the objective back`,
    },
    {
      name: "pit_boss_phase",
      region: "raid_pit",
      short: "kill the boss (inferred)",
      comment: `the boss. One objective, kill_boss_objective (its row carries no phase prefix, so placing it here is ours; no trigger of its own), active in slice 136. The phase's place is inferred from its name; it is up while the waves come (this phase calls begin_waves() too, a no-op while they run: a hard wipe here starts the pit's bundle again, and the waves with it), and done once the pit's boss squad is dead (inferred from the row names), also with some of the waves left: the last one waits for somebody to walk on. Then no more of them come (ours). His course is the pit bundle's (sc_boss).`,
      objectives: [],
      instances: [obj("kill_boss_objective")],
      encs: [PIT],
      body: `${PIT}.begin_waves()
kill_boss_objective.announce()
sleep_until(${PIT}.boss_dead())
${PIT}.end_waves()
kill_boss_objective.finish()`,
    },
    {
      name: "pit_scan_phase",
      region: "raid_pit",
      short: "scan the remains (inferred)",
      comment: `the remains. One objective, scan_remains_objective (its row carries no phase prefix, so placing it here is ours; no trigger of its own), active in slice 136. The phase's place is inferred from its name. The scan is the phase's ghost link (remains_ghost_link). It is on from start_scan() and done when the bar is full (seen in a lab game, 28 December 2026). After 300 s (an open value of ours) the objective is finished anyway, so the mission cannot stick. Two runs of the live capture open the pit's door (door_a_device) as this objective goes active (capture). The phase's destination point is not written.`,
      objectives: [],
      instances: [obj("scan_remains_objective"), ["interactable_incident_listener", "il_remains"]],
      userImport: ['il_remains.bind_scan("0x36F21793", "pit_scan_phase.remains_ghost_link")'],
      handles: [PIT],
      body: `scan_remains_objective.announce()
${PIT}.open_door()
il_remains.start_scan()
if ${W}.secret_open():
    sleep_until_timeout(il_remains.is_scanned() or ${W}.ghosts_found(), 1800)  # time to look for the third Ghost: ours
else:
    sleep_until_timeout(il_remains.is_scanned(), 300)  # open value: ours
il_remains.stop_scan()
if ${W}.ghosts_found() and not il_remains.is_scanned():
    scan_remains_objective._player_objective.clear()
else:
    ${W}.remains_scanned()
    scan_remains_objective.finish()`,
    },
    {
      name: "throne_secret_phase",
      region: "raid_pit",
      short: "the time gate and the throne (Daily Heroic, all three Ghosts)",
      comment: `the secret path, played in activity 260 once Praedyth's three Ghosts are found; otherwise the phase ends at once. The platforms to the time gate come and go, the gate leads to the throne, and the Taken there and their Blighted Descendant have to fall. The order gate, platforms, fight, chest is a recording's and the guides' (Kotaku, Gameranx, Destinypedia); that the way starts with the phase and the fight at future_trigger is inferred from the row names. After a wipe the party starts again where that recording did.`,
      objectives: [],
      instances: [obj("secret_objective")],
      encs: [THRONE],
      body: `if ${W}.secret_open():
    c_lifetime_script_utilities.get_lifetime_sensor().set_respawn_point(144, "0xE93460E5")
    ${THRONE}.open_way()
    secret_objective.announce()
    sleep_until(${THRONE}.throne_entered())
    ${THRONE}.begin_fight()
    sleep_until(${THRONE}.throne_cleared())
    secret_objective.finish()`,
    },
    {
      name: "throne_chest_phase",
      region: "raid_pit",
      short: "the chest (Daily Heroic, all three Ghosts)",
      comment: `the chest of the secret path: the door (throne_chest_phase.door_device) opens and the chest stands behind it. The mission ends once it is opened, or after 180 s (ours).`,
      objectives: [],
      instances: [obj("secret_chest_objective")],
      decls: [["device", "door_device"]],
      handles: [THRONE],
      body: `if ${W}.secret_open():
    ${THRONE}.place_chest()
    door_device.set_device_position(1)
    secret_chest_objective.announce()
    sleep_until_timeout(${THRONE}.chest_opened(), 180)  # open value: ours
    secret_chest_objective.finish()`,
    },
    {
      name: "buffer_phase",
      region: "raid_pit",
      short: "the end (inferred last)",
      outro: true,
      comment: `the end of the mission. Inferred: the phase row has no objective and no other row, and nothing observable says what it does; it is placed last of the 259 path (the throne phases belong to the secret variant). The phase waits a short time and completes the activity. The lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified).`,
      objectives: [],
      body: `sleep(3)  # open value: ours
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: VAULT,
      id: 0x795379bc,
      header: `The vault: the bundle 0x795379bc (slice set 224; no name found for it). Written: its gate trigger (gate_trigger, with its volume gate_volume) and its gate (warp_ruins_gate_device). That reaching it is what opens the vault is read from the row names; one run of the live capture does not show it change. Not written: the squads, the gate performance, the kill volumes, the AI objective and the firing areas.`,
      body(e) {
        e.trig("gate_trigger:gate_volume");
        e.decl("device", "warp_ruins_gate_device");
        return `def open_gate():
    warp_ruins_gate_device.set_device_position(1)

def arm_gate():
    gate_trigger.reset()

def gate_reached():
    return gate_trigger.is_triggered()`;
      },
    },
    {
      bundle: BRIDGE,
      id: 0xf93d2241,
      header: `The bridge: the bundle 0xf93d2241 (slice set 128; no name found for it). Written: the squads one run of the live capture shows change, in six steps in that order: the first wave's skirmishers 0 to 2; the hunter, skirmisher 3 and the wave's boss squad; the second wave's snipers and anchors; the third wave's first primaries, anchors and snipers; its second primaries, anchor, secondary and snipers; and the last secondary; the bridge door and the Taken area effect (devices); the two walls. Not written: the blight spawners and their spawn points, the blocker and blight objects, the monitor, the volumes, the AI objective: one run of the live capture does not show them change and what places them is not in the rows.`,
      body(e) {
        e.bools.push("waves_done = false");
        const A = (arr, ...i) => {
          e.sq(arr);
          return i.map((n) => `${arr}[${n}]`);
        };
        const S = (name) => {
          e.sq(name);
          return [name];
        };
        const steps = [
          A("wave_1_skirmisher_squads", 0, 1, 2),
          [...A("wave_1_hunter_squads", 0), ...A("wave_1_skirmisher_squads", 3), ...S("wave_1_boss_squad")],
          [...A("wave_2_sniper_squads", 0, 1, 2), ...A("wave_2_anchor_squads", 0, 1, 2)],
          [...A("wave_3_primary_squads", 0, 1, 2), ...A("wave_3_anchor_squads", 0, 1, 2), ...A("wave_3_sniper_squads", 0, 1)],
          [...A("wave_3_primary_squads", 3, 4, 5), ...A("wave_3_anchor_squads", 3), ...A("wave_3_secondary_squads", 0), ...A("wave_3_sniper_squads", 2, 3)],
          A("wave_3_secondary_squads", 1),
        ];
        const lines = steps
          .map((s) => `${s.map((q) => `    ${q}.place()`).join("\n")}\n    sleep_until(squads_dead([${s.join(", ")}], []))`)
          .join("\n");
        e.decl("device", "bridge_door_device");
        e.decl("device", "taken_area_fx_device");
        e.decl("object", "wall_object");
        e.decl("object", "alt_wall_object");
        return `def open_bridge_door():
    bridge_door_device.set_device_position(1)

def raise_effect():
    taken_area_fx_device.set_device_position(0.9)

def drop_effect():
    taken_area_fx_device.set_device_position(0)
    sc_walls.kill()
    wall_object.set_device_position(0)
    alt_wall_object.set_device_position(0)

def begin_waves():
    sc_waves.wake()
    sc_walls.wake()

# The two walls around the fight, up for its length (capture). They wait until every player has been in the room, so nobody is shut out (ours).
script sc_walls():
    wall_object.create()
    wall_object.set_device_position(0)
    alt_wall_object.create()
    alt_wall_object.set_device_position(0)
    sleep_until(wave_1_skirmisher_squads[0].area_passed())
    wall_object.set_device_position(1)
    alt_wall_object.set_device_position(1)

# The squads in the six steps one run of the live capture shows them change; the placement and the wait between steps are ours, the order is capture.
script sc_waves():
${lines}
    waves_done = true

def waves_cleared():
    return waves_done`;
      },
    },
    {
      bundle: PIT,
      id: 0xf9440ab9,
      header: `The pit: the bundle 0xf9440ab9 (slice set 136; no name found for it). Written: the squads one run of the live capture shows change, in that order: the sniper and boss squads with the first wave's forward and rear squads; the second wave's assault and sniper squads, then its rear squads; the third wave's forward squads, then its rear squads; the fourth wave's hobgoblin and minotaur squads; the chase trigger it crosses (wave_4_chase_trigger), declared; and the pit's door (door_a_device). Not written: the boss squads and spawn squads of waves 2 to 4 (wave_N_boss_squad_spawn), the detain applicator, the Taken fx object, the weakness hop-on, the blight spawners, the boss performance, look trigger and chase points, the AI objective and its advance row: one run of the live capture does not show them change and what places them is not in the rows.`,
      body(e) {
        e.bools.push("waves_begun = false", "waves_done = false");
        e.decl("squad_member", "boss_squad__boss");
        e.decl("action_point", "boss_teleport_points");
        e.decl("hop_on", "wave_4_shield_hop_on");
        e.decl("object_filter", "wave_4_shield_filter");
        e.decl("object", "shield_generator_objects");
        e.trig("wave_4_chase_trigger:wave_4_chase_volume");
        const A = (arr, ...i) => {
          e.sq(arr);
          return i.map((n) => `${arr}[${n}]`);
        };
        const S = (...names) => {
          names.forEach((n) => e.sq(n));
          return names;
        };
        const step = (s, wait = s) =>
          `${s.map((q) => `    ${q}.place()`).join("\n")}\n    sleep_until(squads_dead([${wait.join(", ")}], []))`;
        const first = [...S("sniper_squad", "boss_squad"), ...A("wave_1_forward_squads", 0, 1), ...A("wave_1_rear_squads", 0, 1)];
        const steps = [
          step(first, first.filter((q) => !["boss_squad", "sniper_squad"].includes(q))), // one of the snipers stands far up in the shaft
          step(S("wave_2_forward_assault_squad", "wave_2_forward_sniper_squad")),
          step(A("wave_2_rear_squads", 0, 1)),
          step(A("wave_3_forward_squads", 0, 1)),
          step(A("wave_3_rear_squads", 0, 1)),
        ];
        const fourth = [...A("wave_4_hobgoblin_squads", 0, 1), ...A("wave_4_minotaur_squads", 0, 1)];
        e.decl("device", "door_a_device");
        return `def close_door():
    door_a_device.set_device_position(0)

def open_door():
    door_a_device.set_device_position(1)

def begin_waves():
    if not waves_begun:
        waves_begun = true
        sc_waves.wake()
        sc_boss.wake()

# The squads in the order one run of the live capture shows them change; the placement and the wait between waves are ours, the order is capture.
script sc_waves():
${steps.join("\n")}
    sleep_until(wave_4_chase_trigger.is_triggered())
${step(fourth)}
    waves_done = true

def waves_cleared():
    return waves_done

def end_waves():
    sc_waves.kill()
    sc_boss.kill()
    for i in range(0, 4):
        shield_generator_objects[i].delete_object()

command_script cs_boss_to(place):
    point_targeted_ability("teleport", "command_script", boss_teleport_points, place)

def boss_down_to(share):
    return boss_squad.was_reported_alive() and boss_squad__boss.get_health_fraction() <= share

# Hurt, he goes deeper into the labyrinth, three times; in the fourth place nothing harms him until his lights are out (PlayStation Universe,
# 18 September 2015; Destinypedia). The rows have that course: a place to spawn for each of the waves 2 to 4, a shield and four generators for
# wave 4 alone. How much he loses before he goes is ours.
script sc_boss():
    for i in range(0, 3):
        sleep_until(boss_down_to(0.75 - 0.25 * i))
        boss_squad__boss.execute(cs_boss_to(i))
        sleep(4)  # open value: ours
    wave_4_shield_filter.clear()
    wave_4_shield_filter.add(boss_squad)
    wave_4_shield_hop_on.set_filter(wave_4_shield_filter)
    for i in range(0, 4):
        shield_generator_objects[i].create()
    # a light that is never there does not leave him behind his shield (ours)
    sleep_until_timeout(generators_up() == 4, 20)
    sleep_until(generators_up() == 0)
    wave_4_shield_hop_on.clear_filter()

def generators_up():
    up = 0
    for i in range(0, 4):
        if shield_generator_objects[i].is_alive():
            up = up + 1
    return up

def boss_seen():
    return boss_squad.was_reported_alive()

def boss_dead():
    return squads_dead([boss_squad], [])`;
      },
    },
    {
      bundle: THRONE,
      id: 0xed748528,
      header: `The secret path: the bundle 0xed748528 (slice set 144; no name found for it). Written: the platforms, the time gate, the three waves of Taken with their boss, the chest. The platforms' rhythm is a recording's: two rounds of four, one after the other every 4 s, the first in 16 s, the second in 18 s, with the three false ones. That recording says nothing of who came in which wave: that is read from the row names.`,
      body(e) {
        e.bools.push("way_open = false", "cleared = false");
        e.trig("future_trigger:future_volume");
        const A = (arr, n) => {
          e.sq(arr);
          return Array.from({ length: n }, (_, i) => `${arr}[${i}]`);
        };
        const S = (name) => {
          e.sq(name);
          return [name];
        };
        const wave = (s) => `${s.map((q) => `    ${q}.place()`).join("\n")}\n    sleep_until(squads_dead([${s.join(", ")}], []))`;
        const waves = [
          A("wave_1_goblin_squads", 1),
          [...A("wave_2_goblin_squads", 5), ...A("wave_2_minotaur_squads", 3), ...A("wave_2_hobgoblin_squads", 3)],
          [...S("wave_3_boss_squad"), ...A("wave_3_left_squads", 6), ...A("wave_3_right_squads", 6), ...A("wave_3_assault_squads", 2)],
        ];
        e.decl(BLOCK[0], "blocks");
        e.decl(BLOCK[0], "fake_blocks");
        e.decl("device", "timegate_device");
        e.decl("device", "taken_fx_device");
        for (const o of ["timegate_object", "taken_fx_object", "chest_object"]) e.decl("object", o);
        return `def open_way():
    way_open = true
    timegate_object.create()
    timegate_device.set_device_position(0.1)
    future_trigger.reset()
    sc_first_round.wake()
    sc_second_round.wake()
    sc_false_block.wake()

script sc_first_round():
    while way_open:
        for i in range(0, 4):
            blocks[i].raise()
            if i == 3:
                fake_blocks[1].raise()
            sleep(4)

script sc_second_round():
    sleep(2)
    while way_open:
        for i in range(4, 8):
            blocks[i].raise()
            if i == 5:
                fake_blocks[2].raise()
            sleep(4)
        sleep(2)

script sc_false_block():
    sleep(2)
    while way_open:
        fake_blocks[0].raise()
        sleep(16)

def throne_entered():
    return future_trigger.is_triggered()

def begin_fight():
    sc_fight.wake()

script sc_fight():
    taken_fx_object.create()
    taken_fx_device.set_device_position(0.9)
${waves.map(wave).join("\n")}
    taken_fx_device.set_device_position(0)
    cleared = true

def throne_cleared():
    return cleared

def place_chest():
    chest_object.create()
    chest_object.enable_all_players()

def chest_opened():
    return chest_object.is_active()`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("paradox.mjs")) console.log(JSON.stringify(buildBatch6(spec)));
