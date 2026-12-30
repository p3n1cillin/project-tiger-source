// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Outbound Signal (mission_toaster), offline: the second Fallen group comes while the Taken ultra still stands, as recorded (tools/strike-gen/waves.tsv),
// the Cabal come once both are down, in either order (ours), and the defence still ends. Nothing here says how it plays in game.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const W = "mission_toaster";
const DECK = 0x14ea3af7;
const file = bundlesPathFor(W, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !file ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# Outbound Signal's Taken ultra skipped: ${skip}`);

const named = (stem, ...n) => n.map((i) => `${stem}${i}_squad`);
const ULTRA = "taken_ultra_squad";
const FIRST = named("wave1_fallen", 1, 2, 3);
const SECOND = named("wave1_fallen", 4, 5, 6);
const CABAL = named("wave2_cabal", 1, 3, 4);

describe("Outbound Signal: the second Fallen group comes with the Taken ultra still standing (replay, assist off)", { skip }, () => {
  const open = async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(file);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
    const session = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 3, scripts });
    const rows = bundles.bundles.find((b) => b.bundle >>> 0 === DECK).rows;
    const bodies = new Map();
    const done = [];
    const take = (out) => {
      for (const m of out) {
        if (m.type === "activity_complete") done.push(m);
        if (m.type !== "rows") continue;
        for (const c of m.changes) {
          const row = c.item.bundle >>> 0 === DECK && rows.find((r) => r.typeIndex === c.item.typeIndex);
          if (c.kind === "squad" && row) bodies.set(row.name, c.state.bodies ?? 0);
        }
      }
    };
    const tell = (type, name, more) => {
      take(session.handle({ type, bundle: DECK, type_index: rows.find((x) => x.name === name).typeIndex, ...more }));
    };
    const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
    const up = (names) => names.every((n) => bodies.get(n) > 0);
    const none = (names) => names.every((n) => !bodies.get(n));
    const meet = (names) => {
      for (const n of names) {
        assert.ok(up([n]), `${n} has come`);
        tell("squad_alive", n, { count: bodies.get(n) });
      }
      wait(2);
    };
    const kill = (names) => {
      meet(names);
      for (const n of names) {
        tell("squad_tally", n, { tally: [bodies.get(n)] });
        tell("squad_alive", n, { count: 0 });
      }
      wait(8);
    };
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    wait(20);
    kill([...named("guard", 1, 2, 7), ...named("intruder", 1, 2)]);
    wait(35); // the 30 s between the next two pairs
    kill(named("guard", 3, 4, 5, 6));
    meet([ULTRA]);
    assert.ok(up(FIRST) && none(SECOND), "the first Fallen group comes with the ultra, the second not yet");
    return { done, kill, none, up, wait };
  };
  const finish = ({ done, kill, wait }) => {
    kill(CABAL);
    kill([...named("wave2_cabal", 2, 5, 6), "wave3_hive1_squad", "wave3_hive1_summon_squad"]);
    kill(["wave3_hive2_squad"]);
    kill(["wave3_hive3_squad"]);
    wait(60);
    assert.equal(done.length, 1, "the mission is complete");
  };

  it("a party that leaves the ultra for last meets the second group, and the Cabal wait for the ultra", async () => {
    const run = await open();
    run.kill(FIRST);
    assert.ok(run.up(SECOND), "the second group has come with the ultra standing");
    run.kill(SECOND);
    run.wait(300);
    assert.ok(run.none(CABAL), "no Cabal while the ultra stands");
    run.kill([ULTRA]);
    assert.ok(run.up(CABAL), "the Cabal come once it is down");
    finish(run);
  });

  it("a party that kills the ultra first is not held up", async () => {
    const run = await open();
    run.kill([ULTRA]);
    assert.ok(run.none([...SECOND, ...CABAL]), "the first group still stands");
    run.kill(FIRST);
    run.kill(SECOND);
    assert.ok(run.up(CABAL), "the Cabal come");
    finish(run);
  });
});
