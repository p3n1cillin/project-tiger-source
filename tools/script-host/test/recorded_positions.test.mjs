// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// No script orders a recorded device row to a position that no recording of the original gives it. A position computed at
// run time is not checked. A world with no recording of a row takes its twin's (X and X_com01) by the row's name. A public event, or an
// invasion of the Taken, was recorded running in a few places only: elsewhere its rows stand at 0, and the same kind's that ran say how they move.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { BUNDLES, POSITIONS } from "../tools/strike-gen/recorded_positions.mjs";
import { worldOrders } from "./ordered_rows.mjs";

const SCRIPTS = fileURLToPath(new URL("../../../ps4/scripts/56578", import.meta.url));

// "world:row position" the recordings do not give, and why it is still ordered
const LEFT_OUT = {
  "the Hive reveal shows the dome opening, but only the other three boss fights recorded its open position": [
    "arena_champion:hive_dome 1",
  ],
  "Crota's End is being changed on its own branch": [
    "moon_raid_1:dark_lens.o_lens_attack 1", "moon_raid_1:dark_lens.o_lens_skybox 1",
  ],
  "the recorded run never saved this Conflux; the same class's row beside it is recorded at 0.5": [
    "venus_raid_1:venus_raid_defense_center.o_vex_block 0.5", "venus_raid_1:venus_raid_defense_left.o_vex_block 0.5",
  ],
  "the recorded run never refilled this well; the same class's row in the other room is recorded at 0.1": [
    "venus_raid_1:venus_raid_pit_p1.o_well 0.1",
  ],
  "the recorded party never opened the maze's hidden room": [
    "raid_epiphany:chamber_phase.no_secret_door 1", "raid_epiphany:chamber_phase.no_chest_door_a 1",
  ],
  "the recorded party never opened the Transept's secret room; the rods and platforms beside these are recorded at 1": [
    "o_secret_ram_rod", "o_secret_door", ...[0, 1, 2, 3, 4, 5].map((n) => `o_secret_platform[${n}]`),
  ].map((name) => `raid_epiphany:${name} 1`),
  "nor took the Relic in it; the same object's rows in the Hall of Souls are recorded at 0.1 while somebody has theirs": [
    "raid_epiphany:slam_dunk.o_receptacle_start[0] 0.1",
  ],
  "nor lit a rune of its tablet; the first rune of the same kind of tablet at the Ogre is recorded at 1":
    [0, 1, 2, 3, 4, 5].map((n) => `raid_epiphany:dark_artifact_scoreboard.o_rune[${n}] 1`),
  "the recorded party lit only the first rune, and that one is recorded at 1": [1, 2, 3, 4, 5].map((n) => `raid_epiphany:ogre_boss_phase.dark_artifact.o_rune[${n}] 1`),
  "how the pool looks while it stands is ours; the recording gives only the order that ends it": ["raid_epiphany:boss_pool.o_ultra_ogre_poison 1"],
  "nobody lost this relic in the recordings; the same class's rows beside it are recorded at 0.1 while a lost one is away": [
    "first_door_locks[0]", "second_door_locks[1]", "third_door_locks[1]", "third_door_locks[2]",
  ].map((n) => `mission_deja:${n}.interact_object 0.1`),
  "the recordings do not show this lure leave; the same object's row beside it is recorded at 1 as it does": [
    "mission_darksnow:specops_base_lures.o_lure_second 1",
  ],
  "both Relics of the first statue went in at the same moment; 0.5 with one of them in it is recorded at the others": [
    "raid_epiphany:epiphany_statue_lock[0].o_receptacle_end 0.5",
  ],
};

const hex = (bundle) => `0x${(bundle >>> 0).toString(16).padStart(8, "0")}`;
const values = (bundle, name) => {
  const rows = POSITIONS[bundle];
  return Object.entries(rows ?? {}).find(([, names]) => names.split(" ").includes(name))?.[0].split(",").map(Number);
};

// the Taken or non-Taken twin of a world has the same door names
const twin = (world) => (world.endsWith("_com01") ? world.slice(0, -6) : `${world}_com01`);
const twinValues = (world, name) => {
  const found = (BUNDLES[twin(world)]?.split(" ") ?? []).map((b) => values(b, name)).filter(Boolean);
  return found.length ? [...new Set(found.flat())] : undefined;
};

// a public event's row without its place, its variation and its number: "pf_event_countdown o_warsat_cover"
const eventRow = (name) => (/^(?:mini_)?taken_invasion_.*(taken_area_fx_object)$/.exec(name) ?? /^(pf_event_(?:countdown|dropship_multipoint|tank_drop|vex_block))\w*\[\d+\]\.(?:.*\.)?(\w+)(?:\[\d+\])?$/.exec(name))?.slice(1).join(" ");
const eventValues = new Map();
for (const [at, names] of Object.values(POSITIONS).flatMap((rows) => Object.entries(rows))) {
  for (const row of names.split(" ").map(eventRow).filter(Boolean)) eventValues.set(row, [...(eventValues.get(row) ?? []), ...at.split(",").map(Number)]);
}

test("no script orders a recorded row to a position no recording of the original gives it", () => {
  const excused = new Set(Object.values(LEFT_OUT).flat()), seen = new Set(), wrong = [];
  let checked = 0;
  for (const world of readdirSync(SCRIPTS)) {
    if (!existsSync(join(SCRIPTS, world, "es"))) continue;
    for (const order of worldOrders(SCRIPTS, world).flatMap((v) => v.orders)) {
      // a mission file's row is its phase's, or else the activity bundle's own; a script file may name no bundle itself, and
      // then a name that only one bundle records is that row
      const found = [order.name, order.plain].filter(Boolean).flatMap((name) => {
        const own = values(hex(order.bundle ?? 0), name);
        const others = (BUNDLES[world]?.split(" ") ?? []).map((b) => values(b, name)).filter(Boolean);
        return own ? [{ name, at: own }] : name === order.name && others.length === 1 ? [{ name, at: others[0] }] : [];
      })[0] ?? [order.name, order.plain].filter(Boolean).flatMap((name) => {
        const at = twinValues(world, name);
        return at ? [{ name, at }] : [];
      })[0];
      if (!found || order.position === undefined) continue;
      checked++;
      if ([...found.at, ...(eventValues.get(eventRow(found.name)) ?? [])].some((v) => Math.abs(v - order.position) <= 0.011)) continue;
      const key = `${world}:${found.name} ${order.position}`;
      if (excused.has(key)) seen.add(key);
      else wrong.push(`${key} (recorded ${found.at}) in ${order.file.slice(SCRIPTS.length + 1)} ${order.method}`);
    }
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual([...excused].filter((k) => !seen.has(k)), [], "left-out entries that no script orders any more");
  assert.ok(checked > 850, `only ${checked} orders were read`);
});

// the case that stopped a player: walls that 1 raises
test("the Undying Mind's four walls are recorded at 0 only", () => {
  for (const name of ["o_door_x1", "o_door_x2", "o_door_y1", "o_door_y2"]) assert.deepEqual(values("0x66dc83e1", name), [0]);
  assert.match(readFileSync(join(SCRIPTS, "mars_portal_3/es/mars_portal_3/mars_portal_3/enc_uppergarden_portal3.es"), "utf8"), /o_door_x1\.create\(\)/);
});

// The level 28 Hive film shows the motion, not a device value. Check the inference
// against all three recorded openings and keep it confined to the same reveal step.
test("the Hive dome opens only at the level 28 reveal, like the three recorded domes", () => {
  const variants = worldOrders(SCRIPTS, "arena_champion");
  for (const faction of ["cabal", "fallen", "vex", "hive"]) {
    const name = faction + "_dome";
    const openings = variants.flatMap(({ variant, orders }) =>
      orders.filter(o => o.name === name && o.position === 1).map(o => ({ variant, ...o })));
    assert.deepEqual(openings.map(o => [o.variant, o.method, o.phases]), [["arena_champion", "open_hatch", [2]]], name);
    const recorded = values(hex(openings[0].bundle), name);
    assert.deepEqual(recorded, faction === "hive" ? [0] : [0, 1], name);
  }
});
