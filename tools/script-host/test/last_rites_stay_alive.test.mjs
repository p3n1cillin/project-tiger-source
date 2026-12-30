// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Last Rites (mission_souvenir), offline: "stay alive" ends after a while, with some of the Taken still standing.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLD = "mission_souvenir";
const TOMB = 0x04c4619a;
const content = bundlesPathFor(WORLD, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# Last Rites' last fight skipped: ${skip}`);

describe("Last Rites: stay alive (replay, assist off)", { skip }, () => {
  const open = async (phase) => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(content);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, WORLD)), bundles);
    const session = await ActivitySession.create({ activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: phase, scripts });
    const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
    const tomb = rows.filter((r) => r.bundle === TOMB);
    const bodies = new Map();
    const done = [];
    const logs = [];
    const take = (out) => {
      for (const m of out) {
        if (m.type === "activity_complete") done.push(m);
        if (m.type === "log") logs.push(m.text);
        for (const c of m.type === "rows" ? m.changes : []) {
          const row = c.kind === "squad" && c.item.bundle >>> 0 === TOMB && tomb.find((r) => r.typeIndex === c.item.typeIndex);
          if (row) bodies.set(row.name, c.state.bodies ?? 0);
        }
      }
    };
    const tell = (type, r, more) => take(session.handle({ type, bundle: r.bundle, type_index: r.typeIndex, ...more }));
    const of = (name) => tomb.find((r) => r.name === name);
    const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
    const stand = (n) => tell("squad_alive", of(n), { count: bodies.get(n) });
    const kill = (n, seconds = 6) => {
      stand(n);
      wait(1);
      tell("squad_tally", of(n), { tally: [bodies.get(n)] });
      tell("squad_alive", of(n), { count: 0 });
      wait(seconds);
    };
    const up = (n) => (bodies.get(n) ?? 0) > 0;
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    wait(20);
    return { bodies, kill, logs, stand, tell: (type, n) => tell(type, of(n)), wait, wipe: () => take(session.handle({ type: "hard_wipe" })) };
  };

  const said = (s, what) => s.logs.some((l) => l.includes("survive_taken_objective._player_objective") && l.endsWith(`player objective ${what}`));
  const up = (s) => [...s.bodies].filter(([n, count]) => count > 0 && /^(taken|ultra)_/.test(n)).map(([n]) => n);

  it("ends on the original's clock with Taken still standing, then come the two big ones, and then everybody is gone", async () => {
    const s = await open(4);
    assert.ok(up(s).includes("taken_bottom_squad"), "the first Taken have come");
    for (const n of up(s)) s.stand(n);
    s.wait(115);
    assert.ok(!said(s, "complete"), "not after 115 s");
    assert.ok(up(s).includes("taken_right_back_squad") && !up(s).includes("ultra_ogre_squad"), up(s).join(" "));
    s.wait(12);
    assert.ok(said(s, "complete"), "after 127 s");
    assert.ok(up(s).includes("ultra_ogre_squad") && up(s).includes("ultra_centurion_squad"), up(s).join(" "));
    s.wait(35);
    assert.deepEqual(up(s), [], "whoever was left is gone");
    s.wait(60);
    assert.deepEqual(up(s), [], "and no more come");
  });

  it("starts no clock while the game reports nobody", async () => {
    const s = await open(4);
    s.wait(300);
    assert.ok(!said(s, "complete"));
  });

  it("a side group that has fallen comes back", async () => {
    const s = await open(4);
    for (const n of up(s)) s.stand(n);
    s.wait(26);
    const before = s.bodies.get("taken_left_squad");
    s.kill("taken_left_squad", 12);
    assert.ok(s.bodies.get("taken_left_squad") > before, `${before} -> ${s.bodies.get("taken_left_squad")}`);
  });
});
