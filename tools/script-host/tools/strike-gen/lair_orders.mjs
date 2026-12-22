// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The orders of the squads of the Devils' Lair (cosmo_portal_1) and of Sepiks Perfected (strike_starfish), which hold the same squads and
// objectives: squad name -> [AI objective, task]. The client moves a squad only by a task of its objective: one without any stands where it
// was placed, in the pipes and side rooms the squads of these two strikes come from. Their bundles hold several AI objectives each, so the
// rule for a bundle with one (lib.mjs, Enc.taskOf) gives nobody an order.
// The objectives and the tasks are the rows'. Which squad takes which is OURS: the task with the squad's own name where there is one, else
// the one whose name says the same (wave01a for fallen01a, suppress01 for suppressors01), else, written as a hash where its name was not
// found, the one whose firing areas are nearest the squad's spawn (ps4/fixtures/56578/scripts/nearest-orders.tsv).
// Nearest picks written by name, not name matches: mid05, anticheese01 (ground), fallen04, sweeper01 and the ship's anticheese01 and 02.
// The transports (sq_dropship_*) and the cannons take none.
const table = (objective, orders) => Object.entries(orders).map(([squad, task]) => [squad, [objective, task]]);
const same = (...names) => Object.fromEntries(names.map((n) => [n, n]));
const under = (prefix, orders) => Object.fromEntries(Object.entries(orders).map(([n, task]) => [`${prefix}${n}`, task]));

const ORDERS = new Map([
  // the refinery
  ...table("obj_trash", under("sq_trash01_", { hive01: "0xFE049731", hive02: "0xDC76F350", hive03: "0xAB7A7F89", fallen01: "0x7B0A0B67" })),
  ...table("obj_refinery_trash", under("sq_trash02_", { fallen01: "0x86F5772D", fallen02: "0xC8966C13", fallen03: "0xC8966C10" })),
  ...table("obj_refinery_playfight", under("sq_playfight_", { ...same("hive01", "hive02"), fallen01: "ground_fallen", fallen02: "snipers" })),
  ...table("obj_refinery_objective", under("sq_objective_", {
    fallen01a: "wave01a", fallen01b: "wave01b", fallen01c: "wave01c", fallen01d: "wave01d", fallen01e: "wave01e",
    fallen02a: "wave02a", fallen02b: "wave02a", fallen02c: "wave02a", fallen02d: "wave02_rush", fallen02e: "wave02_rush",
    fallen03a: "wave03a", fallen03b: "wave03b", fallen03c: "wave03c",
    hive01: "hive_disruptor01", hive02: "hive_disruptor02", hive03: "hive_disruptor03", hive04: "hive_disruptor04",
    suppressors01: "suppress01", suppressors02: "suppression", suppressors03: "suppression", suppressors04: "suppress04", suppressors05: "suppress05",
  })),
  // the blast furnace
  ...table("obj_tank", { sq_tank: "tank" }),
  ...table("obj_ground", under("sq_fallen_", {
    ...same("left01", "left02", "right01", "right02", "mid01", "mid02", "mid03", "mid04", "rear01", "shanks01", "shanks02"),
    mid05: "mid03", door01: "0xA422EB12", anticheese01: "right02",
  })),
  // the ship
  ...table("obj_ship_trash", under("sq_bossbattle_", { fallen01: "default_fallen01", fallen02: "default_fallen02", fallen03: "default_fallen03", fallen04: "default_fallen01" })),
  ...table("obj_bossbattle_fallen", under("sq_bossbattle_", {
    boss01: "boss", ...same("reinf01", "reinf02", "dropsquad01", "dropsquad02", "shanks01", "shanks02", "shanks03"),
    shanks04: "0x0898CE75", sweeper01: "shanks02", anticheese01: "reinf01", anticheese02: "shanks03",
  })),
]);

export const lairOrders = (squad) => ORDERS.get(squad) ?? null;
