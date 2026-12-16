// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A static scan of the committed generated scripts (ps4/scripts/56578): no generator may bypass the arming pass
// (tools/strike-gen/arm.mjs). A wait on a declared player trigger needs an arm in the same file, and an objective class that
// binds a trigger must arm it in announce(). A wait on a polled predicate (`sleep_until(enc.f())`, `def f()` returns a
// trigger's is_triggered()) must be armed at the wait, whichever file of the world holds the def.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { armPolledWaits } from "../tools/strike-gen/arm.mjs";

const ROOT = fileURLToPath(new URL("../../../ps4/scripts/56578", import.meta.url));

function* scripts(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* scripts(p);
    else if (/\.(es|esp|esu)$/.test(e.name)) yield p;
  }
}

describe("generated scripts arm their player triggers", () => {
  it("every wait on a declared trigger, and every trigger objective's announce(), arms", () => {
    const bad = [];
    let files = 0;
    let waits = 0;
    let classes = 0;
    for (const file of scripts(ROOT)) {
      files++;
      const text = readFileSync(file, "utf8").replace(/\r/g, "");
      const rel = file.slice(ROOT.length + 1);
      const armed = new Set([...text.matchAll(/^\s*(\w+)\.reset\(\)/gm)].map((m) => m[1]));
      for (const [, name] of text.matchAll(/^player_trigger[ \t]+(\w+)/gm)) {
        const wait = new RegExp(`^\\s*sleep_until(?:_timeout)?\\(.*\\b${name}\\.is_triggered\\(\\)`, "m");
        if (!wait.test(text)) continue;
        waits++;
        if (!armed.has(name)) bad.push(`${rel}: waits on ${name} and never arms it`);
      }
      if (/^player_trigger[ \t]+_player_trigger\b/m.test(text) && /^def announce\(\):/m.test(text)) {
        classes++;
        const body = text.split(/^def announce\(\):\n/m)[1].split(/^def /m)[0];
        if (!/^\s+_player_trigger\.reset\(\)/m.test(body)) bad.push(`${rel}: announce() does not arm _player_trigger`);
      }
    }
    assert.ok(files > 100 && waits > 50 && classes > 10, `the scan saw the tree (${files} files, ${waits} waits, ${classes} classes)`);
    assert.deepEqual(bad, []);
  });

  it("every wait on a polled def that reads a trigger arms that trigger", () => {
    const bad = [];
    let armedWaits = 0;
    for (const world of readdirSync(ROOT, { withFileTypes: true }).filter((e) => e.isDirectory())) {
      const paths = [...scripts(join(ROOT, world.name))];
      const files = new Map();
      for (const file of paths) {
        const name = basename(file).replace(/\.[^.]+$/, "");
        if (!files.has(name)) files.set(name, readFileSync(file, "utf8").replace(/\r/g, ""));
      }
      for (const file of paths) {
        const text = readFileSync(file, "utf8").replace(/\r/g, "");
        const left = armPolledWaits(text, files);
        if (left !== text) bad.push(`${file.slice(ROOT.length + 1)}: a wait on a polled def leaves its trigger unarmed`);
        else if (/^\s+[\w.[\]]+\.pt_\w+\.reset\(\)\n\s+sleep_until/m.test(text)) armedWaits++;
      }
    }
    assert.ok(armedWaits >= 10, `the scan saw armed polled waits (${armedWaits})`);
    assert.deepEqual(bad, []);
  });
});
