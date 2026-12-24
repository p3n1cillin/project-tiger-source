// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// No script of any world places or waits for a group the original never placed (never-placed.tsv, tools/strike-gen/recorded.mjs).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { NEVER_PLACED, dropNeverPlaced, neverPlacedIn } from "../tools/strike-gen/recorded.mjs";

const SCRIPTS = fileURLToPath(new URL("../../../ps4/scripts/56578/", import.meta.url));
const scripts = readdirSync(SCRIPTS, { recursive: true }).map(String).filter((f) => /\.(es|esp)$/.test(f))
  .map((f) => ({ f, file: path.join(SCRIPTS, f), text: readFileSync(path.join(SCRIPTS, f), "utf8").replace(/\r\n/g, "\n") }));

test("every script of every world leaves out the groups the original never placed", () => {
  const seen = new Set();
  for (const { f, file, text } of scripts) {
    assert.equal(dropNeverPlaced(file, text), text, `${f}: run the generators (a hand-kept script: apply dropNeverPlaced)`);
    const code = text.replace(/#.*$/gm, "");
    for (const name of neverPlacedIn(file, text)) {
      // nothing but the declaration names it
      const uses = code.split("\n").filter((l) => new RegExp(`\\b${name}(?![\\w[])`).test(l) && !/^(squad|static_array)\b/.test(l));
      assert.deepEqual(uses, [], `${f}: ${name}`);
      if (new RegExp(`^squad ${name}$`, "m").test(code)) seen.add(name);
    }
  }
  const unused = NEVER_PLACED.filter((r) => r.status === "out" && !seen.has(r.row.split(".").pop()));
  assert.deepEqual(unused.map((r) => `${r.world} ${r.row}`), [], "listed groups no script declares");
});

test("every listed group has a reason", () => {
  for (const r of NEVER_PLACED) assert.ok(["out", "kept"].includes(r.status) && r.reason && r.bundle, `${r.world} ${r.row}`);
});

test("a group is taken out of its list, placement, orders and wait, and a call left empty goes", () => {
  const out = NEVER_PLACED.find((r) => r.world === "venus_portal_1" && r.row.endsWith(".sq_objective01"));
  assert.ok(out);
  const file = path.join(SCRIPTS, "venus_portal_1", "es", "venus_portal_1", "venus_portal_1", "venus_portal_1_mission1.esp");
  const before = `# Phase 1, engineering_phase: x
venus_portal_1_squadwait cw_0
def carry_mark(sq):
    if sq == sq_objective01:
        cw_0.mark()
    pass
script main():
    sq_objective01.set_task("a")  # ours
    sq_objective01.place()
    fight([sq_objective01, sq_objective04])
    fight([sq_objective01])
        held = cw_0.observe(sq_objective01, "sq_objective01", false, "") or held
`;
  assert.equal(dropNeverPlaced(file, before), `# Phase 1, engineering_phase: x
def carry_mark(sq):
    pass
script main():
    fight([sq_objective04])
`);
});
