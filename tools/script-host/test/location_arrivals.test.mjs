// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A "go to this area" step ends although the client never reports the area's trigger (src/location_arrivals.mjs). On the content export
// (D1_BUNDLES_DIR; skips without it). Offline: nothing here says how it plays in game.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ARRIVED_FOR } from "../src/location_arrivals.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : bundlesPathFor("strike_overlord") ? false : "no content export (set D1_BUNDLES_DIR)";
if (skip) console.log(`# location_arrivals skipped: ${skip}`);

// Shield Brothers, from the walk to the crux on: the second at which the next step begins, `report` the one at which the client reports.
async function walk({ report, wipe, area = 80, until = 120 } = {}) {
  const W = "strike_overlord";
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(W));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
  const s = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 4, scripts });
  let next;
  const send = (m) => { for (const o of s.handle(m)) if (o.type === "phase" && o.index === 5) next ??= s.now / s.tickHz; };
  const arrive = () => send({ type: "active_bundles", bundles: bundles.slices.find((x) => x.slice_set === area).bundles });
  send({ type: "start" });
  for (let now = 1; now <= until * s.tickHz && next === undefined; now += 1) {
    if (now === 10 * s.tickHz) arrive();
    if (now === report * s.tickHz) send({ type: "trigger", bundle: 0xdb5602f1, type_index: 31 });
    if (now === wipe * s.tickHz) { send({ type: "hard_wipe" }); arrive(); }
    send({ type: "tick", now });
  }
  return next;
}

describe("a step that ends in an area", { skip }, () => {
  it("ends when the client reports it", async () => {
    const at = await walk({ report: 15 });
    assert.ok(at >= 15 && at < 20, `${at}`);
  });
  it("ends some time after the arrival when the client says nothing, after a wipe too", async () => {
    const at = await walk();
    assert.ok(at >= 10 + ARRIVED_FOR && at < 20 + ARRIVED_FOR, `${at}`);
    const wiped = await walk({ wipe: 30 });
    assert.ok(wiped >= 30 + ARRIVED_FOR && wiped < 40 + ARRIVED_FOR, `${wiped}`);
  });
  it("goes on waiting while the party is somewhere else", async () => assert.equal(await walk({ area: 88 }), undefined));
  it("every area a trigger is bound to is one of its world's", async () => {
    const { api } = await loadBullshcript();
    const unknown = [];
    for (const world of readdirSync(SCRIPTS).filter((w) => existsSync(join(SCRIPTS, w, "es")) && bundlesPathFor(w))) {
      const regions = new Set(readBundlesFile(bundlesPathFor(world)).slices.map((x) => x.region_hash >>> 0));
      for (const f of readdirSync(join(SCRIPTS, world), { recursive: true }).map(String).filter((f) => /\.esp?$/.test(f))) {
        const text = readFileSync(join(SCRIPTS, world, f), "utf8");
        for (const [, name] of text.matchAll(/\.(?:bind_area|import_only_bind)\((\w+)\)/g)) {
          if (new RegExp(`^location ${name}$`, "m").test(text) && !regions.has(api.fnv1(name) >>> 0)) unknown.push(`${world} ${name}`);
        }
      }
    }
    assert.deepEqual(unknown, []);
  });
});
