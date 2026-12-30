// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Eye of a Gate Lord: the boss is invincible as he comes, never longer than 14 s and never past his adds (40 s), also after a team wipe
// in the middle of it. Played with a stand-in client from the boss's phase on; the lab assist stands on the altar.
// Offline: nothing here says how it plays in game.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { clientReporter } from "../tools/test-support/client_reports.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "act_venus_m07_northern_tides";
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;

// The run's events: [second, what], what = "boss", "adds", "on" or "off" (the hop-on) or "done". `wipeAfter`: seconds after the first "on".
async function play({ wipeAfter, seconds = 400 } = {}) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(content);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
  const session = await ActivitySession.create({
    activity: WORLD, assist: { kinds: new Set(["trigger", "ready"]), seconds: 10 }, bs, bundles, emit: () => undefined,
    incidents: IncidentTable.load(), phaseIndex: 3, scripts,
  });
  const client = clientReporter(session, bundles, { fall: 40 });
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
  const typeId = { hopOn: 24, objectFilter: 33, squad: 1 };
  const events = [];
  const placed = new Map();
  let filter, now = 0;
  const say = (what) => events.push([now, what]);
  const take = (out) => {
    for (const m of out) {
      if (m.type === "activity_complete") say("done");
      for (const c of m.type === "rows" ? m.changes : []) {
        const name = rows.find((r) => r.bundle === c.item.bundle >>> 0 && r.typeId === typeId[c.kind] && r.typeIndex === c.item.typeIndex)?.name;
        if (name === "ho_invincible") say(c.state.filter ? "on" : "off");
        if (name === "of_boss") filter = c.state;
        if (!["sq_boss", "sq_boss_goblins01"].includes(name) || !(c.state.bodies > 0) || placed.get(name) === c.state.placedAt) continue;
        placed.set(name, c.state.placedAt);
        say(name === "sq_boss" ? "boss" : "adds");
      }
    }
    client.observe(out);
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  const hz = session.tickHz ?? 10;
  let wipeAt;
  for (let i = 1; i <= seconds * hz && !events.some((e) => e[1] === "done"); i++) {
    now = i / hz;
    take(session.handle({ now: i, type: "tick" }));
    const on = events.find((e) => e[1] === "on");
    if (wipeAfter !== undefined && on && wipeAt === undefined && now >= on[0] + wipeAfter) {
      wipeAt = now;
      take([...session.handle({ type: "hard_wipe" }), ...session.handle({ key: "0", type: "player_spawned" })]);
    }
  }
  return { at: (what) => events.filter((e) => e[1] === what).map((e) => e[0]), filter, wipeAt };
}

describe("the Gate Lord's entrance", { skip }, () => {
  it("he is invincible as he comes, for 14 s, before his adds", async () => {
    const run = await play();
    const [boss] = run.at("boss"), [adds] = run.at("adds"), on = run.at("on"), off = run.at("off").filter((t) => t > on[0]);
    assert.equal(on.length, 1, "once");
    assert.ok(on[0] <= boss, "before he stands");
    assert.ok(run.filter.predicates.length === 1, "on him and on nobody else");
    assert.equal(off.length, 1, "it ends once");
    assert.ok(off[0] - boss > 13 && off[0] - boss < 15 && off[0] <= adds, `it ends ${off[0] - boss} s after he comes`);
    assert.ok(run.at("done").length, "the mission ends");
  });

  it("after a team wipe in the middle of it, it ends as he comes again", async () => {
    const run = await play({ wipeAfter: 5 });
    const boss = run.at("boss").at(-1), off = run.at("off").at(-1);
    assert.equal(run.at("boss").length, 2, "he comes again");
    assert.ok(boss > run.wipeAt, "after the wipe");
    assert.ok(off > boss && off - boss < 15, `it ends ${off - boss} s after he comes again`);
    assert.ok(run.at("on").every((t) => t < off), "and does not come back");
    assert.ok(run.at("done").length, "the mission ends");
  });
});
