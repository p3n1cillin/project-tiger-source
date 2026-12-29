// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Pretender to the Throne (mission_rook), offline: Malok comes once the first group is dead, the other Taken come during his fight, and
// nothing waits on them.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "mission_rook";
const FOUNTS = 0xbdff5892;
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# Pretender to the Throne's groups skipped: ${skip}`);

const INITIAL = ["sq_initial1", "sq_initial2"];
const FIRST = ["sq_first[0]", "sq_first[1]"];
const SECOND = ["sq_second[0]", "sq_second[1]", ...[0, 1, 2, 3, 4].map((i) => `sq_snipers[${i}]`)];
const THIRD = ["sq_third[0]", "sq_third[1]"];

describe("Pretender to the Throne: the Taken come during Malok's fight (replay, assist off)", { skip }, () => {
  // The Founts' phase, up to Malok standing there.
  const open = async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(content);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
    const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 1, scripts });
    const rows = bundles.bundles.find((b) => b.bundle >>> 0 === FOUNTS).rows;
    const bodies = new Map();
    const done = [];
    const take = (out) => {
      for (const m of out) {
        if (m.type === "activity_complete") done.push(m);
        if (m.type !== "rows") continue;
        for (const c of m.changes) {
          const row = c.item.bundle >>> 0 === FOUNTS && rows.find((r) => r.typeIndex === c.item.typeIndex);
          if (c.kind === "squad" && row) bodies.set(row.name, c.state.bodies ?? 0);
        }
      }
    };
    const tell = (type, name, more) => take(session.handle({ type, bundle: FOUNTS, type_index: rows.find((r) => r.name === name).typeIndex, ...more }));
    const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
    const kill = (...names) => {
      for (const n of names) tell("squad_alive", n, { count: bodies.get(n) });
      wait(2);
      for (const n of names) {
        tell("squad_tally", n, { tally: [bodies.get(n)] });
        tell("squad_alive", n, { count: 0 });
      }
      wait(6);
    };
    const up = (names) => names.every((n) => bodies.get(n) > 0);
    const none = (names) => names.every((n) => !bodies.get(n));
    const health = (fraction) => { tell("actor_health", "sq_boss__knight", { fraction }); wait(3); };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    wait(5);
    tell("trigger", "pt_initial");
    wait(3);
    assert.ok(up(INITIAL), "the first group has come");
    assert.ok(none(["sq_boss", ...FIRST, ...SECOND, ...THIRD]), "and nobody else");
    kill(...INITIAL);
    wait(5);
    assert.ok(up(["sq_boss"]), "Malok comes once it is dead");
    assert.ok(none([...SECOND, ...THIRD]), "without the later groups");
    tell("squad_alive", "sq_boss", { count: 1 });
    wait(3);
    return { done, health, kill, none, up, wait };
  };

  it("one group with him, the next as his health falls, and he leaves with them standing", async () => {
    const { done, health, none, up, wait } = await open();
    assert.ok(up(FIRST) && none([...SECOND, ...THIRD]), "the first with him");
    health(0.8);
    assert.ok(none([...SECOND, ...THIRD]), "nobody at 0.8");
    health(0.6);
    assert.ok(up(SECOND) && none(THIRD), "the second at 0.6");
    health(0.2);
    assert.ok(up(THIRD), "the third at 0.2");
    health(0.04);
    wait(60);
    assert.equal(done.length, 1, "the mission is complete");
  });

  it("a group that is dead brings the next, whatever his health", async () => {
    const { kill, none, up } = await open();
    kill(...FIRST);
    assert.ok(up(SECOND) && none(THIRD), "the second");
    kill("sq_second[0]", "sq_second[1]");
    assert.ok(up(THIRD), "the third, with the snipers standing");
  });

  it("a Malok beaten at once brings nobody more", async () => {
    const { done, kill, none, wait } = await open();
    kill("sq_boss");
    wait(60);
    assert.ok(none(THIRD) && none(SECOND), "nobody comes after him");
    assert.equal(done.length, 1, "the mission is complete");
  });
});
