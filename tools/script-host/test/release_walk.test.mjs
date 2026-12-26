// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Every wait on an ordinary squad ends once the fight is idle, in every world's scripts (carry.mjs): a stuck or unreachable enemy
// must not hold a mission for ever. Bosses, tanks and named mini-bosses are never released. Text only: no export, no BullShcript.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { EXEMPT_WORLDS, NAMED_TARGETS, PURE_WAITS, bossName, loneSquad } from "../tools/strike-gen/carry.mjs";

const SCRIPTS = fileURLToPath(new URL("../../../ps4/scripts/56578", import.meta.url));
const scripts = readdirSync(SCRIPTS, { recursive: true }).map(String).filter((f) => /\.(es|esu|esp)$/.test(f))
  .map((f) => ({ f, world: f.split(/[\\/]/)[0], text: readFileSync(join(SCRIPTS, f), "utf8").replace(/\r\n/g, "\n") }));

test("every ordinary squad wait of every world has the idle release, and no boss has it", () => {
  const missing = [], wrong = [];
  let released = 0;
  for (const { f, world, text } of scripts) {
    for (const m of text.matchAll(/^ +(?:held = )?cw_\d+\.observe\([\w.[\]]+, "([^"]+)", (?:true|false|last_fight), "([^"]*)"\)/gm)) {
      const [, label, why] = m;
      const held = /^a (named )?boss/.test(why) || bossName(label.replace(/^\w+\./, "")) || NAMED_TARGETS[world]?.includes(label) || PURE_WAITS[world]?.includes(label);
      const has = text.includes(`.give_up(${JSON.stringify(label)}, `);
      if (!held && !has) missing.push(`${f}: ${label}`);
      if (held && has) wrong.push(`${f}: ${label}`);
      released += has;
    }
  }
  assert.deepEqual(missing, []);
  assert.deepEqual(wrong, [], "a boss, tank or named mini-boss is released");
  assert.ok(released > 3000, `found ${released}`);
});

// quest_paper's mission 5 has no wait instances at all (its one list wait is a plain count): left out, not covered
const NO_SHARED_WAIT = ["quest_paper/es/quest_paper/quest_paper/quest_paper_mission5.esp"];

// The last fight's one-member squads: released only while the game never reported them alive (give_up()'s third argument).
const noExport = !process.env.D1_BUNDLES_DIR && "D1_BUNDLES_DIR is not set to the content export folder";
test("a one-member squad of a last fight, reported alive, is held in every world", { skip: noExport }, () => {
  const wrong = [];
  let held = 0;
  for (const { f, world, text } of scripts) {
    for (const m of text.matchAll(/cw_(\d+)\.observe\([\w.[\]]+, "([^"]+)", (?:true|false|last_fight), "in the last fight/g)) {
      const call = new RegExp(`cw_${m[1]}\\.give_up\\("[^"]+", [\\w.[\\]]+, (\\w+)\\)`).exec(text);
      if (!call || !loneSquad(world, m[2])) continue;
      held++;
      if (call[1] === "false") wrong.push(`${f}: ${m[2]}`);
    }
  }
  assert.deepEqual(wrong, []);
  assert.ok(held > 0, "none found");
});



test("no script waits on a list of squads outside the shared wait", () => {
  const outside = scripts.filter(({ world, text }) => !EXEMPT_WORLDS.has(world) && !text.includes("def squad_gone(")
    && /(?:sleep_until\(.*\b(?:squads_dead|group_dead|arrays_dead)\(\[|^ +fight\(\[)/m.test(text));
  assert.deepEqual(outside.map((x) => x.f.replaceAll("\\", "/")).filter((f) => !NO_SHARED_WAIT.includes(f)), []);
});
