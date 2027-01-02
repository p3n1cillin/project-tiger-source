// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The missions' ships. A ship's squad is its pilot alone, and one that is only placed hangs where it appears. Here every placement of
// one becomes a flight: in, its squads out, off again, gone. Read from the content: the ways and each way's last marker. Inferred from
// the names: which way and which squads belong to which ship. The "dropship" ability's names are ambient.mjs's.
import { DROP, FLIGHT } from "../story-gen/ambient.mjs";

const SKIFF = { path: ["enter_45", "exit_25"], place: ["enter_45_stop", "0x63C56F3B"], doors: true };
const HARVESTER = { ...SKIFF, doors: false };
// the abilities its own content names: it has no way to stop at, no exit_25 and no doors
const HAWK = { path: ["enter_45", "exit_45"], doors: false };
const TOMB_SHIP = { path: ["enter_1", "exit_1"], place: ["enter_1", "exit_1"], doors: false };
// ship, [way in, its last marker], [way out, its last marker], the squads it brings; a way the content lacks: the ship starts or leaves
// where it is placed.
const fly = (kind, enter, exit, ...cargo) => ({ kind, enter, exit, cargo });
// a ship that only leaves: it stands at the start of its way out and goes at once
const flee = (kind, exit) => ({ kind, enter: null, exit, cargo: [], flees: true });
// one squad of several ships that only leave, each pilot on a way of its own
const fleet = (kind, ways) => ({ kind, enter: null, exit: null, cargo: [], fleet: ways });
export const SHIPS = {
  "66bd8c9f": { sq_cabal_dropship: fly(HARVESTER, ["_seq_cabal_dropship_entry", 3], ["_seq_cabal_dropship_exit", 2], "sq_cabal_drop_troops") },
  "5a332d63": {
    sq_skiff_defend_right: fly(SKIFF, ["cps_skiff_defend_right_entry", 0], ["cps_skiff_defend_right_exit", 0]),
    sq_skiff_defend_left: fly(SKIFF, ["cps_skiff_defend_left_entry", 1], ["cps_skiff_defend_left_exit", 1]),
    sq_skiff_defend_center: fly(SKIFF, ["cps_skiff_defend_center_entry", 0], ["cps_skiff_defend_center_exit", 0]),
    sq_skiff_tank_dropper_1: fly(SKIFF, ["cps_skiff_tank_dropper_1_entry", 1], ["cps_skiff_tank_dropper_1_exit", 0]),
    sq_skiff_tank_dropper_2: fly(SKIFF, ["cps_skiff_tank_dropper_2_entry", 1], ["cps_skiff_tank_dropper_2_exit", 0]),
  },
  "2abcc44b": Object.fromEntries([1, 2, 3].map((n) => [`sq_cutter_${n}`, fly(TOMB_SHIP, [`cutter_${n}_enter`, 0], [`cutter_${n}_exit`, 0], `sq_cutter_${n}_dudes`)])),
  d7bf1a45: { sq_skiff: fly(SKIFF, null, ["skiff_exit", 2]) },
  "7aae6008": { hound_bunker_ext_skiff_squad: fly(SKIFF, ["hound_bunker_ext_skiff_arrive_sequence", 2], ["hound_bunker_ext_skiff_exit_sequence", 1]) },
  "56182075": {
    hound_trenches_sivatank_skiff_squad: fly(SKIFF, ["hound_trenches_sivatank_dropship_arrive_sequence", 3], ["hound_trenches_sivatank_dropship_exit_sequence", 0]),
    ...Object.fromEntries([[1, 1], [2, 0], [3, 0]].map(([n, last]) => [`hound_trenches_skiff_${n}_squad`,
      fly(SKIFF, [`hound_trenches_dropship_${n}_arrive_sequence`, 0], [`hound_trenches_dropship_${n}_exit_sequence`, last])])),
  },
  "9d3694b6": { hound_foundry_skiff_1_squad: fly(SKIFF, ["hound_foundry_int_skiff_sequence_arrive", 1], ["hound_foundry_int_skiff_sequence_exit", 0]) },
  d04b35d2: {
    sq_dropship_near: fly(SKIFF, ["ps_near_enter", 0], ["ps_near_exit", 0]),
    sq_dropship_far: fly(SKIFF, ["ps_far_enter", 0], ["ps_far_exit", 0]),
    sq_dropship_bomber: fly(SKIFF, ["ps_near_bomber_enter", 4], ["ps_far_bomber_exit", 0]),
    sq_dropship_bomber_reverse: fly(SKIFF, ["ps_reverse_bomber_enter", 4], ["ps_reverse_bomber_exit", 0]),
  },
  "3d46de1e": {
    sq_pedestaldropship: fly(SKIFF, ["boss_dropship_entry_point_sequence", 1], ["boss_dropship_exit_point_sequence", 1], "sq_pedestal"),
    sq_reinforcementsdropship: fly(SKIFF, ["reinforcements_dropship_entry_point_sequence", 1], ["reinforcements_dropship_exit_point_sequence", 1], "sq_reinforcements"),
  },
  "85519f31": {
    ...Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`sq_dropship_${n}`, fly(SKIFF, null, null)])),
    sq_dropship_gondola_destroy: fly(SKIFF, ["cps_skiff_destroy_gondola", 3], null),
    sq_dropship_mtn_climb_1: fly(SKIFF, ["cps_mountain_climb_1", 2], null),
    sq_boss_dropship_1: fly(SKIFF, ["cps_boss_skiff_1_enter", 3], ["cps_boss_skiff_1_exit", 2]),
    sq_boss_dropship_2: fly(SKIFF, ["cps_boss_skiff_2_enter", 2], ["cps_boss_skiff_2_exit", 2]),
    sq_boss_dropship_3: fly(SKIFF, null, null),
    sq_boss_dropship_4: fly(SKIFF, null, null),
  },
  "6d57825c": { pool_skiff_squad: fly(SKIFF, ["pool_skiff_enter_point_sequence", 0], ["pool_skiff_exit_point_sequence", 0]) },
  "53a9d3d7": { cliff_skiff_squad: fly(SKIFF, ["cliff_skiff_enter_point_sequence", 0], ["cliff_skiff_exit_point_sequence", 0]) },
  a4930efa: { ledge_skiff_squad: fly(SKIFF, ["ledge_skiff_enter_point_sequence", 0], ["ledge_skiff_exit_point_sequence", 0]) },
  c7ffb218: Object.fromEntries([...[1, 2].map((n) => [`sq_hawk_${n}`, fly(HAWK, [`cps_hawk_${n}`, 2], null)]), ...["skiff_front", "skiff_front2", "skiff_back", "skiff_bomb1", "skiff2_bomb1", "skiff_bomb2", "skiff2_bomb2"].map((n) =>
    [`sq_${n}`, fly(SKIFF, [`cps_${n}_entry`, 0], [`cps_${n}_exit`, 0])])]),
  "7af7ed6c": { sq_dropship: fly(TOMB_SHIP, ["cps_dropship_enter", 1], ["cps_dropship_exit", 1], "sq_hive_surprise") },
  ead3eaca: {
    sq_dropship_back: fly(SKIFF, ["cps_dropship_back_enter", 2], ["cps_dropship_back_exit", 3]),
    sq_dropship_front: fly(SKIFF, ["cps_dropship_front_enter", 2], ["cps_dropship_front_exit", 2]),
  },
  b94fb2d7: { dropship_squad02: fly(SKIFF, ["dropship02_entry_path", 2], ["dropship02_exit_path", 2]) },
  "20e6676d": { sq_dropship_boss: fly(HARVESTER, ["cps_dropship_boss_entry", 2], ["cps_dropship_boss_exit", 1]) },
  "420903e4": {
    sq_dropship_base: fly(HARVESTER, ["cps_dropship_base_entry", 0], ["cps_dropship_base_exit", 1]),
    sq_dropship_sand: fly(HARVESTER, ["cps_dropship_sand_entry", 0], ["cps_dropship_sand_exit", 1]),
  },
  // The Garden's Spire. Its ways are not named after its ships: each ship has the one whose marker is nearest where it appears.
  f305afe6: {
    sq_dropship: fly(HARVESTER, ["cps_colossus_enter", 0], ["cps_colossus_exit", 0]),
    sq_dropship_c1: fly(HARVESTER, ["cps_boss_a_enter", 0], ["cps_boss_a_exit", 0]),
    sq_dropship_c2: fly(HARVESTER, ["cps_boss_b_enter", 0], ["cps_boss_b_exit", 0]),
  },
  "502ef694": {
    sq_dropship_ledge: fly(SKIFF, ["cps_dropship_ledge_entry", 0], ["cps_dropship_ledge_exit", 0]),
    sq_dropship_window: fly(SKIFF, ["cps_dropship_window_entry", 0], ["cps_dropship_window_exit", 0]),
  },
  // The Archon-Slayer, written by hand (story-gen does not write it): its two scripts were given their flights from here.
  "651ac41f": Object.fromEntries(["wisdom", "strength"].map((n) => [`sq_drop_${n}_cutter`,
    fly(TOMB_SHIP, [`cps_drop_${n}_entry_path`, 0], [`cps_drop_${n}_exit_path`, 0], `sq_drop_${n}`)])),
  // Cerberus Vae III and its reworked world, written by hand too (its pilots are called __harvester). The outpost's four squads are let out. The arena's
  // ship lets out no squad: the Goliath stands at his own spawn as it gets there (its seat, harvester_passenger, gave him ten times his size).
  ...Object.fromEntries(["70def2b4", "0d4148af"].map((b) => [b, {
    sq_outpost_drop_ship: fly(HARVESTER, ["cps_outpost_enter", 1], ["cps_outpost_exit", 1],
      "sq_outpost_drop_anchor1", "sq_outpost_drop_anchor2", "sq_outpost_drop_support1", "sq_outpost_drop_support2"),
    sq_arena_dropship: fly(HARVESTER, ["cps_tankdrop_enter", 2], ["cps_tankdrop_exit", 2]),
  }])),
  // Echo Chamber: the Southern Tides, then the Northern Tides
  "8e24a7e8": {
    sq_skiff_campus: fly(SKIFF, ["ps_campus_skiff_enter", 0], ["ps_campus_skiff_exit", 0]),
    ...Object.fromEntries([0, 1, 2].map((n) => [`sq_skiff_charge${n}`, fly(SKIFF, [`ps_charge_skiff_${n}_enter`, 0], [`ps_charge_skiff_${n}_exit`, 0])])),
  },
  ebdaafc6: {
    sq_skiff_trench: fly(SKIFF, ["ps_trench_enter", 2], ["ps_trench_exit", 0]),
    sq_skiff_steps: fly(SKIFF, ["ps_steps_enter", 2], ["ps_steps_exit", 2]),
    sq_skiff_tank: fly(SKIFF, ["ps_tank_enter", 4], ["ps_tank_exit", 1]),
  },
  // The Will of Crota, year 3: dome C
  "7c0c3adf": {
    sq_dropship_fallen01: fly(SKIFF, ["cp_dropship_fallen01_enter", 0], ["cp_dropship_fallen01_exit", 0]),
    sq_dropship_fallen02: fly(SKIFF, ["cp_dropship_fallen02_enter", 0], ["cp_dropship_fallen02_exit", 3]),
    sq_dropship_fallen03: fly(SKIFF, ["cp_dropship_fallen03_enter", 0], ["cp_dropship_fallen03_exit", 3]),
    sq_array_hive_ship: fly(TOMB_SHIP, ["cmd_hive_ship_enter", 0], ["cmd_hive_ship_exit", 0]),
  },
  // Sepiks Perfected: the blast furnace. The tank's ship has the pair of ways without a name of its own (the other pair is the turret's).
  e7a4c0c5: {
    sq_dropship_turret: fly(SKIFF, ["dropship_entry_path_turret", 2], ["dropship_exit_path_turret", 1]),
    sq_dropship_tank: fly(SKIFF, ["dropship_entry_path", 2], ["dropship_exit_path", 1]),
  },
  // Scourge of Winter: the dock
  "3a9ab084": { sq_skiff: fly(SKIFF, ["cps_skiff_enter", 3], ["cps_skiff_exit", 2]) },
  // The road's tank, one bundle of The Dark Within, The Warmind and Siege of the Warmind
  "51f665ba": { sq_dropship_tank: fly(SKIFF, ["dropship_entry_path", 2], ["dropship_exit_path", 1]) },
  // Queen's Ransom: the boss's two skiffs
  "8a595800": {
    sq_boss_skiff01: fly(SKIFF, ["cps_enter_boss_skiff01", 1], ["cps_exit_boss_skiff01", 1]),
    sq_boss_skiff02: fly(SKIFF, ["cps_enter_boss_skiff02", 1], ["cps_exit_boss_skiff02", 3]),
  },
  // The Walls Come Down: the breach
  e5211e7b: { dropship: fly(SKIFF, ["skiff_enter", 0], ["skiff_exit", 0]) },
  // The Wretched Eye: the bridge. The way in ends over the place where the reinforcements appear.
  f5babc9e: { sq_oath_bridge_drop: fly(SKIFF, ["oath_skiff_enter", 1], ["oath_skiff_exit", 1]) },
  // The Shadow Thief, reworked and original: the launch tubes' gateway
  ...Object.fromEntries(["6e792092", "d733da5c"].map((b) => [b, { sq_gateway_hive_drop: fly(TOMB_SHIP, ["cps_enter", 0], ["cps_exit", 0]) }])),
  // The Will of Crota and Winter's Run, then its reworked world, written by hand too: their scripts were given these flights from here. The ships
  // that are not placed there (never-placed.tsv) are not listed.
  "5485bb38": { sq_dropship_fallen01: fly(SKIFF, ["cp_dropship_fallen01_enter", 0], ["cp_dropship_fallen01_exit", 0]) },
  b51c3dae: { sq_skiff01: fly(SKIFF, ["cps_enter_skiff01", 2], ["cps_exit_skiff01", 2]) },
  d2503051: Object.fromEntries(["01", "02"].map((n) => [`sq_skiff${n}`, fly(SKIFF, [`cps_enter_skiff${n}`, 2], [`cps_exit_skiff${n}`, 2])])),
  // Blighted Chalice: the wormway. The names are the tank's ship's; the other ship's two ways meet over the Cabal drop squads. (A third way,
  // ps_dropship_enter_path, is one marker by itself; it is not used.)
  a773c623: {
    sq_harvester: fly(HARVESTER, ["ps_dropship_enter_path_1", 7], ["ps_dropship_exit_path", 7]),
    sq_harvester_tank: fly(HARVESTER, ["ps_tank_dropoff", 3], ["ps_tank_exit", 1]),
  },
  // The Iron Tomb: the fortress. Its ships are the skiff of Sepiks Perfected's tank (the same actor).
  "87934d52": {
    ...Object.fromEntries([1, 2, 3].map((n) => [`fleeing_dropship0${n}_squad`, flee(SKIFF, [`fleeing_dropship0${n}_command`, 0])])),
    waiting_dropship01_squad: fly(SKIFF, ["waiting_dropship01_enter_command", 0], ["waiting_dropship01_exit_command", 0]),
  },
  // The Will of Crota, year 3: the hill. It has one skiff, and its three commands are places over one spot (the one for its bombs is not used).
  f4ebf7bc: { sq_hill_fallen_skiff: fly(SKIFF, ["cmd_skiff_idle", 0], ["cmd_skiff_exit", 0]) },
  // Wrath of the Machine: the two skiffs over the wall, written by hand like the raid. The other skiffs there carry what the fight is about: not here.
  "89ee93a7": Object.fromEntries([["left", 3], ["right", 4]].map(([n, last]) => [`sq_p1_skiff_${n}`, fly(SKIFF, [`cps_p1_skiff_${n}`, last], null)])),
  // S.A.B.E.R.: the Warsat's two Hive ships and its skiff. The third way of each kind has no ship. How many markers a way has was not read: each ship
  // comes to the first one (ours); like the others, it is gone again after that, and no two share a place.
  "3e36929d": {
    ...Object.fromEntries(["", "_1"].map((n) => [`sq_warsat_cutter${n}`, fly(TOMB_SHIP, [`cps_hiveshore_enter${n}`, 0], [`cps_hiveshore_exit${n}`, 0])])),
    sq_warsat_skiff: fly(SKIFF, ["cps_fallen_enter", 0], ["cps_fallen_exit", 0]),
  },
  // The Sunless Cell: the tower's four Hive ships, one way each. Which way is whose is the order of their numbers (ours), the markers as above.
  "36befb56": Object.fromEntries(["", "_1", "_2", "_3"].map((n, i) => [`sq_cutter${n}`, fly(TOMB_SHIP, [`cps_cutter${i + 1}`, 0], null)])),
  // The highway: three skiffs of one squad, which appear on their ways
  bd3354e6: { sq_skiffs: fleet(SKIFF, { pilot_a: ["skiff_a", 2], pilot_b: ["skiff_b", 2], pilot_c: ["skiff_c", 2] }) },
  "49082d24": { sq_skiff_a: fly(SKIFF, ["cp_skiff_a", 0], ["cp_skiff_a", 0]) },
  "9243dffb": {
    sq_fallen_dropship_1: fly(SKIFF, ["cp_dropship_enter_1", 1], ["cp_dropship_exit_1", 0], "sq_fallen_m0_drop_1"),
    sq_fallen_dropship_2: fly(SKIFF, ["cp_dropship_enter_2", 1], ["cp_dropship_exit_2", 0]),
    sq_fallen_dropship_3: fly(SKIFF, ["cp_dropship_enter_3", 1], ["cp_dropship_exit_3", 0]),
    sq_fallen_dropship_4: fly(SKIFF, ["cp_dropship_enter_4", 1], ["cp_dropship_exit_4", 0], "sq_fallen_m0_drop_2", "sq_fallen_m0_drop_2_b"),
  },
  "7e83354d": { sq_dropship_fallen01: fly(SKIFF, ["cp_dropship_fallen01_enter", 0], ["cp_dropship_fallen01_exit", 0], "sq_bossbattle_dropsquad01", "sq_bossbattle_dropsquad02") },
  "256fec07": {
    sq_skiff_pilot: fly(SKIFF, ["cps_skiff_entry_path", 2], ["cps_skiff_exit_path", 1], "sq_skiff_fallen"),
    sq_skiff_ambush_pilot: fly(SKIFF, ["cps_skiff_ambush_entry_path", 2], ["cps_skiff_ambush_exit_path", 1], "sq_ambush_shanks"),
  },
  f6337af2: {
    sq_dropship_hive01: fly(TOMB_SHIP, ["cp_dropship_hive01_enter", 1], ["cp_dropship_hive01_exit", 1]),
    sq_fallen_skiff: fly(SKIFF, ["cp_skiff_fallen01_enter", 1], ["cp_skiff_fallen01_exit", 1]),
  },
};

// Ships whose rows a phase holds: the phase's generator wakes them itself. King of the Mountain's top (pug.mjs)
const PHASE_SHIPS = {
  "898e3eb8": Object.fromEntries([1, 2, 3, 4].map((n) => [`sq_dropship_top_${n}`, fly(SKIFF, [`cps_mountain_top_${n}`, n === 1 ? 2 : 0], [`cps_mountain_top_exit_${n}`, 0])])),
};
// The ships of the prefabs that keep one of their own (rows <name>._dropship_squad, ._dropship_entry_path, ._dropship_exit_path): the last
// marker of its way in and of its way out, one class each (story-gen/batch9_common.mjs, topknot.mjs). In the wormway it is a Hive ship.
const prefab = (kind, comes, goes) => fly(kind, ["_dropship_entry_path", comes], ["_dropship_exit_path", goes]);
export const PREFAB_SHIPS = {
  quest_infidel: { prefab2: prefab(SKIFF, 1, 1), prefab3: prefab(SKIFF, 2, 2), prefab4: prefab(SKIFF, 1, 2), prefab5: prefab(SKIFF, 2, 2) },
  quest_nightcrawler: { prefab1: prefab(SKIFF, 0, 0), prefab1_hive: prefab(TOMB_SHIP, 0, 0) },
  mission_topknot: { patrol1: prefab(HARVESTER, 1, 4) },
  // Blighted Chalice: the lower citadel's two Fallen dropship prefabs. Each way is the one marker at the prefab itself, so the ships are ordered the place variant. Their cargo squads are not written.
  strike_kingpin: { fallen_dropship: prefab(HARVESTER, 0, 0) },
};
export const PREFAB_DECLS = "squad_member _dropship_squad__pilot\ncontrol_point_set _dropship_entry_path\ncontrol_point_set _dropship_exit_path\nc_command_script __cs\n";
// The flight of a prefab's ship; `mark` is the class's own line that marks its wait, if it has one.
export const prefabFlight = (ship, mark = "") => flight("_dropship_squad", "_dropship_squad__pilot", ship).trim().replace(/^ *carry_mark\(_dropship_squad\)\n/m, mark);

const hops = (path, from, last, stop) => Array.from({ length: Math.max(0, last - from + 1) }, (_, i) => `    __cs.move_to(${path}, ${from + i}, ${stop && from + i === last})\n`).join("");

// The ship's one member, by the name the content gives it.
const pilotOf = (enc, ship) => `${ship}__${["dropship", "skiff", "cutter"].find((m) => enc.rows?.has(`${ship}__${m}`)) ?? "pilot"}`;

function flight(ship, pilot, { kind, enter, exit, cargo, flees, fleet: ways }) {
  if (ways) {
    const pilots = Object.keys(ways).map((m) => `${ship}__${m}`);
    return `
script sc_fly_${ship}():
    carry_mark(${ship})
${Object.values(ways).map(([way, last], i) => `    ${pilots[i]}.place()
    __cs.clear()
    __cs.snap_to(${way}, 0)
${kind.doors ? '    __cs.set_channel_scalar("doors", 0)\n' : ""}${hops(way, 1, last, false)}    __cs.ability("dropship", "${kind.path[1]}")
    ${pilots[i]}.execute(__cs)
`).join("")}    sleep(2)
    sleep_until_timeout(${pilots.map((p) => `${p}.get_command_script_state() != e_command_script_state.executing`).join(" and ")}, ${FLIGHT})
${pilots.map((p) => `    ${p}.remove()\n`).join("")}`;
  }
  const [comes, goes] = enter?.[1] || exit?.[1] ? kind.path : kind.place;
  const flown = `    sleep(2)\n    sleep_until_timeout(${pilot}.get_command_script_state() != e_command_script_state.executing, ${FLIGHT})\n`;
  return `
script sc_fly_${ship}():
    carry_mark(${ship})
    ${pilot}.place()
${enter ? `    __cs.clear()
    __cs.snap_to(${enter[0]}, 0)
    __cs.ability("dropship", "${comes}")
${hops(enter[0], 1, enter[1], true)}${kind.doors ? '    __cs.set_channel_scalar("doors", 1)\n' : ""}    ${pilot}.execute(__cs)
${flown}` : ""}${cargo.length ? `${cargo.map((c) => `    arm_squad(${c})\n    carry_mark(${c})\n    ${pilot}.drop_squad(${c})\n`).join("")}    sleep(2)
    sleep_until_timeout(not ${pilot}.is_dropping(), ${DROP})
` : flees ? "" : `    sleep(${DROP})  # ours: which squads it brings is not known, they are placed as before\n`}    __cs.clear()
${flees ? `    __cs.snap_to(${exit[0]}, 0)\n` : ""}${kind.doors ? '    __cs.set_channel_scalar("doors", 0)\n' : ""}${exit ? hops(exit[0], flees ? 1 : 0, exit[1], false) : ""}    __cs.ability("dropship", "${goes}")
    ${pilot}.execute(__cs)
${flown}    ${pilot}.remove()
`;
}

// An encounter's text with its ships flown: the ship and what it brings leave the placements, its flight starts in their place.
export function flyShips(enc, id, body) {
  const known = SHIPS[(id >>> 0).toString(16).padStart(8, "0")];
  if (!known) return body;
  const flown = Object.keys(known).filter((s) => new RegExp(`(place_squads|fight)\\(\\[[^\\]]*\\b${s}\\b|^\\s*${s}\\.place\\(\\)`, "m").test(body));
  if (!flown.length) return body;
  const gone = new Set(flown.flatMap((s) => [s, ...known[s].cargo]));
  const wake = (names, ind) => names.filter((n) => flown.includes(n)).map((n) => `${ind}sc_fly_${n}.wake()\n`).join("");
  let out = body.replace(/^([ \t]*)(place_squads|fight)\(\[([^\]]*)\], (\[[^\]]*\])\)(.*)\n?/gm, (line, ind, fn, list, arrays, rest) => {
    const names = list.split(", ").filter(Boolean);
    if (!names.some((n) => gone.has(n))) return line;
    const left = names.filter((n) => !gone.has(n));
    return `${wake(names, ind)}${left.length || arrays !== "[]" ? `${ind}place_squads([${left.join(", ")}], ${arrays})${rest}\n` : ""}${fn === "fight" ? `${ind}sleep_until(squads_dead([${list}], ${arrays}))\n` : ""}`;
  }).replace(/^([ \t]*)(?:carry_mark\((\w+)\)\n[ \t]*)?(\w+)\.place\(\).*\n?/gm, (line, ind, _m, n) => (gone.has(n) ? wake([n], ind) : line));
  return `${out.trimEnd()}\n\n${flights(enc, id, flown)}`;
}

// The flights of these ships, for a generator that places its squads in its own words (ttk-a): it wakes them itself.
export function flights(enc, id, ships) {
  const key = (id >>> 0).toString(16).padStart(8, "0");
  const known = SHIPS[key] ?? PHASE_SHIPS[key];
  for (const s of ships) {
    for (const pilot of known[s].fleet ? Object.keys(known[s].fleet).map((m) => `${s}__${m}`) : [pilotOf(enc, s)]) enc.member(pilot);
    for (const way of [known[s].enter, known[s].exit, ...Object.values(known[s].fleet ?? {})]) if (way) enc.decl("control_point_set", way[0]);
  }
  const text = ships.map((s) => flight(s, pilotOf(enc, s), known[s])).join("").trimStart();
  return `# The ships (ours: ships.mjs): in, their squads out, off again.\n${text}`;
}

// The same for a finished script whose place_group() and fight() take one list (ttk-a). The waits still name the ships; they skip a ship.
export function flyPlaced(text, id, rows) {
  const members = [];
  const ways = [];
  const ships = Object.keys(SHIPS[(id >>> 0).toString(16).padStart(8, "0")]);
  const flown = flights({ rows, member: (n) => members.push(n), decl: (_type, n) => ways.push(n) }, id, ships);
  const body = text.replace(/^( *)(place_group|fight)\(\[([^\]]*)\]\)\n/gm, (line, ind, fn, list) => {
    const names = list.split(", ");
    const gone = ships.filter((s) => names.includes(s));
    if (!gone.length) return line;
    return `${gone.map((s) => `${ind}sc_fly_${s}.wake()\n`).join("")}${ind}place_group([${names.filter((n) => !gone.includes(n)).join(", ")}])\n${fn === "fight" ? `${ind}sleep_until(group_dead([${list}]))\n` : ""}`;
  });
  const decls = [...members.map((n) => `squad_member ${n}\n`), ...ways.map((n) => `control_point_set ${n}\n`), "c_command_script __cs\n"].join("");
  return `${body.replace(/^squad .*\n(?!squad )/m, (last) => `${last}${decls}`).trimEnd()}\n\n${flown}`;
}

// __cs is the one order sheet all flights write and hand over at once.
export const shipDecls = (body) => (/^script sc_fly_/m.test(body) ? ["c_command_script __cs"] : []);
