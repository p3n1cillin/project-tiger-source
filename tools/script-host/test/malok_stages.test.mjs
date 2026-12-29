// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Blighted Chalice (strike_kingpin), offline: more Taken come twice as Malok's health falls, and nothing waits on them.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const malok = bundlesPathFor("strike_kingpin", process.env);
const noMalok = !findBullshcript() ? "no built BullShcript checkout" : !malok ? "no content export (set D1_BUNDLES_DIR)" : false;
if (noMalok) console.log(`# Malok's two stages skipped: ${noMalok}`);
describe("Blighted Chalice: more Taken come twice as Malok weakens (replay, assist off)", { skip: noMalok }, () => {
  const open = async () => {
    const w = "strike_kingpin";
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(malok);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, w)), bundles);
    const session = await ActivitySession.create({ activity: w, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 6, scripts });
    const rows = bundles.bundles.find((b) => b.bundle >>> 0 === 0x41a5545b).rows.map((r) => ({ ...r, bundle: 0x41a5545b }));
    const bodies = new Map();
    const done = [];
    const take = (out) => {
      for (const m of out) {
        if (m.type === "activity_complete") done.push(m);
        if (m.type !== "rows") continue;
        for (const c of m.changes) {
          const row = rows.find((r) => r.bundle === c.item.bundle && r.typeIndex === c.item.typeIndex);
          if (c.kind === "squad" && row) bodies.set(row.name, c.state.bodies ?? 0);
        }
      }
    };
    const tell = (type, name, more) => {
      const r = rows.find((x) => x.name === name);
      take(session.handle({ type, bundle: r.bundle, type_index: r.typeIndex, ...more }));
    };
    const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
    const kill = (n) => {
      tell("squad_alive", n, { count: bodies.get(n) });
      wait(2);
      tell("squad_tally", n, { tally: [bodies.get(n)] });
      tell("squad_alive", n, { count: 0 });
      wait(6);
    };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    wait(20);
    for (const n of ["sq_worshipers", "sq_boss_skivers"]) {
      assert.ok(bodies.get(n) > 0, `${n} has come`);
      kill(n);
      wait(20);
    }
    assert.ok(bodies.get("sq_kingpin_boss") > 0, "Malok has come");
    tell("squad_alive", "sq_kingpin_boss", { count: 1 });
    wait(3);
    const health = (fraction) => { tell("actor_health", "sq_kingpin_boss__knight", { fraction }); wait(3); };
    return { bodies, done, health, kill, wait };
  };
  const stage2 = [0, 1, 2].map((i) => `pf_miasma.sq_polyp_stage2[${i}]`);
  const stage3 = [0, 1, 2].map((i) => `pf_miasma.sq_polyp_stage3[${i}]`);

  it("one set at three quarters, the other at a third, and the strike ends with them standing", async () => {
    const { bodies, done, health, kill, wait } = await open();
    const up = (names) => names.every((n) => bodies.get(n) > 0);
    const none = (names) => names.every((n) => !bodies.get(n));
    assert.ok(none([...stage2, ...stage3]), "nobody before he is hurt");
    health(0.9);
    assert.ok(none([...stage2, ...stage3]), "nobody at 0.9");
    health(0.7);
    assert.ok(up(stage2) && none(stage3), "the first set at 0.7");
    health(0.3);
    assert.ok(up(stage3), "the second set at 0.3");
    kill("sq_kingpin_boss");
    wait(60);
    assert.equal(done.length, 1, "the strike is complete");
  });

  it("a Malok killed before the first step brings nobody", async () => {
    const { bodies, done, kill, wait } = await open();
    kill("sq_kingpin_boss");
    wait(60);
    assert.ok([...stage2, ...stage3].every((n) => !bodies.get(n)));
    assert.equal(done.length, 1, "the strike is complete");
  });

  it("he calls a pair of squads three times, 50 s apart, and nobody once he is dead", async () => {
    const { bodies, done, kill, wait } = await open();
    const calls = [0, 1, 2].map((i) => [`pf_miasma.sq_polyp_troll[${i}]`, `pf_miasma.sq_polyp_ripper[${i}]`]);
    const come = () => calls.filter((names) => names.every((n) => bodies.get(n) > 0)).length;
    assert.equal(come(), 0, "nobody at first");
    wait(55);
    assert.equal(come(), 1);
    wait(50);
    assert.equal(come(), 2);
    kill("sq_kingpin_boss");
    wait(60);
    assert.equal(come(), 2, "no third call");
    assert.equal(done.length, 1, "the strike is complete");
  });
});
