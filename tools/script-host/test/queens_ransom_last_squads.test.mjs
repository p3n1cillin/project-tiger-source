// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The last squads of the tower in Queen's Ransom (mission_traitor, bundle 0x8a595800): the mid platform's cloud, the captain's squads and
// the bottom shanks come in Skolas' fight in the capture's order, and nothing waits for them. Offline on the content export; skips without
// D1_BUNDLES_DIR or a built BullShcript. Nothing here says they are seen in game.
import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { clientReporter } from "../tools/test-support/client_reports.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578/mission_traitor");
const TOWER = 0x8a595800;
const LAST = ["cloud_mid_squad", "sq_cap_reinf01", "sq_captain", "sq_cap_vandals", "sq_shanks_btm"];
const bundlesFile = bundlesPathFor("mission_traitor", process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesFile ? "no content export (set D1_BUNDLES_DIR)" : false;

// Plays Skolas' fight for `seconds`. The client reports every squad but the last ones; Skolas falls `fall` s after he is placed.
// `wipe`: a hard wipe at that second. Returns the first placement of each squad (after the wipe, if there is one) and the end of the activity.
async function play({ seconds, fall, wipe }) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesFile);
  const names = new Map(bundles.bundles.find((b) => b.bundle >>> 0 === TOWER).rows.map((r) => [`${r.typeId}:${r.typeIndex}`, r]));
  const session = await ActivitySession.create({
    activity: "mission_traitor", assist: { kinds: new Set(["ready"]), seconds: 20 }, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 4,
    scripts: synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, SCRIPTS), bundles).scripts,
  });
  const reporter = clientReporter(session, bundles, { fall, only: (row) => !LAST.includes(row.name) });
  const placed = new Map();
  let complete;
  const take = (out) => {
    for (const m of out) {
      if (m.type === "log") assert.doesNotMatch(m.text, /thread \S+ failed|is not a row/);
      if (m.type === "activity_complete") complete ??= session.runtime.now;
      for (const { item, kind, state } of m.type === "rows" ? m.changes : []) {
        if (item.bundle >>> 0 !== TOWER || kind !== "squad" || !(state.bodies > 0)) continue;
        const name = names.get(`1:${item.typeIndex}`).name;
        if (!placed.has(name)) placed.set(name, session.runtime.now);
      }
    }
    reporter.observe(out);
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  let wiped = false;
  for (let tick = 1; tick <= seconds * session.tickHz && complete === undefined; tick++) {
    take(session.handle({ now: tick, type: "tick" }));
    if (wipe !== undefined && !wiped && session.runtime.now >= wipe) {
      wiped = true;
      placed.clear();
      take(session.handle({ type: "hard_wipe" }));
    }
    if (!placed.has("low") && placed.has("sq_boss") && session.runtime.now >= placed.get("sq_boss") + fall) {
      placed.set("low", session.runtime.now);
      const boss = names.get([...names.keys()].find((k) => names.get(k).name === "sq_boss__ultra_captain"));
      take(session.handle({ bundle: TOWER, fraction: 0.04, type: "actor_health", type_index: boss.typeIndex }));
    }
  }
  placed.delete("low");
  return { placed, complete };
}

describe("the tower's last squads in Queen's Ransom", { skip }, () => {
  it("come after the mid shanks in the capture's order, the cloud with those shanks", async () => {
    const { placed } = await play({ fall: 1000, seconds: 120 });
    const at = LAST.map((n) => placed.get(n));
    assert.ok(at.every((t) => t !== undefined), `all come: ${JSON.stringify([...placed])}`);
    assert.equal(at[0], placed.get("sq_shanks_mid"));
    assert.ok(at[0] < at[1] && at[1] < at[2] && at[2] === at[3] && at[3] < at[4], `${at}`);
  });

  it("come again after a wipe", async () => {
    const { placed } = await play({ fall: 1000, seconds: 220, wipe: 100 });
    for (const name of LAST) assert.ok(placed.has(name), `${name} comes again`);
  });

  it("the mission ends with Skolas though the last ones are never reported", async () => {
    const { placed, complete } = await play({ fall: 100, seconds: 200 });
    assert.ok(LAST.every((n) => placed.has(n)));
    assert.ok(complete >= placed.get("sq_boss") + 100 && complete < placed.get("sq_boss") + 120, `it ends at ${complete}`);
  });

  it("none comes once he is taken", async () => {
    const { placed, complete } = await play({ fall: 40, seconds: 200 });
    assert.ok(complete !== undefined);
    for (const name of LAST.slice(1)) assert.ok(!placed.has(name) || placed.get(name) < placed.get("sq_boss") + 41, name);
    assert.ok(!placed.has("sq_shanks_btm"));
  });
});
