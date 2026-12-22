// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Last Array's skiff, Hive ships and Ghost lines: the order in the committed scripts, and, against the private content
// export (D1_BUNDLES_DIR), that an offline replay with the lab assist places every ship, lowers every squad and starts every line.
// Offline: no emulator, no client. Nothing here says a ship flies or a line is heard in game.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "act_cosmo_m4_dome_c";
const FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578", W);
const text = (file) => readFileSync(join(FOLDER, "es", W, W, file), "utf8");
const enc = text("enc_dome_c_m4.es");
const lines = text("bundle_f9e600a7.es");

describe("The Last Array's ships and lines: script text", () => {
  it("lowers the landing squad from the skiff and each Hive wave from the third ship", () => {
    const drops = [...enc.matchAll(/drop_from\((sq_ds_\w+)__dropship, (sq_\w+)\)/g)].map((m) => [m[1], m[2]]);
    assert.deepEqual(drops.map(([, sq]) => sq), [
      "sq_fallen_landing01", "sq_hive_assault_thrall_first1", "sq_hive_assault_thrall_first2", "sq_hive_assault_heavy01a",
      "sq_hive_assault_trooper02a", "sq_hive_assault_trooper02b", "sq_hive_assault_heavy02a",
      "sq_hive_assault_trooper03a", "sq_hive_assault_trooper03b", "sq_hive_assault_trooper03c", "sq_hive_assault_heavy03a",
    ]);
    assert.ok(drops.slice(1).every(([ship]) => ship === "sq_ds_hive_assault01"));
    // the landing squad is never placed on the ground except by its fallback
    assert.equal(enc.match(/sq_fallen_landing01\.place\(\)/g).length, 1);
  });
  it("watches every lowered squad and places the ones the client never reports, before the shared wait would carry on", () => {
    for (const [, sq] of enc.matchAll(/drop_from\(sq_ds_\w+, (sq_\w+)\)/g)) {
      assert.match(enc, new RegExp(`drop_from\\(sq_ds_\\w+, ${sq}\\)\n {4}net_${sq}\\.wake\\(\\)`));
      const net = enc.slice(enc.indexOf(`script net_${sq}():`)).split("\n\n")[0];
      const cap = Number(net.match(new RegExp(`sleep_until_timeout\\(${sq}\\.was_reported_alive\\(\\), (\\d+)\\)`))[1]);
      assert.ok(cap < 60, `${sq}: under the 60 s carry-on`);
      assert.match(net, new RegExp(`if not ${sq}\\.was_reported_alive\\(\\):[^]*${sq}\\.remove\\(\\)[^]*sleep\\(1\\)[^]*${sq}\\.place\\(\\)`));
    }
  });
});

const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor(W) ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# ${W} ships and lines replay skipped: ${skip}`);

describe("The Last Array's ships and lines on the content export", { skip }, () => {
  it("places the four ship squads and starts every declared line by the end of the activity", async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesPathFor(W));
    const session = await ActivitySession.create({
      activity: W,
      assist: { kinds: new Set(["squad", "trigger", "interactable", "cinematic", "ready"]), seconds: 20 }, // ours
      bs,
      bundles,
      emit: () => undefined,
      incidents: IncidentTable.load(),
      phaseIndex: 0,
      scripts: synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles).scripts,
    });
    const out = [...session.handle({ type: "start" }), ...session.handle({ key: "0", type: "player_spawned" })];
    // on past the completion: the last lines start in the seconds after it
    for (let tick = 1, last = 900 * session.tickHz; tick <= last; tick++) {
      const got = session.handle({ now: tick, type: "tick" });
      out.push(...got);
      if (got.some((m) => m.type === "activity_complete")) last = tick + 60 * session.tickHz;
    }
    assert.ok(out.some((m) => m.type === "activity_complete"));

    const changed = new Set(out.filter((m) => m.type === "rows").flatMap((m) => m.changes).map((c) => `${c.item.bundle >>> 0}:${c.item.typeIndex}`));
    const key = (name) => {
      for (const b of bundles.bundles) {
        const r = b.rows.find((x) => x.name === name);
        if (r) return `${b.bundle >>> 0}:${r.typeIndex}`;
      }
      assert.fail(`a row ${name}`);
    };
    for (const n of ["fallen_landing01", "hive_assault01", "hive_assault02", "hive_assault03"]) assert.ok(changed.has(key(`sq_ds_${n}__dropship`)), `${n}: the ship is written`);
    const declared = [...lines.matchAll(/^sequence (\w+)$/gm)].map((m) => m[1]);
    assert.equal(declared.length, 19);
    for (const n of declared) assert.ok(changed.has(key(n)), `${n} is started`);
  });
});
