// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The project's own Crota's End scripts (ps4/scripts/56578/moon_raid_1): they
// compile on their own, their bundle names are the ones the content's group ids
// are the FNV-1 of, and, against the private content export, a made-up client and
// party (raid_client.mjs, moon_raid_1_parties.mjs) play them from the bridge to
// activity_complete, wipes included. The compile test needs only BullShcript;
// the replay skips without D1_BUNDLES_DIR (the content export), saying so.
//
// The world's binder (bundle "raid_common") is not in the folder: the script
// host writes it in memory from the content's rows (synthesiseLifetimeBinders).
// Offline: no emulator, no client, no player. Nothing here says
// the raid works in game.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, scriptsDirFromEnv, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const FOLDER = resolve(HERE, "../../../ps4/scripts/56578/moon_raid_1");

// The phase rows in the order the raid plays them.
const PHASES = [
  "raid1_hellmouth_descent_phase",
  "raid1_abyss_maze_phase",
  "raid1_lens_bridge_phase",
  "raid1_lens_hall_phase",
  "raid1_lens_council_phase",
  "raid1_lens_finale_phase",
];

// The encounter bundles and the group ids the content gives them (FNV-1 of the name).
const ENCOUNTERS = {
  raid1_abyss_maze: 0xf72adf7f,
  raid1_lens_bridge: 0x94b164df,
  raid1_lens_hall: 0xd60047f1,
  raid1_lens_council: 0x51d22aa9,
  raid1_lens_finale: 0xcbf226c5,
  moon_raid_1: 0xf8b8a075,
  raid_common: 0x24c67333,
};

const LIMIT_SECONDS = 3600;

const skipCompile = findBullshcript() ? false : "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)";
const bundlesFile = bundlesPathFor("moon_raid_1");
const skipReplay = skipCompile
  ? skipCompile
  : !bundlesFile
    ? "D1_BUNDLES_DIR is not set to the content export folder holding moon_raid_1.json"
    : false;
if (skipReplay) {
  console.log(`# moon_raid_1 replay skipped: ${skipReplay}`);
}

function sourceFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(path));
    else if (/\.(es|esp|esu|bs)$/.test(entry.name)) out.push(path);
  }
  return out;
}

describe("the Crota's End script folder", () => {
  it("carries the licence header in every script", () => {
    const files = sourceFiles(FOLDER);
    assert.ok(files.length >= 15, "the folder has its scripts");
    for (const path of files) {
      const head = readFileSync(path, "utf8").split("\n", 2);
      assert.match(head[0], /^# SPDX-FileCopyrightText: /, path);
      assert.equal(head[1], "# SPDX-License-Identifier: GPL-2.0-or-later", path);
    }
  });

  it("is what D1_SCRIPTS_DIR_FOR=moon_raid_1=<folder> names", () => {
    assert.equal(scriptsDirFromEnv({ D1_SCRIPTS_DIR_FOR: `moon_raid_1=${FOLDER}` }, "moon_raid_1"), FOLDER);
    assert.ok(existsSync(join(FOLDER, "es/moon_raid_1/moon_raid_1.es")));
  });

  it("compiles with no errors and starts activity moon_raid_1 with six phases in order", { skip: skipCompile }, async () => {
    const bs = await loadBullshcript();
    const scripts = ScriptSet.fromDir(bs.api, FOLDER);
    const activity = scripts.activity("moon_raid_1");
    assert.ok(activity, "a script starts moon_raid_1");
    assert.deepEqual(activity.phases.map((p) => p.name), PHASES);
    assert.equal(activity.missions.length, 6);
    const errors = [...scripts.errorsByPath].flatMap(([path, list]) => list.map((e) => `${path}:${e}`));
    assert.deepEqual(errors, []);
    for (const [name, group] of Object.entries(ENCOUNTERS)) {
      assert.equal(bs.api.fnv1(name) >>> 0, group, `${name} is fnv1 of its bundle's group id`);
    }
  });
});

describe("the Crota's End replay on the content export", { skip: skipReplay }, () => {
  it("binds to the content's rows, and only the world's group needs a binder", async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesFile);
    const { notes, scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
    assert.deepEqual(notes, ["synthesised a lifetime binder for bundle 0x24c67333"]);
    const session = await ActivitySession.create({
      activity: "moon_raid_1", bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts,
    });
    const loaded = session.loaded();
    assert.equal(loaded.stand_in, false, "on the content's own rows");
    assert.deepEqual(loaded.compile_errors, []);
    const messages = [...session.handle({ type: "start" }), ...session.handle({ key: "0", type: "player_spawned" })];
    assert.deepEqual(messages.find((m) => m.type === "ready").unresolved, [], "every member binds to a row of the content");
  });

  // The party is lost once where a totem is left alone, and once more by the end of Ir Yut's song.
  // The Hellmouth and the Abyss are not played here: the party begins at the bridge.
  it("is played from the bridge to its end by a made-up party, through two wipes", async () => {
    const { World } = await import("./raid_client.mjs");
    const P = await import("./moon_raid_1_parties.mjs");
    const w = new World({ activity: "moon_raid_1", file: bundlesFile, seed: 1 });
    const stats = {};
    const parts = [P.bridge({ leave: 1 }), P.hall(), P.council({ slow: 1, stats }), P.crota({ stats })];
    const phases = [];
    const party = (world) => {
      if (world.phase !== phases.at(-1)) phases.push(world.phase);
      for (const part of parts) part(world);
    };
    await w.start(PHASES.indexOf("raid1_lens_bridge_phase"));
    await w.run(LIMIT_SECONDS, party, (world) => world.complete || world.errors.length > 0 || world.wiped > 9);
    assert.deepEqual(w.errors, [], "no script thread failed");
    assert.ok(w.complete, `activity_complete (phase ${w.phase}, ${w.wiped} wipes, at ${w.now / 10} s)`);
    assert.deepEqual(phases, PHASES.slice(2), "the four phases from the bridge on, once each, in order");
    assert.deepEqual([w.wiped, stats.songs], [2, 1], "the totem's wipe and the song's");
    assert.ok(stats.shot >= 1, "the Oversoul was called when somebody fell, and shot down");
    const line = (what, text, from = 0) => w.lines.findIndex((l, i) => i >= from && l.includes(` ${what} `) && l.includes(text));
    const stands = line("specops_lens_bridge.o_bridge6", "DEV 1.00");
    const falls = line("specops_lens_bridge.o_bridge6", "DEV 0.00", stands);
    assert.ok(stands > 0 && falls > stands, `the bridge stands, and falls again when the Gatekeeper is dead (${stands}, ${falls})`);
  });
});
