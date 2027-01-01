// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Summoning Pits (world moon_portal_2; activity 307 and the strike activities that name the same world). Names and types are
// the content export's; order and delays are stand-ins, not seen in the game's data, and so are which squad takes which step and
// the task each takes.
import { INTERACT_CLASS } from "../story-gen/common.mjs";
import { READY, build } from "./build.mjs";
import { World } from "./lib.mjs";
import { ownReadme } from "./own.mjs";
import { fnv1 } from "./h.mjs";

const W = "moon_portal_2";
const UPPER = "enc_uppercitadel_portal2";
const WORM = "enc_wormway_portal2";
const BONES = "bundle_651ac41f", BONES_ID = 0x651ac41f;
const DOOR = "pf_i_door_placement";

// [squad, task]: a task is a name hash or the name itself, and must be a task of the bundle's objective in the export
const UPPER_TASKS = {
  obj_uppercitadel_trash: [
    ["sq_overlook_hive01a", "0x631D1ECB"], ["sq_overlook_hive01b", "0x32429F75"], ["sq_overlook_hive02", "0x32429F76"],
    ["sq_lowerhall_bouncer01", "0x34C7A11F"], ["sq_lowerhall_hive01", "0xE63235BD"], ["sq_lowerhall_hive03", "0x24C4E903"],
  ],
  obj_uppercitadel_objective: [
    ...["01", "02", "03"].map((n) => [`sq_wave_left${n}`, "0x98EF3AF4"]),
    ...["01", "02"].map((n) => [`sq_wave_left_sustain${n}`, "0x3223A0F6"]),
    ...["01", "02", "03"].map((n) => [`sq_wave_right${n}`, "0x938DF279"]),
    ...["01", "02"].map((n) => [`sq_wave_right_sustain${n}`, "0x7D1550BB"]),
    ["sq_wave_rear01", "0x7213C5B5"], ["sq_wave_rear02", "rear01"], ["sq_wave_rear03", "rear02"], ["sq_wave_rear04", "rear03"],
    ["sq_wave_boss", "rear04"],
  ],
};
const WORM_TASKS = {
  obj_bossbattle_hive: [
    ["sq_bossbattle_boss01", "0x82903A2F"], ["sq_bossbattle_hive01", "0xF0BD0FA3"], ["sq_bossbattle_hive02", "0xF0BD0FA3"],
    ["sq_bossbattle_hive03", "0x9C9F9DAB"], ["sq_bossbattle_hive04", "0x9C9F9DAB"], ["sq_bossbattle_snipers01", "0x18A8066A"],
    ["sq_bossbattle_snipers02", "0xE419C3BA"], ["sq_bossbattle_snipers03", "0xA70B5572"],
    ["sq_bossbattle_snipers_reinf01", "0x2BEB3C63"], ["sq_bossbattle_snipers_reinf02", "0xE419C3BA"],
    ["sq_bossbattle_reinf01_2nd", "0xA098B5FA"], ["sq_bossbattle_reinf01_3rd", "0xC2507157"], ["sq_bossbattle_reinf01_4th", "0xC2507157"],
    ["sq_bossbattle_reinf02_3rd", "0xA098B5F9"], ["sq_bossbattle_reinf02_4th", "0xA098B5F9"], ["sq_bossbattle_reinf02_1st", "0xE419C3BA"],
    ["sq_bossbattle_reinf03_3rd", "0xA098B5F8"], ["sq_bossbattle_reinf03_4th", "0xA098B5F8"], ["sq_bossbattle_reinf03_1st", "0xE419C3BA"],
    ["sq_bossbattle_ground01", "0x950ECE24"], ["sq_bossbattle_ground02", "0x950ECE24"],
  ],
};

// declares the objectives and squads and returns the placement of each squad on its task, checked against the export
function tasked(e, bundle, table) {
  const rows = new World(W).bundle(bundle === BONES ? BONES_ID : bundle).rows;
  const put = new Map();
  for (const [objective, squads] of Object.entries(table)) {
    e.decl("objective", objective);
    const tasks = (rows.find((r) => r.name === objective).tasks ?? []).map((t) => t.name >>> 0);
    for (const [sq, task] of squads) {
      const hash = /^0x/.test(task) ? Number(task) >>> 0 : fnv1(task);
      if (!tasks.includes(hash)) throw new Error(`${bundle}: ${task} is not a task of ${objective}`);
      e.decl("squad", sq);
      put.set(sq, `${sq}.set_objective(${objective})\n    ${sq}.set_task("${task}")\n    ${sq}.place()`);
    }
  }
  return (...names) => names.map((n) => {
    if (!put.has(n)) throw new Error(`${bundle}: ${n} has no task`);
    return put.get(n);
  }).join("\n    ");
}

const BONES_TASKS = {
  obj_lowercitadel_amb1: [["sq_arena_minions", "0xF071D9A4"], ["sq_arena_minions_2", "0xF071D9A4"], ["sq_wormway", "0xF25CEA8D"]],
};

const nn = (stem, ...n) => n.map((x) => `${stem}${x}`);
const LEFT = nn("sq_wave_left", "01", "02", "03");
const LEFT2 = nn("sq_wave_left_sustain", "01", "02");
const RIGHT = nn("sq_wave_right", "01", "02", "03");
const RIGHT2 = nn("sq_wave_right_sustain", "01", "02");
const REAR = nn("sq_wave_rear", "01", "02", "03", "04");
const anyGone = (l) => l.map((s) => `squad_gone(${s})`).join(" or ");

const spec = {
  world: W,
  phaseBundle: W,
  start: ["hellmouth"],  // the party spawns there; no phase plays in it
  pad: 8,
  rootComment: `The Summoning Pits (world moon_portal_2; activity 307 and the strike activities that name the same world). The root starts nothing of its own: it declares the six phase rows of its bundle in the order of the number in their names. Written from the rows of the content export; the order inside a phase, the tasks and every delay are stand-ins.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: hellmouth is slice set 16, lowercitadel 40; no name was found for slice sets 96 and 112). The start is slice set 16, as the activity table says.`,
  phases: [
    {
      name: "phase00",
      region: "0x447E4EB5",
      short: "the upper citadel: to the hall and its door",
      comment: `the walk in. Once the party is ready the activity goes live: to the citadel (the overlook's Hive stand), to the hall, then the door panel, which the party's Ghost is used on.`,
      objectives: ["pf_tv_uppercitadel_entrance", "pf_tv_objective_entrance", "pf_i_door"],
      encs: [UPPER],
      body: `${READY}
pf_tv_uppercitadel_entrance.announce()
sleep_until(pf_tv_uppercitadel_entrance.reached())
pf_tv_uppercitadel_entrance.finish()
${UPPER}.begin_overlook()
pf_tv_objective_entrance.announce()
sleep_until(pf_tv_objective_entrance.reached())
pf_tv_objective_entrance.finish()
pf_i_door.announce()
${UPPER}.arm_door()
sleep_until(${UPPER}.door_used())
pf_i_door.finish()`,
    },
    {
      name: "phase01",
      region: "0x447E4EB5",
      short: "the hall: hold while the Ghost works",
      comment: `the scan. Three waves (left, right, rear), a gate lock opening behind each; when the last is down the scan completes and the exit opens. A reported defender holds its lock. Unreported companions can carry only after squad reports flow; a clock alone does not finish the scan.`,
      bare: ["po_kill_reinforcements"],
      decls: ["1", "2", "3"].flatMap((n) => [["nav_point", `ap_waveannounce_${n}`], ["sequence", `moon_portal2_wave_announce${n}`]]),
      encs: [UPPER],
      body: `${UPPER}.begin_scan()
po_kill_reinforcements.set_active()
po_kill_reinforcements.progress_activate(0, 3)
moon_portal2_wave_announce1.start()
po_kill_reinforcements.nav_point_activate(ap_waveannounce_1)
sleep_until(${UPPER}.waves_down() >= 1)
po_kill_reinforcements.progress_update(1)
moon_portal2_wave_announce2.start()
po_kill_reinforcements.nav_point_activate(ap_waveannounce_2)
sleep_until(${UPPER}.waves_down() >= 2)
po_kill_reinforcements.progress_update(2)
moon_portal2_wave_announce3.start()
po_kill_reinforcements.nav_point_activate(ap_waveannounce_3)
sleep_until(${UPPER}.waves_down() >= 3)
po_kill_reinforcements.progress_update(3)
po_kill_reinforcements.set_complete()
sleep(3)
po_kill_reinforcements.clear()`,
    },
    {
      name: "phase02",
      region: "0x447E4EB5",
      short: "down through the lower hall",
      comment: `past the door to the lower citadel; the ogre roars twice on the way, at the hall encounter's two volumes. The client did not report the entrance's own volume in either of the two played runs of 22 and 23 December 2026, and both stood still here; the second roar's volume, reported in both, stands just before it.`,
      objectives: ["pf_tv_lowercitadel_entrance"],
      seqs: ["moon_portal2_ogreroar01", "moon_portal2_ogreroar02"],
      encs: [UPPER],
      body: `${UPPER}.arm_roars()
pf_tv_lowercitadel_entrance.announce()
sleep_until(${UPPER}.first_roar() or ${UPPER}.second_roar() or pf_tv_lowercitadel_entrance.reached())
moon_portal2_ogreroar01.start()
sleep_until(${UPPER}.second_roar() or pf_tv_lowercitadel_entrance.reached())
moon_portal2_ogreroar02.start()
sleep_until_timeout(pf_tv_lowercitadel_entrance.reached(), 15)  # open value: ours, the few steps from the second roar to the entrance
pf_tv_lowercitadel_entrance.finish()`,
    },
    {
      name: "phase03",
      region: "lowercitadel",
      short: "across the lower citadel",
      comment: `across the lower citadel to the wormway, past the Hive of the Circle of Bones (${BONES}).`,
      objectives: ["pf_tv_wormway_entrance"],
      encs: [BONES],
      body: `${BONES}.begin_crossing()
pf_tv_wormway_entrance.announce()
sleep_until(pf_tv_wormway_entrance.reached())
pf_tv_wormway_entrance.finish()`,
    },
    {
      name: "phase04",
      region: "0xF25CEA8D",
      short: "Phogoth",
      comment: `the boss. The chamber is set up, the fight starts at the roar volume (or after 60 s, ours) and the phase ends when Phogoth is dead.`,
      objectives: ["pf_go_ogre"],
      decls: [["nav_point", "ap_go_ogre"]],
      seqs: ["moon_portal2_ogreroar03"],
      trigs: ["pt_ogreroar03"],
      encs: [WORM],
      body: `pt_ogreroar03.reset()
${WORM}.begin_chamber()
pf_go_ogre.announce()
pf_go_ogre._player_objective.nav_point_activate(ap_go_ogre)
sleep_until_timeout(pt_ogreroar03.is_triggered(), 60)  # open value: ours
moon_portal2_ogreroar03.start()
${WORM}.begin_boss()
sleep_until(${WORM}.boss_dead())
pf_go_ogre._player_objective.nav_point_clear()
pf_go_ogre.finish()`,
    },
    {
      name: "phase05",
      region: "0xF25CEA8D",
      short: "the end of the strike",
      outro: true,
      comment: `the end of the strike. The phase row holds nothing but its utilities row.`,
      body: `sleep(9)
set_activity_complete()`,
    },
  ],
  extraClasses: [[`${W}_interact`, INTERACT_CLASS(W, "Used by the hall's door panel.")]],
  encounters: [
    {
      bundle: BONES,
      id: BONES_ID,
      header: `The Circle of Bones: the bundle 0x651ac41f (slice set 40, lowercitadel), which the strike crosses in phase03. Three of its squads stand there: the arena's minions, the second minions once one of the first is left, and the Knights at the wormway. A tester found the room empty (#2003); that they stand there in this strike, which squads, their tasks and their order are ours, after act_moon_m3_lowercitadel, which plays in the same room. No wait of the strike is on them, so the party may run past. Not written: the arena's ultra (its key is that mission's), the two halls beside the way, the drops.`,
      body(e) {
        const put = tasked(e, BONES, BONES_TASKS);
        return `def begin_crossing():
    sc_crossing.wake()

script sc_crossing():
    ${put("sq_arena_minions", "sq_wormway")}
    sleep_until(sq_arena_minions.was_reported_alive() and sq_arena_minions.alive_count() <= 1)
    ${put("sq_arena_minions_2")}`;
      },
    },
    {
      bundle: UPPER,
      header: `The upper citadel and the hall: the encounter of phase00 to phase02. The overlook Hive, the door panel, the three waves of the scan behind three gate locks and the lower hall's Hive. Which squad comes when, its task and the delays are stand-ins.`,
      extraDecls: [`${W}_interact ${DOOR}`],
      body(e) {
        const put = tasked(e, UPPER, UPPER_TASKS);
        e.obj("o_gate_lock01", "o_gate_lock02", "o_gate_lock03", "o_door_dummy", "o_scan_sphere_1", "o_strike2_norender_scan");
        e.trig("pt_room_b_spawn:tv_room_b_spawn", "pt_ogreroar01", "pt_ogreroar02");
        // a wave: its first squads, the sustain squads once one of them is down, then the lock when the group wait releases
        const wave = (n, first, sustain) => `    ${put(...first)}
    sleep_until(${anyGone(first)})
    sleep(6)
    ${put(...sustain)}
    sleep(2)
    sleep_until(${e.D(...first, ...sustain)})
    open_lock(o_gate_lock0${n})
    waves = ${n}`;
        return `int waves = 0

def begin_overlook():
    o_gate_lock01.create()
    o_gate_lock02.create()
    o_gate_lock03.create()
    o_door_dummy.create()
    o_gate_lock01.set_device_position(0)
    o_gate_lock02.set_device_position(0)
    o_gate_lock03.set_device_position(0)
    o_door_dummy.set_device_position(0)
    o_strike2_norender_scan.create()
    ${put("sq_overlook_hive01a", "sq_overlook_hive01b", "sq_overlook_hive02")}
    pt_room_b_spawn.reset()
    sc_lowerhall.wake()

script sc_lowerhall():
    sleep_until(pt_room_b_spawn.is_triggered())
    ${put("sq_lowerhall_bouncer01", "sq_lowerhall_hive01", "sq_lowerhall_hive03")}

def arm_door():
    ${DOOR}.arm()
    ${DOOR}._object.set_device_position(0.1)

def door_used():
    return ${DOOR}.used()

def begin_scan():
    ${DOOR}.disarm()
    sc_scan.wake()

def open_lock(lock):
    lock.set_device_position(1)
    sleep(1)
    lock.delete_object()

script sc_scan():
    o_scan_sphere_1.create()
    sleep(5)
${wave(1, LEFT, LEFT2)}
    sleep(9)
${wave(2, RIGHT, RIGHT2)}
    sleep(9)
    ${put(...REAR)}
    sleep_until(squad_gone(sq_wave_rear01))
    sleep(1)
    ${put("sq_wave_boss")}
    sleep(2)
    sleep_until(${e.D(...REAR, "sq_wave_boss")})
    o_scan_sphere_1.set_device_position(1)
    ${DOOR}._object.set_device_position(1)
    sleep(1)
    o_scan_sphere_1.delete_object()
    open_lock(o_gate_lock03)
    o_door_dummy.set_device_position(1)
    waves = 3

def waves_down():
    return waves

def arm_roars():
    pt_ogreroar01.reset()
    pt_ogreroar02.reset()

def first_roar():
    return pt_ogreroar01.is_triggered()

def second_roar():
    return pt_ogreroar02.is_triggered()`;
      },
    },
    {
      bundle: WORM,
      header: `Phogoth's chamber: the encounter of phase04. The ogre in its chains, the floor Hive and the snipers, then the reinforcements on the original's clock, three groups of them out of the tomb ship. Tasks and delays are stand-ins.`,
      body(e) {
        const put = tasked(e, WORM, WORM_TASKS);
        e.bools.push("boss_down = false");
        e.member("sq_bossbattle_boss01__ogre");
        e.member("sq_dropship_hive01__pilot");
        e.decl("control_point_set", "cp_dropship_hive01_enter");
        e.decl("control_point_set", "cp_dropship_hive01_exit");
        const drop = (...names) => names.map((n) => put(n).replace(/(\w+)\.place\(\)$/, "sq_dropship_hive01__pilot.drop_squad($1)")).join("\n    ");
        e.decl("passenger", "phogoth_chains_seat");
        e.trig("pt_phogoth_prox");
        e.obj("o_chains", "o_door_dummy", "dynamics");
        const adds = Object.values(WORM_TASKS)[0].map(([s]) => s).slice(1);
        return `def begin_chamber():
    for dynamic in dynamics:
        dynamic.create()
    o_chains.create()
    o_door_dummy.create()
    o_door_dummy.set_device_position(0)
    ${put("sq_bossbattle_boss01")}
    sq_bossbattle_boss01.activate_temperament("0x07882AA8")
    phogoth_chains_seat.seat(sq_bossbattle_boss01__ogre)
    pt_phogoth_prox.reset()
    sc_chains.wake()

# The chains let go when a player comes close, once he is hurt (ours: a party that shoots from the door never comes close), or after
# 90 s (ours).
script sc_chains():
    sleep_until_timeout(pt_phogoth_prox.is_triggered() or phogoth_hurt(), 90)  # open value: ours
    sleep(1.6)
    phogoth_chains_seat.release()
    sq_bossbattle_boss01.deactivate_temperament("0x07882AA8")

# He has lost a tenth of his health (the tenth is ours). Before the client reports him he counts as whole.
def phogoth_hurt():
    return sq_bossbattle_boss01.was_reported_alive() and sq_bossbattle_boss01__ogre.get_health_fraction() <= 0.9

def begin_boss():
    o_door_dummy.set_device_position(1)
    sc_floor.wake()
    sc_adds.wake()
    sc_boss.wake()

script sc_floor():
    ${put("sq_bossbattle_hive01", "sq_bossbattle_hive02", "sq_bossbattle_snipers01", "sq_bossbattle_snipers02", "sq_bossbattle_snipers03")}
    sleep(0.5)
    ${put("sq_bossbattle_hive03", "sq_bossbattle_hive04")}

# as each floor squad is cleared the next one pushes
script sc_push():
    sq_bossbattle_hive04.set_task("0xE419C3BA")
    cleared(sq_bossbattle_hive01)
    sq_bossbattle_hive02.set_task("0xE419C3BA")
    cleared(sq_bossbattle_hive02)
    sq_bossbattle_snipers03.set_task("0xE419C3BA")

def cleared(sq):
    sleep_until_timeout(sq.alive_count() > 0, 30)
    sleep_until_timeout(sq.alive_count() == 0, 600)

# The clock of the original's fight (Project Golden Age's notes, one recording: +79.6 s, +169.1, +216.6, +311.9, +354.5, +404.7, +448.2,
# +513.0, +560.9). What really brings each group is not known.
script sc_adds():
    sleep(23)
    sc_push.wake()
    sleep(56)
    ${put("sq_bossbattle_snipers_reinf01", "sq_bossbattle_snipers_reinf02")}
    sleep(89.5)
    ship_comes()
    ${drop("sq_bossbattle_reinf01_2nd")}
    ship_goes()
    sleep(20)
    ${put("sq_bossbattle_reinf01_3rd", "sq_bossbattle_reinf01_4th")}
    sleep(95.3)
    ${put("sq_bossbattle_ground01", "sq_bossbattle_ground02")}
    sleep(42.6)
    ship_comes()
    ${drop("sq_bossbattle_reinf02_3rd", "sq_bossbattle_reinf02_4th")}
    ship_goes()
    sleep(25.3)
    ${put("sq_bossbattle_reinf02_1st")}
    sleep(43.5)
    sq_bossbattle_ground01.respawn()
    sq_bossbattle_ground02.respawn()
    sleep(64.8)
    ship_comes()
    ${drop("sq_bossbattle_reinf03_3rd", "sq_bossbattle_reinf03_4th")}
    ship_goes()
    sleep(23.8)
    ${put("sq_bossbattle_reinf03_1st")}

command_script cs_in():
    snap_to(cp_dropship_hive01_enter, 0)
    ability("dropship", "enter_1")
    move_to(cp_dropship_hive01_enter, 1, true)

command_script cs_out():
    move_to(cp_dropship_hive01_exit, 0, false)
    move_to(cp_dropship_hive01_exit, 1, false)
    ability("dropship", "exit_1")

def ship_comes():
    sq_dropship_hive01__pilot.place()
    sq_dropship_hive01__pilot.execute(cs_in())
    sleep(21.4)

def ship_goes():
    sleep(3)
    sq_dropship_hive01__pilot.execute(cs_out())
    sc_ship_gone.restart()

script sc_ship_gone():
    sleep(20)
    sq_dropship_hive01__pilot.remove()

script sc_boss():
    wait_fall(sq_bossbattle_boss01__ogre)  # no cap once seen standing; never seen, it is let go after 30 s
    sc_adds.kill()
    sc_floor.kill()
    sc_push.kill()
    sq_dropship_hive01__pilot.remove()
    for sq in [${adds.join(", ")}]:
        sq.kill()
    boss_down = true

def boss_dead():
    return boss_down`;
      },
    },
  ],
};

console.log(JSON.stringify(build(spec)));

ownReadme(W, "The Summoning Pits", "activity 307", "moon_portal_2.mjs",
  "The order inside a phase, each\nsquad's task and every delay are stand-ins until a run of ours confirms them. Not written: the two halls,\nthe drops and the ultra of the lower citadel, the dialogue volumes, a hard wipe.");
