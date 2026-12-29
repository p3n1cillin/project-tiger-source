// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { applySizes, parseSizes, SIZES_TABLE } from "../src/squad_sizes.mjs";

const ON = { D1_SCRIPTS_SQUAD_SIZES: "1" };
const hangar = () => [{ bundle: 0x062dd95d, rows: [
  { typeId: 1, name: "sq_m0_fallen_1", cells: [1] },
  { typeId: 1, name: "sq_m0_fallen_2", cells: [1, 1] },
  { typeId: 1, name: "sq_m0_fallen_init", cells: [1, 1] },
  { typeId: 4, name: "sq_m0_fallen_1" },
] }];

test("a squad comes with the original's number of enemies, and only when asked for", () => {
  const off = hangar();
  assert.equal(applySizes(off, 1, {}), 0);
  assert.deepEqual(off, hangar());
  const on = hangar();
  assert.equal(applySizes(on, 1, ON), 2);
  assert.deepEqual(on[0].rows.map((r) => r.cells), [[3], [1, 2], [1, 1], undefined]); // as the live host sent the hangar's (note F46)
  assert.equal(applySizes(on, 1, ON), 2, "again: the same");
  assert.deepEqual(on[0].rows[0].cells, [3]);
  const other = [{ bundle: 0x062dd95d, rows: [{ typeId: 1, name: "sq_m0_fallen_2", cells: [1] }] }];
  assert.equal(applySizes(other, 1, ON), 0, "another shape keeps its own");
});

test("a bad line is refused", () => {
  assert.throws(() => parseSizes("0x1\tsq\t0"), /bad line/);
  assert.throws(() => parseSizes("0x1\tsq\t1,x"), /bad line/);
});

const dir = process.env.D1_BUNDLES_DIR;
test("every line names a squad of the content, with as many cells", { skip: !dir || !existsSync(dir) }, () => {
  const rows = new Map();
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    for (const tag of JSON.parse(readFileSync(join(dir, file), "utf8")).bundles ?? []) {
      for (const row of tag.rows) if (row.typeId === 1 && row.name) rows.set(`${tag.bundle >>> 0}:${row.name}`, row.cells);
    }
  }
  const table = parseSizes(readFileSync(SIZES_TABLE, "utf8"));
  assert.ok(table.size > 400, `${table.size}`);
  for (const [key, cells] of table) assert.equal(rows.get(key)?.length, cells.length, key);
});
