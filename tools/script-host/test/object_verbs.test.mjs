// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A world object is taken away with delete_object(). destroy(), delete() and remove() do nothing to one and say nothing: S.A.B.E.R.'s
// arcs never went out that way, and The Sunless Cell's transmat ring stayed.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");

it("no script takes an object away with a verb that does nothing", () => {
  const wrong = [];
  for (const file of readdirSync(SCRIPTS, { recursive: true }).filter((f) => /\.es[pu]?$/.test(f))) {
    const text = readFileSync(join(SCRIPTS, file), "utf8");
    const objects = new Set([...text.matchAll(/^object (\w+)/gm)].map((m) => m[1]));
    for (const [line, name, verb] of text.matchAll(/^[^#\n]*?\b(\w+)(?:\[[^\]\n]*\])?\.(destroy|delete|remove)\(\)/gm)) {
      if (verb !== "remove" || objects.has(name)) wrong.push(`${file}: ${line.trim()}`);
    }
  }
  assert.deepEqual(wrong, []);
});
