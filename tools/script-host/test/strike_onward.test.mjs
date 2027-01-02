// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// In a strike the group at the next spot comes when a player gets there, though one behind still stands (tools/strike-gen/onward.mjs), and
// Taniks Perfected orders every gate of the launch tubes: o_gate_blocker was never made and no recorded party got out. Text only; nothing
// here says it works in game.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { onward, strikeScripts } from "../tools/strike-gen/onward.mjs";

const SCRIPTS = new URL("../../../ps4/scripts/56578/", import.meta.url);

it("no group of a strike waits at a spot for the one before it to be dead", () => {
  const files = strikeScripts();
  assert.ok(files.length > 50);
  assert.deepEqual(files.filter((f) => onward(readFileSync(f, "utf8")) !== readFileSync(f, "utf8")), []);
});

it("the groups left behind are still waited on before the thread says it is done; a boss keeps his waves", () => {
  const body = "    fight([a])\n    sleep_until(pt_b.is_triggered())\n    fight([b])\n    x_done = true\n";
  const now = onward(`script sc_way():\n${body}`);
  assert.match(now, /place_group\(\[a\]\)\n.*\n {4}sleep_until\(pt_b\.is_triggered\(\)\)\n {4}fight\(\[b\]\)\n {4}sleep_until\(group_dead\(\[a\]\)\)\n {4}x_done = true/);
  assert.equal(onward(`script sc_boss():\n${body}`), `script sc_boss():\n${body}`);
});

it("both versions of the strike make and open the five gates of the launch tubes, the two exits with the tube's squads", () => {
  for (const w of ["strike_vampire", "strike_oyster"]) {
    const text = readFileSync(new URL(`${w}/es/${w}/${w}/${w}_mission1.esp`, SCRIPTS), "utf8");
    const [, gates] = /^script sc_exit_gates\(\):\n((?: {4}.*\n)+)/m.exec(text);
    for (const g of ["o_gate_intro", "o_gate_blocker", "o_gate_exit_screen", "o_gate_exit", "o_gate_exit_ketch"]) {
      assert.ok(text.includes(`${g}.create()`), `${w} ${g}`);
      assert.equal(text.split(`${g}.set_device_position(1)`).length, 2, `${w} ${g}`);
      assert.equal(gates.includes(`${g}.set`), /exit(_ketch)?$/.test(g), `${w} ${g}`);
    }
  }
});
