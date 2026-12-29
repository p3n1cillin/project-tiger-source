// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// D1_SCRIPTS_SQUAD_SIZES=1: how many enemies come with a squad, where the original's number is known (squad-sizes.tsv). A squad's
// definition only lists, for each cell, the bodies it can be made of; its length went out as the number, mostly 1.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const SIZES_TABLE = fileURLToPath(new URL("../../../ps4/fixtures/56578/scripts/squad-sizes.tsv", import.meta.url));

export function parseSizes(text) {
  const out = new Map();
  for (const line of text.split(/\r?\n/)) {
    if (!/^0x/.test(line)) continue;
    const [bundle, squad, counts] = line.split("\t");
    const cells = (counts ?? "").split(",").map(Number);
    if (!squad || !counts || !cells.every((n) => Number.isInteger(n) && n >= 0 && n <= 16) || !cells.some(Boolean)) throw new Error(`squad sizes: bad line "${line}"`);
    out.set(`${Number(bundle) >>> 0}:${squad}`, cells);
  }
  return out;
}

let table;
// Puts the known numbers into the content's Squad rows; how many squads got one. A row of another shape keeps its own.
export function applySizes(bundles, squadType, env = process.env) {
  if (env.D1_SCRIPTS_SQUAD_SIZES !== "1") return 0;
  table ??= parseSizes(readFileSync(SIZES_TABLE, "utf8"));
  let n = 0;
  for (const tag of bundles) {
    for (const row of tag.rows ?? []) {
      const cells = row.typeId === squadType ? table.get(`${tag.bundle >>> 0}:${row.name}`) : undefined;
      if (cells?.length !== row.cells?.length || !cells) continue;
      row.cells = [...cells];
      n++;
    }
  }
  return n;
}
