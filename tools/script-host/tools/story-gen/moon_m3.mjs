// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY, build } from "../strike-gen/build.mjs";
import { INTERACT_CLASS, listenerBind } from "./common.mjs";

export const W = "act_moon_m3_lowercitadel";
const WIS = "enc_wisdom_amb1";
const LOW = "enc_lowercitadel_amb1";
const STR = "enc_strength_m3";

// The console's placement has no import identifier in the export: it is bound to the one of its objective's listener (read from the export).
const BIND = listenerBind(W, W, "phase_strength_b", "pf_obj_strength_interact_place", "pf_obj_strength_interact");

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["accelerator", "phase_wisdom"],
  pad: 26,
  // The body below moves a device (set_device_position) itself; build.mjs would read that as a hand-tuned world and drop the
  // generic route doors and squad objectives, which this world still uses.
  generic: true,
  extraClasses: [[`${W}_interact`, INTERACT_CLASS(W, "Used by the Strength interaction (the placement of the console). Ours: arming forgets a use that came before it (clear()), so a use before the arm cannot release the wait.", { listener: true }).replace("def arm():\n    _object.create()", "def arm():\n    _use.clear()\n    _object.create()")]],
  encountersComment: `The encounters are the mission's own bundles, each in the file named for its bundle (the FNV-1 of the file name is the bundle's group id; the names were recovered by hashing candidates against the export's group ids, see the README). Which phase and objective a squad belongs to is ours; that one run of the live capture serves it, and in which order, is capture (see the README).`,
  rootComment: `The World's Grave (world ${W}; activity 176 and the activities that name the same world). The root starts nothing of its own: it declares the five phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the place of the last phase (phase_strength_complete) is inferred; the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue and music sequences, its cinematics and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: accelerator is slice set 8, lowercitadel 40, strength 88, wisdom 104). One run of the live capture (Xbox 360, build 51539; label capture) shows the party start in slice 8 (the activity table's private_start of 24 is never seen) and move 8, 104, 40, 88. A phase's region here is the slice its first objective is served in in that run. The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "phase_wisdom",
      region: "accelerator",
      short: "goto the Lower Citadel (the start)",
      comment: `the walk out of the start slice; the first phase, so once the party is ready the activity goes live here. One objective, goto, whose trigger has no volume row and is bound to the phase's location row (lowercitadel): one run of the live capture shows it served in slices 8 and 104 and again in 40. The Hall of Wisdom's squads (${WIS}) are placed as the phase starts, the way the 56578 reference's older Wisdom script has them (that script is of build 41375: this bundle's squads are named alike in 56578, the tasks are checked against the export): the landing, hub and bridge troopers, wizards and the Nightmask on their tasks, and the bridge's thrall cutter and wizards at the bridge volume. The reference waits two seconds after the activity goes live before the goto objective.`,
      objectives: ["pf_objective_goto"],
      areas: { pf_objective_goto: "lowercitadel" },
      decls: [["location", "lowercitadel"]],
      encs: [WIS],
      body: `${READY}
${WIS}.begin_hall()
sleep(2)
pf_objective_goto.announce()
sleep_until(pf_objective_goto.reached())
pf_objective_goto.finish()`,
    },
    {
      name: "phase_lowercitadel",
      hardWipe: true,
      region: "lowercitadel",
      short: "the ultra trigger, the loot",
      comment: `the Lower Citadel. Two objectives in the order one run of the live capture shows them, both active in slice 40: the ultra trigger (a volume with its own trigger) and the loot. The loot's own rows (its loot row, its squad binding) are not written and what completes the objective is not observed: ours, it is done once the arena's ultra and its minions are dead (the reference's loot objective is bound to the arena squad and clears on the pickup). The encounter (${LOW}) is woken as the phase starts: the reference loads it with the bubble, and its drops, waves and halls each go in at their own trigger volume, on the tasks the reference names; the arena goes in as the loot objective starts (the reference waits for the loot flag).`,
      objectives: ["pf_obj_ultra_trigger", "pf_objective_loot"],
      encs: [LOW],
      body: `${LOW}.begin_bubble()
pf_obj_ultra_trigger.announce()
sleep_until(pf_obj_ultra_trigger.reached())
pf_obj_ultra_trigger.finish()
pf_objective_loot.announce()
${LOW}.begin_citadel()
sleep_until(${LOW}.arena_cleared())
pf_objective_loot.finish()`,
    },
    {
      name: "phase_strength",
      hardWipe: true,
      region: "lowercitadel",
      short: "goto Strength, kill",
      comment: `the way to Strength and the first fight. Two objectives in the order one run of the live capture shows them: goto (the trigger has no volume row and is bound to the phase's location row, strength; active in slice 40 and again in 88) and kill (active in 88). The two music triggers (pt_music_str_start, pt_music_str_alt) are declared; the music is not written. The Strength bundle (${STR}) follows the 56578 reference as the kill starts (the reference starts it on the bubble volume, which the party has crossed by then): the two guard squads go in on their task, the thrall and the entry guards at their own volumes, the stairs squads a few seconds after the stairs volume. The reference's kill objective counts eight deaths of the guards; here it is done once the two guard squads are dead OR a player has entered the objective volume (pt_obj with tv_obj), whichever comes first (stand-in, ours: a tester found the scan held back by enemies that stayed standing; the reference resets pt_obj as the guards are placed and does not read it). The reference's cave squads are not placed (the reference does not place them).`,
      objectives: ["pf_objective_goto", "pf_objective_kill"],
      areas: { pf_objective_goto: "strength" },
      decls: [["location", "strength"]],
      trigs: ["pt_music_str_start", "pt_music_str_alt"],
      encs: [STR],
      body: `pf_objective_goto.announce()
sleep_until(pf_objective_goto.reached())
pf_objective_goto.finish()
pf_objective_kill.announce()
${STR}.begin_kill()
sleep_until(${STR}.kill_gate_open())
pf_objective_kill.finish()`,
    },
    {
      name: "phase_strength_b",
      hardWipe: true,
      region: "strength",
      short: "interact, defend",
      comment: `the second half of Strength. Two objectives in the order one run of the live capture shows them, both in slice 88: the interaction and the defence. The placement object of the interaction (pf_obj_strength_interact_place, an object with its filter; one run of the live capture shows its row change while the kill objective runs) is placed as the interaction starts (ours) and the objective is done once a player has used it. The console, cage and spec-ops objects of ${STR} (o_m3_console_scan, o_m3_console_cage, o_m3_spec_ops) and its rear squad (sq_m3_rear) are placed with it (the doors are not: they are route doors, opened with the gates when the way to Strength starts), the rear squad being placed only (the defence does not wait on it). The placement's object has no import identifier in the export: it is bound to the identifier of the interaction's listener (pf_obj_strength_interact._object; ours: the pairing is read from the row names), so the flag and the interaction carry it, and the script clears the flag once it has seen the use (the Ghost's scan then ends). The defence follows the 56578 reference: it is a timed scan and ends when the console's device position reaches 1, not when a squad falls. The placement object goes to device position 0.3 when the interaction is done and to 1 a second after the activity completes (the reference's values). The scan is the reference's timeline (77 s after the console is used: the cage, the spec ops marker, then the reference's waves at 11, 20, 42, 45, 58 and 77 s, the console reaching 1 at the end); the wave announcement (seq_wave_announce1) is started a second after the spec ops marker is up, and the climax trigger group is on during the defence.`,
      objectives: ["pf_obj_strength_interact", "pf_obj_strength_defend"],
      decls: [["trigger_group", "tg_moon_m3_climax_so"]],
      instances: [[`${W}_interact`, "pf_obj_strength_interact_place"]],
      seqs: ["seq_wave_announce1"],
      userImport: [BIND.line],
      encs: [STR],
      body: `pf_obj_strength_interact.announce()
pf_obj_strength_interact_place.arm()
${STR}.begin_interact()
sleep_until(pf_obj_strength_interact_place.used())
pf_obj_strength_interact_place.disarm()
pf_obj_strength_interact.finish()
pf_obj_strength_interact_place._object.set_device_position(0.3)
${STR}.begin_defend()
pf_obj_strength_defend.announce()
tg_moon_m3_climax_so.activate()
sleep_until(${STR}.spec_ops_up())
sleep(1)
seq_wave_announce1.start()
sleep_until(${STR}.scan_done())
pf_obj_strength_defend.finish()
tg_moon_m3_climax_so.deactivate()
set_activity_complete()
sleep(1)
pf_obj_strength_interact_place._object.set_device_position(1)`,
    },
    {
      name: "phase_strength_complete",
      region: "strength",
      short: "the end (inferred last)",
      outro: true,
      comment: `the end of the mission. Inferred: the phase row has no objective and no other row; it is placed last. The activity is completed by the defence phase, the moment the scan is done (the 56578 reference), so this phase does nothing. The lifetime ends the game after the results (30 follows the #506 scripts' usage and the 56578 reference).`,
      objectives: [],
      body: `pass`,
    },
  ],
  encounters: [
    {
      bundle: WIS,
      header: `The Hall of Wisdom: the bundle ${WIS} (slice set 104), as the 56578 reference's Wisdom script has it (that script is of the older build 41375; 56578 has none, so it is the only one: its squads are named alike in this export and the tasks it names are tasks of the export). Placed as the bubble loads: the landing's troopers and wizard, the hub's troopers and wizard, the bridge's troopers and the Nightmask (the Nightmask without a task). The bridge's thrall: when a player reaches pt_spawn_thrall (and not pt_dont_spawn_thrall first), a second later the cutter brings in the two thrall squads (their task is the bridge thrall task), the bridge wizards go in eight seconds after that, and each thrall squad is brought back (respawn) twice as it thins out to one, the cutter leaving after its drop. Not written: the landing and hub thrall and the reactor squads (the reference does not place them). The cutter's flight uses the 56578 reference's command-script pattern (snap to the entry path, the dropship's enter and exit abilities, a drop, timed waits); the reference's older script waits on the flight's state instead.`,
      extraDecls: ["c_command_script __cs"],
      body(e) {
        e.sq("sq_landing_trooper", "sq_landing_wizard", "sq_hub_trooper", "sq_hub_wizard", "sq_bridge_trooper", "sq_bridge_nightmask", "sq_bridge_thrall", "sq_bridge_thrall_b", "sq_bridge_wizard", "sq_cutter");
        e.member("sq_cutter__pilot");
        e.decl("control_point_set", "cps_cutter_1_entry");
        e.decl("control_point_set", "cps_cutter_1_exit");
        e.trig("pt_spawn_thrall", "pt_dont_spawn_thrall");
        return `def place_on_task(sq, task):
    arm_squad(sq)
    sq.set_task(task)
    sq.place()

def begin_hall():
    place_on_task(sq_landing_trooper, "0x97E383DA")
    place_on_task(sq_landing_wizard, "0x97E383DA")
    place_on_task(sq_hub_trooper, "0x268AB802")
    place_on_task(sq_hub_wizard, "0xCEA4A494")
    place_on_task(sq_bridge_trooper, "0x7B4421FA")
    arm_squad(sq_bridge_nightmask)
    sq_bridge_nightmask.place()
    sc_bridge_thrall.wake()

script sc_bridge_thrall():
    sleep_until(pt_spawn_thrall.is_triggered() or pt_dont_spawn_thrall.is_triggered())
    if not pt_spawn_thrall.is_triggered():
        return
    sleep(1)
    sc_bridge_wizard.wake()
    for sq in [sq_bridge_thrall, sq_bridge_thrall_b]:
        arm_squad(sq)
        sq.set_task("0x6F994D3E")
    __cs.clear()
    __cs.snap_to(cps_cutter_1_entry, 0)
    __cs.ability("dropship", "enter_1")
    sq_cutter__pilot.place()
    sq_cutter__pilot.execute(__cs)
    sleep(10)
    sq_cutter__pilot.drop_squad(sq_bridge_thrall)
    sq_cutter__pilot.drop_squad(sq_bridge_thrall_b)
    sc_thrall_a_reinforce.wake()
    sc_thrall_b_reinforce.wake()
    sleep(3)
    __cs.clear()
    __cs.move_to(cps_cutter_1_exit, 0, false)
    __cs.ability("dropship", "exit_1")
    sq_cutter__pilot.execute(__cs)

script sc_bridge_wizard():
    sleep(8)
    place_on_task(sq_bridge_wizard, "0x7B4421FA")

script sc_thrall_a_reinforce():
    reinforce(sq_bridge_thrall)

script sc_thrall_b_reinforce():
    reinforce(sq_bridge_thrall_b)

def reinforce(sq):
    for i in range(2):
        sleep_until(sq.alive_count() <= 1)
        sq.respawn()`;
      },
    },
    {
      bundle: LOW,
      header: `The Lower Citadel: the bundle ${LOW} (slice set 40), as the 56578 reference's script of it has it (build 41375; 56578 has none; the tasks it names are tasks of the export). begin_bubble() is the bubble loading: the dynamic props are created, the wormway Knights are placed (no task), the strength side's first wave goes in and the second a second after it is wiped. Then each group at its own volume, a second after it (pt_dropship_wisdom: the wisdom cutter and its Knights; pt_dropship_strength: the strength cutter and its Knights once the wisdom Knights are dead; pt_strength_bouncers, pt_strike_front, pt_wisdom_wave, pt_wisdom_hall, pt_strength_hall: the transports, waves and halls). The drops use the 56578 reference's command-script pattern for a cutter (entry path, a drop, exit path, timed waits; the reference's older script waits on the flight). The strength drop's task is the deck task, taken to be the strength side's (the reference writes the name deck, which this export does not name; the strength waves and hall are on it). begin_citadel() is the arena: the ultra and its minions on their tasks, the second minions once the first are dead, as the loot objective starts (the reference waits for the loot flag); the objective's clear is the arena's death (ours: the pickup is not seen).`,
      extraDecls: ["c_command_script __cs"],
      body(e) {
        e.bools.push("arena_done = false");
        e.obj("dynamics");
        e.sq("sq_wormway", "sq_strength_wave1", "sq_strength_wave2", "sq_strength_trans", "sq_hall_strength", "sq_wisdom_wave1", "sq_wisdom_wave2", "sq_wisdom_trans", "sq_hall_wisdom",
          "sq_drop_wisdom_cutter", "sq_drop_wisdom", "sq_drop_strength_cutter", "sq_drop_strength", "sq_arena", "sq_arena_minions", "sq_arena_minions_2");
        e.member("sq_drop_wisdom_cutter__pilot");
        e.member("sq_drop_strength_cutter__pilot");
        for (const n of ["cps_drop_wisdom_entry_path", "cps_drop_wisdom_exit_path", "cps_drop_strength_entry_path", "cps_drop_strength_exit_path"]) e.decl("control_point_set", n);
        e.trig("pt_dropship_wisdom", "pt_dropship_strength", "pt_strength_bouncers", "pt_strike_front", "pt_wisdom_wave", "pt_wisdom_hall", "pt_strength_hall");
        return `def place_on_task(sq, task):
    arm_squad(sq)
    sq.set_task(task)
    sq.place()

def cutter_drop_wisdom(task):
    arm_squad(sq_drop_wisdom)
    sq_drop_wisdom.set_task(task)
    __cs.clear()
    __cs.snap_to(cps_drop_wisdom_entry_path, 0)
    __cs.ability("dropship", "enter_1")
    sq_drop_wisdom_cutter__pilot.place()
    sq_drop_wisdom_cutter__pilot.execute(__cs)
    sleep(10)
    sq_drop_wisdom_cutter__pilot.drop_squad(sq_drop_wisdom)
    sleep(3)
    __cs.clear()
    __cs.move_to(cps_drop_wisdom_exit_path, 0, false)
    __cs.ability("dropship", "exit_1")
    sq_drop_wisdom_cutter__pilot.execute(__cs)
    sleep_until_timeout(sq_drop_wisdom_cutter.alive_count() == 0, 30)  # open value: ours; the reference waits on the flight

def cutter_drop_strength(task):
    arm_squad(sq_drop_strength)
    sq_drop_strength.set_task(task)
    __cs.clear()
    __cs.snap_to(cps_drop_strength_entry_path, 0)
    __cs.ability("dropship", "enter_1")
    sq_drop_strength_cutter__pilot.place()
    sq_drop_strength_cutter__pilot.execute(__cs)
    sleep(10)
    sq_drop_strength_cutter__pilot.drop_squad(sq_drop_strength)
    sleep(3)
    __cs.clear()
    __cs.move_to(cps_drop_strength_exit_path, 0, false)
    __cs.ability("dropship", "exit_1")
    sq_drop_strength_cutter__pilot.execute(__cs)
    sleep_until_timeout(sq_drop_strength_cutter.alive_count() == 0, 30)  # open value: ours; the reference waits on the flight

def begin_bubble():
    for prop in dynamics:
        prop.create()
    arm_squad(sq_wormway)
    sq_wormway.place()
    sc_main_thread.wake()
    sc_dropship_wisdom.wake()
    sc_dropship_strength.wake()
    sc_strength_bouncers.wake()
    sc_strike_front.wake()
    sc_wisdom_wave.wake()
    sc_wisdom_hall.wake()
    sc_strength_hall.wake()

script sc_main_thread():
    place_on_task(sq_strength_wave1, "0xE60B0F71")
    sleep_until(sq_strength_wave1.alive_count() == 0)
    place_on_task(sq_strength_wave2, "0xE60B0F71")

script sc_dropship_wisdom():
    sleep_until(pt_dropship_wisdom.is_triggered())
    sleep(1)
    cutter_drop_wisdom("0x288BE48A")

script sc_dropship_strength():
    sleep_until(pt_dropship_strength.is_triggered())
    sleep_until(sq_drop_wisdom.alive_count() == 0)
    sleep(1)
    cutter_drop_strength("0xE60B0F71")

script sc_strength_bouncers():
    sleep_until(pt_strength_bouncers.is_triggered())
    sleep(1)
    place_on_task(sq_strength_trans, "0xF25CEA8D")

script sc_strike_front():
    sleep_until(pt_strike_front.is_triggered())
    sleep(1)
    place_on_task(sq_wisdom_trans, "0x3C18FBCE")

script sc_wisdom_wave():
    sleep_until(pt_wisdom_wave.is_triggered())
    sleep(1)
    place_on_task(sq_wisdom_wave1, "0xDE76F79F")
    sleep_until(sq_wisdom_wave1.alive_count() == 0)
    sleep(1)
    place_on_task(sq_wisdom_wave2, "0xDE76F79F")

script sc_wisdom_hall():
    sleep_until(pt_wisdom_hall.is_triggered())
    sleep(1)
    place_on_task(sq_hall_wisdom, "0xDE76F79F")

script sc_strength_hall():
    sleep_until(pt_strength_hall.is_triggered())
    sleep(1)
    place_on_task(sq_hall_strength, "0xE60B0F71")

def begin_citadel():
    sc_arena.wake()

script sc_arena():
    place_on_task(sq_arena, "0x91D0E73E")
    place_on_task(sq_arena_minions, "0xF071D9A4")
    sleep_until(${e.D("sq_arena_minions")})
    place_on_task(sq_arena_minions_2, "0xF071D9A4")
    sleep_until(${e.D("sq_arena", "sq_arena_minions", "sq_arena_minions_2")})
    arena_done = true

def arena_cleared():
    return arena_done`;
      },
    },
    {
      bundle: STR,
      // o_m3_doors is a route door by its row (the rows name no trigger for it): the body below creates it and sets it to 1 as the reference does.
      doors: ["o_m3_doors"],
      header: `Strength: the bundle ${STR} (slice set 88), as the 56578 reference has it; every task named is a task of obj_strength_m3 in the export. begin_kill() is the bubble: a second on, the volume reset, a second on, the console created, the two guard squads placed on their task, the objective volume reset, the doors created and set to 1; the thrall and the entry guards go in at their own volumes (a second after pt_intro_thrall), the stairs squads three and six seconds after pt_guard_entry. The reference waits for the bubble volume first; the party has crossed it when the kill starts, so the sequence starts at once (ours). The kill is the two guards' deaths or pt_obj (see the phase; the reference counts eight deaths). begin_interact() is the guards being dead: the volume reset, the console created and, a second on, the doors. begin_defend() is the console used: the cage, the console at 0.3, the spec ops marker at 1, the doors, then the reference's waves at 11 s (the rear and the thrall), 20 (pushes a), 42 and 45 (exploders) and 58 (pushes b) after the console is used, the console reaching 1 at 77 s and the cage going a second later. The reference's squads are the ones named here; its cave squads are not placed.`,
      body(e) {
        e.bools.push("kill_done = false");
        e.sq("sq_m3_guard_front", "sq_m3_guard_rear", "sq_m3_thrall_intro", "sq_m3_guard_entry", "sq_m3_thrall_stairs", "sq_m3_trooper_stairs", "sq_m3_rear", "sq_m3_thrall_a",
          "sq_m3_push_a_a", "sq_m3_push_a_b", "sq_m3_push_a_c", "sq_m3_exploder1", "sq_m3_exploder2", "sq_m3_push_b_a", "sq_m3_push_b_b");
        e.trig("pt_bubble", "pt_intro_thrall", "pt_guard_entry", "pt_obj");
        e.decl("objective", "obj_strength_m3"); // the bundle has two objectives (the other is the ambient's): the build cannot pick one, so the body sets this one
        e.obj("o_m3_doors", "o_m3_console_scan", "o_m3_console_cage", "o_m3_spec_ops");
        return `def place_on_task(sq, task):
    sq.set_objective(obj_strength_m3)
    sq.set_task(task)
    sq.place()

def begin_kill():
    sc_kill.wake()

script sc_kill():
    sleep(1)
    pt_bubble.reset()
    sleep(1)
    o_m3_console_scan.create()
    place_on_task(sq_m3_guard_front, "0xE44052CC")
    place_on_task(sq_m3_guard_rear, "0xE44052CC")
    pt_obj.reset()
    o_m3_doors.create()
    o_m3_doors.set_device_position(1)
    sc_intro_thrall.wake()
    sc_stairs.wake()
    sleep_until(${e.D("sq_m3_guard_front", "sq_m3_guard_rear")})
    kill_done = true

script sc_intro_thrall():
    sleep_until(pt_intro_thrall.is_triggered())
    sleep(1)
    place_on_task(sq_m3_thrall_intro, "0x384EF6E2")
    place_on_task(sq_m3_guard_entry, "0x90642075")

script sc_stairs():
    sleep_until(pt_guard_entry.is_triggered())
    sleep(3)
    place_on_task(sq_m3_thrall_stairs, "0xC951DCDD")
    sleep(3)
    place_on_task(sq_m3_trooper_stairs, "0x36135323")

def kill_cleared():
    return kill_done

# Stand-in (ours): the kill is over when the guards are dead or a player has reached the objective volume (pt_obj); a tester found the scan held back by enemies that stayed standing.
def kill_gate_open():
    return kill_done or pt_obj.is_triggered()

def begin_interact():
    sc_scan.wake()

script sc_scan():
    pt_bubble.reset()
    o_m3_console_scan.create()
    sleep(1)
    o_m3_doors.create()

def begin_defend():
    sc_defend.wake()

script sc_defend():
    o_m3_console_cage.create()
    sleep(1)
    o_m3_console_scan.set_device_position(0.3)
    sleep(5)
    o_m3_spec_ops.create()
    o_m3_spec_ops.set_device_position(1)
    sleep(1)
    pt_bubble.reset()
    sleep(2)
    o_m3_doors.create()
    sleep(2)
    place_on_task(sq_m3_rear, "0x4EA73E1E")
    place_on_task(sq_m3_thrall_a, "0xF705539D")
    sleep(9)
    place_on_task(sq_m3_push_a_a, "0x07FDAD6B")
    place_on_task(sq_m3_push_a_b, "0x07FDAD6B")
    place_on_task(sq_m3_push_a_c, "0x07FDAD6B")
    sleep(22)
    place_on_task(sq_m3_exploder1, "0xF705539D")
    sleep(3)
    place_on_task(sq_m3_exploder2, "0xF705539D")
    sleep(13)
    place_on_task(sq_m3_push_b_a, "0x07FDAD6B")
    place_on_task(sq_m3_push_b_b, "0x07FDAD6B")
    sleep(19)
    o_m3_console_scan.create()
    o_m3_console_scan.set_device_position(1)
    o_m3_console_cage.set_device_position(1)
    sleep(1)
    o_m3_console_cage.delete_object()

def spec_ops_up():
    return o_m3_spec_ops.is_alive()

def scan_done():
    return o_m3_console_scan.get_device_position() >= 1`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("moon_m3.mjs")) console.log(JSON.stringify(build(spec)));
