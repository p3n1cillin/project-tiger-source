// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Doors on a strike's way are created before they are written: a position written to a device that was never created
// does not open it. Static (no content export needed). Nothing here says a door opens in game.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const file = (world, name) => readFileSync(resolve(SCRIPTS, world, "es", world, world, name), "utf8");

const DOORS = [
  ["mars_portal_3_com01", "enc_uppergarden_portal3_com01.es", ["o_door_lowergarden", "o_door_hypogeum"]],
];

describe("strike doors", () => {
  it("mars_portal_3_com01 makes its x1 and y1 walls and never raises them", () => {
    const text = file("mars_portal_3_com01", "enc_uppergarden_portal3_com01.es");
    for (const wall of ["o_door_x1", "o_door_y1"]) {
      assert.ok(text.includes(`${wall}.create()`), `${wall} is created`);
      assert.ok(!text.includes(`${wall}.set_device_position(`), `${wall} is never ordered`);
    }
  });
  it("mars_portal_3_com01 makes the lower garden's barriers and never raises them: both exits are behind them", () => {
    const text = file("mars_portal_3_com01", "enc_lowergarden_portal3_com01.es");
    const scripts = [text, file("mars_portal_3_com01", "mars_portal_3_com01_mission1.esp")];
    for (const barrier of ["o_lowergarden_door", "d_original_door", "d_taken_door"]) {
      assert.ok(text.includes(`${barrier}.create()`), `${barrier} is created`);
      for (const t of scripts) assert.ok(!new RegExp(`${barrier}\\.(?:set|snap)_device_position\\(`).test(t), `${barrier} is never ordered`);
    }
  });
  it("mars_portal_3 keeps the root bundle's o_lowergarden_door standing, as recorded", () => {
    const root = readFileSync(resolve(SCRIPTS, "mars_portal_3", "es", "mars_portal_3", "mars_portal_3.es"), "utf8");
    const made = root.indexOf("o_lowergarden_door.create()");
    assert.ok(made >= 0, "o_lowergarden_door is created");
    assert.ok(root.indexOf("o_lowergarden_door.set_device_position(1)") > made, "o_lowergarden_door is set to 1: recordings of the original only ever see this row at 1 (created standing), never lowered");
  });
  it("strike_reliquary makes its crypt entrance open as the mission starts, as recorded", () => {
    assert.match(file("strike_reliquary", "enc_crypt_reliquary.es"), /def make_area\(\):\r?\n(    .*\r?\n)*    o_crypt_entrance_door\.create\(\)\r?\n    o_crypt_entrance_door\.set_device_position\(1\)/);
  });
  for (const world of ["venus_portal_2", "venus_portal_2_redux"]) {
    it(`${world} makes o_fallen_door as the mission starts and opens it`, () => {
      const root = readFileSync(resolve(SCRIPTS, world, "es", world, `${world}.es`), "utf8");
      assert.match(root, /def make_area\(\):\r?\n(    .*\r?\n)*    phase_\w+\.o_fallen_door\.create\(\)/);
      assert.ok(file(world, `${world}_mission4.esp`).includes("o_fallen_door.set_device_position(1)"));
    });
  }
  for (const [world, name, doors] of DOORS) {
    it(`${world} creates and opens ${doors.join(", ")}`, () => {
      const text = file(world, name);
      for (const door of doors) {
        const made = text.indexOf(`${door}.create()`);
        assert.ok(made >= 0 && text.indexOf(`${door}.set_device_position(1)`) > made, `${door} is created, then opened`);
      }
    });
  }
});
