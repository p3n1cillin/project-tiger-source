// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Dreadnaught's three heavy caches (rows phase_touchdown_secure_breech.heavy_cache1..3 of the
// phase bundle 0x368a1501): the secure phase's script declares and creates them. The replay
// (D1_BUNDLES_DIR; skips without it) starts at the secure phase and reads the host's object
// reports: each cache is present. Offline: no emulator, no client, no player.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "mission_touchdown";
const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578", W);
const PHASE = 5; // phase_touchdown_secure_breech (the mission's fifth file)
const PHASE_BUNDLE = 0x368a1501;
const CACHES = [1, 2, 3];
const file = bundlesPathFor(W);

const phase = readFileSync(
  resolve(SCRIPTS, `es/${W}/${W}/${W}_mission${PHASE}.esp`),
  "utf8",
).replace(/\r/g, "");

describe("The Dreadnaught's three heavy caches", () => {
  it("the secure phase's script declares them and creates each as the phase starts", () => {
    for (const n of CACHES) assert.match(phase, new RegExp(`^object heavy_cache${n}$`, "m"));
    const main = phase.slice(phase.indexOf("script main():"));
    for (const n of CACHES) {
      const at = main.indexOf(`heavy_cache${n}.create()`);
      assert.ok(at >= 0, `heavy_cache${n} is created`);
      assert.ok(at < main.indexOf("eliminate_cabal.announce()"), `heavy_cache${n} as the phase starts`);
    }
  });

  it("each is a row of the phase bundle", { skip: !file && "D1_BUNDLES_DIR is not set" }, () => {
    const rows = readBundlesFile(file);
    for (const n of CACHES) {
      const row = rows.bundles
        .find((b) => (b.bundle >>> 0) === PHASE_BUNDLE)
        .rows.find((r) => r.name === `phase_touchdown_secure_breech.heavy_cache${n}`);
      assert.ok(row, `heavy_cache${n} is a row`);
      assert.equal(row.typeId, 4, "an object row");
    }
  });

  const skip = loadBullshcript() ? false : "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)";

  it(
    "the replay makes each of the three present at the secure phase",
    {
      skip:
        skip
        || (!file && `D1_BUNDLES_DIR is not set to the content export folder holding ${W}.json`),
    },
    async () => {
      const bs = await loadBullshcript();
      const bundles = readBundlesFile(file);
      const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, SCRIPTS), bundles);
      const s = await ActivitySession.create({
        activity: W,
        bs,
        bundles,
        scripts,
        phaseIndex: PHASE - 1,
        emit: () => undefined,
        incidents: IncidentTable.load(),
        assist: { kinds: new Set(["squad", "trigger", "interactable", "cinematic", "ready"]), seconds: 5 },
      });
      assert.equal(s.loaded().stand_in, false, "on the content's own rows");
      assert.deepEqual(s.loaded().compile_errors, []);
      const sent = [];
      const take = (out) => sent.push(...out);
      take(s.handle({ type: "start" }));
      take(s.handle({ key: "0", type: "player_spawned" }));
      const rows = bundles.bundles
        .flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })))
        .filter((r) => r.bundle === PHASE_BUNDLE && r.name.startsWith("phase_touchdown_secure_breech.heavy_cache"));
      let present = new Set();
      for (let tick = 1; tick <= 60 * s.tickHz && present.size < CACHES.length; tick++) {
        for (const m of s.handle({ now: tick, type: "tick" })) {
          sent.push(m);
          if (m.type !== "rows") continue;
          for (const c of m.changes) {
            const row = rows.find(
              (r) =>
                r.bundle === (c.item.bundle >>> 0) &&
                r.typeId === c.item.typeId &&
                r.typeIndex === c.item.typeIndex,
            );
            if (row && c.state?.present) present.add(row.name);
          }
        }
      }
      for (const n of CACHES) assert.ok(present.has(`phase_touchdown_secure_breech.heavy_cache${n}`), `heavy_cache${n} is present`);
      const logs = sent.filter((m) => m.type === "log").map((m) => m.text);
      for (const n of CACHES) assert.equal(logs.filter((t) => t.includes(`heavy_cache${n}:create() (no row)`)).length, 0, `heavy_cache${n} binds to its row`);
    },
  );
});
