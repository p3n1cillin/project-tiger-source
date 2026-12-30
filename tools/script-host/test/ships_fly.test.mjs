// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A mission's ship flies in, lets its squads out and leaves (strike-gen/ships.mjs); one that is only placed hangs where it appears.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { SHIPS, flyShips } from "../tools/strike-gen/ships.mjs";

const SCRIPTS = fileURLToPath(new URL("../../../ps4/scripts/56578/", import.meta.url));

test("a placed ship and what it brings become one flight", () => {
  const rows = [];
  const enc = { member: (n) => rows.push(n), decl: (_t, n) => rows.push(n) };
  const out = flyShips(enc, 0x66bd8c9f, "script sc():\n    place_squads([sq_a, sq_cabal_drop_troops], [])\n    fight([sq_cabal_dropship, sq_b], [])\n");
  assert.match(out, /^script sc\(\):\n {4}place_squads\(\[sq_a\], \[\]\)\n {4}sc_fly_sq_cabal_dropship\.wake\(\)\n {4}place_squads\(\[sq_b\], \[\]\)\n {4}sleep_until\(squads_dead\(\[sq_cabal_dropship, sq_b\], \[\]\)\)\n/);
  const order = ["__pilot.place()", "_entry, 0)", "_entry, 3, true)", "drop_squad(sq_cabal_drop_troops)", "is_dropping()", "_exit, 2, false)", "__pilot.remove()"].map((s) => out.indexOf(s));
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? 0)), order.join(" "));
  assert.deepEqual(rows, ["sq_cabal_dropship__pilot", "_seq_cabal_dropship_entry", "_seq_cabal_dropship_exit"]);
  assert.equal(flyShips(enc, 1, "same"), "same");
});

test("no script also places a ship it flies, or what that ship brings", () => {
  const only = [];
  const flown = new Set();
  const lost = [];
  for (const file of fs.readdirSync(SCRIPTS, { recursive: true }).filter((f) => f.endsWith(".es"))) {
    const text = fs.readFileSync(path.join(SCRIPTS, file), "utf8");
    const id = /^@activity_bundle\((?:"(\w+)"|(0x\w+))\)/m.exec(text);
    for (const [bundle, ships] of Object.entries(SHIPS)) {
      if (id?.[2]?.slice(2) !== bundle && !Object.values(ships).some((s) => s.enter && text.includes(`\ncontrol_point_set ${s.enter[0]}\n`))) continue;
      for (const ship of Object.keys(ships)) {
        if (!text.includes(`script sc_fly_${ship}():`)) continue;
        flown.add(`${bundle} ${ship}`);
        // its flight goes to the last marker of each way and lets out what the table says, also where a script is written by hand
        const flight = text.split(`script sc_fly_${ship}():`)[1].split("\nscript ")[0];
        const { enter, exit, cargo } = ships[ship];
        const same = enter && exit && enter[0] === exit[0];
        for (const [way, last] of same ? [] : [enter, exit].filter(Boolean)) {
          const to = [...flight.matchAll(new RegExp(`(?:move|snap)_to\\(${way}, (\\d+)`, "g"))].map((m) => Number(m[1]));
          if (Math.max(-1, ...to) !== last) lost.push(`${path.basename(file)}: ${way} to ${Math.max(-1, ...to)}, not ${last}`);
        }
        for (const n of cargo) if (!flight.includes(`.drop_squad(${n})`)) lost.push(`${path.basename(file)}: ${ship} without ${n}`);
        for (const n of [ship, ...ships[ship].cargo]) {
          if (new RegExp(`(place_squads|fight)\\(\\[[^\\]]*\\b${n}\\b|^\\s*${n}\\.place\\(\\)`, "m").test(text)) only.push(`${path.basename(file)}: ${n}`);
        }
      }
    }
  }
  assert.deepEqual(only, []);
  assert.deepEqual(lost, []);
  assert.deepEqual(Object.entries(SHIPS).flatMap(([b, ships]) => Object.keys(ships).map((s) => `${b} ${s}`)).filter((s) => !flown.has(s)), []);
});
