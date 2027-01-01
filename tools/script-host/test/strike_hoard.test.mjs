// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Every strike with a boss chest of its own puts it out before it is complete (tools/strike-gen/hoard.mjs).
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { HOARDS, applyHoards } from "../tools/strike-gen/hoard.mjs";

const SCRIPTS = fileURLToPath(new URL("../../../ps4/scripts/56578", import.meta.url));
const read = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");

test("the last phase puts the chest out, then completes the strike", () => {
  for (const [world, bundle] of Object.entries(HOARDS)) {
    const dir = `${SCRIPTS}/${world}/es/${world}/${world}`;
    assert.ok(read(`${dir}/enc_hoard.es`).includes(`@activity_bundle(${bundle})\nobject o_boss_chest\n`), world);
    const using = readdirSync(dir).filter((f) => f !== "enc_hoard.es" && read(`${dir}/${f}`).includes("enc_hoard"));
    assert.equal(using.length, 1, world);
    const main = read(`${dir}/${using[0]}`).split("script main():")[1];
    assert.ok(main.startsWith("\n    enc_hoard.put_out()\n") && main.includes("\n    set_activity_complete()"), world);
  }
});

test("the bundles are the ones the host loads for the boss's area", () => {
  const rows = read(fileURLToPath(new URL("../../../ps4/fixtures/56578/worlds/bundles.tsv", import.meta.url))).split("\n").map((l) => l.split("\t"));
  for (const [world, bundle] of Object.entries(HOARDS)) assert.equal(rows.filter((r) => r[1] === bundle.toLowerCase()).length, 1, world);
});

test("a second run changes nothing", () => {
  const out = mkdtempSync(join(tmpdir(), "d1-hoard-"));
  try {
    cpSync(`${SCRIPTS}/strike_overlord`, `${out}/strike_overlord`, { recursive: true });
    applyHoards(out);
    for (const f of readdirSync(`${out}/strike_overlord/es/strike_overlord/strike_overlord`))
      assert.equal(read(`${out}/strike_overlord/es/strike_overlord/strike_overlord/${f}`), read(`${SCRIPTS}/strike_overlord/es/strike_overlord/strike_overlord/${f}`), f);
  } finally {
    rmSync(out, { recursive: true });
  }
});
