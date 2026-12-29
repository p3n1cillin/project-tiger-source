// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// The Shadow Thief (strike_vampire and strike_oyster), offline: the strike ends with Taniks, whoever else still stands.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const noBuild = findBullshcript() ? false : "no built BullShcript checkout";

const open = async (world, phase, bundle) => {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world, process.env));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const session = await ActivitySession.create({ activity: world, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: phase, scripts });
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
  const bodies = new Map();
  const done = [];
  const take = (out) => {
    for (const m of out) {
      if (m.type === "activity_complete") done.push(m);
      for (const c of m.type === "rows" ? m.changes : []) {
        const row = c.kind === "squad" && c.item.bundle >>> 0 === bundle && rows.find((r) => r.bundle === bundle && r.typeIndex === c.item.typeIndex);
        if (row) bodies.set(row.name, c.state.bodies ?? 0);
      }
    }
  };
  const tell = (type, name, more) => {
    const r = rows.find((x) => x.name === name && x.bundle === bundle) ?? rows.find((x) => x.name.endsWith(name));
    take(session.handle({ type, bundle: r.bundle, type_index: r.typeIndex, ...more }));
  };
  const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
  const stand = (n) => tell("squad_alive", n, { count: bodies.get(n) });
  const kill = (n) => {
    stand(n);
    wait(2);
    tell("squad_tally", n, { tally: [bodies.get(n)] });
    tell("squad_alive", n, { count: 0 });
    wait(6);
  };
  const here = () => [...bodies].filter(([, n]) => n > 0).map(([name]) => name);
  const fall = (member, squad) => { // a named member falls: his squad reported, then his death edge
    kill(squad);
    const o = session.runtime.objects.find((x) => x.path?.endsWith(member));
    take(session.handle({ bundle: o.row.bundle, flag7: true, flag8: false, type: "actor_bound", type_index: o.row.typeIndex }));
    wait(8);
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  wait(20);
  return { done, fall, here, stand, tell, wait };
};

for (const [world, bundle] of [["strike_vampire", 0x9f24395b], ["strike_oyster", 0xf35bc347]]) {
  describe(`The Shadow Thief (${world}): Taniks`, { skip: noBuild || (bundlesPathFor(world, process.env) ? false : "no content export (set D1_BUNDLES_DIR)") }, () => {
    it("his death ends the strike, with his guards standing", async () => {
      const s = await open(world, 6, bundle);
      s.tell("trigger", "pt_boss_trigger");
      s.wait(5);
      assert.deepEqual(s.here().filter((n) => /^sq_boss/.test(n)), ["sq_boss_final"], "he comes alone");
      s.stand("sq_boss_final");
      s.wait(65);
      const first = s.here();
      assert.ok(first.includes("sq_boss_right_vandal[0]"), "the right side, 49 s in at the latest");
      assert.ok(!first.includes("sq_boss_left_capt"), "the left side not yet");
      for (const n of first) s.stand(n);
      s.wait(170);
      assert.ok(s.here().includes("sq_boss_left_capt"), "then the left side");
      assert.equal(s.done.length, 0, "not while he stands");
      s.fall("sq_boss_final__boss", "sq_boss_final");
      s.wait(30);
      assert.equal(s.done.length, 1, "the strike is complete");
    });

    it("he is in the depot during the chase and gets away on the recorded clock", async () => {
      const s = await open(world, 5, bundle);
      assert.ok(s.here().includes("sq_boss_tank"), "from the start");
      s.stand("sq_boss_tank");
      s.wait(60);
      assert.ok(s.here().includes("sq_chase_shanks"));
      s.wait(25);
      assert.ok(!s.here().includes("sq_boss_tank"), "gone 96 s after he came");
    });
  });
}
