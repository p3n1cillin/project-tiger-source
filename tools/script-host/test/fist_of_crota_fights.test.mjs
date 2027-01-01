// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Fist of Crota (quest_bonzo_dlc01, activity 207), its first two fights: nobody stands there before his cue. Omnigul screams and then calls her
// Thrall; the Blade of Crota comes out of the ritual's cloud; the waves behind him come where the party gets to. The replays need the content
// export (D1_BUNDLES_DIR) and skip without it. Lab assist off: only messages a client sends. Offline, not seen in game.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "quest_bonzo_dlc01";
const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578", W);
const BLAST = 0xb94fb2d7;
const REFINERY = 0x478ee338;
const PREFAB = "ritual_spawn_of_crota_prefab";
const BLADE = `${PREFAB}.spawn_of_crota_squad`;
const ACOLYTES = `${PREFAB}.ritual_acolytes_squad`;
const CLOUD = `${PREFAB}.spawner_object`;
const THRALL = [1, 2, 3].flatMap((n) => ["t00", "t01", "t02"].map((t) => `hive_crota_thrall_spawn_${n}.${t}`));
const WAVES = ["sq_wave01", "sq_wave02", "sq_wave03", "sq_wave04", "sq_wave05"];

const file = bundlesPathFor(W, process.env);
const skip = !findBullshcript() ? "no built BullShcript checkout" : !file ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# skipped: ${skip}`);

// As hosted (ps4/profiles/full-game.env): a squad is down once the client's 0 has held for 3 s.
const counts = process.env.D1_AH_SCRIPTS_SQUAD_COUNTS;
before(() => { process.env.D1_AH_SCRIPTS_SQUAD_COUNTS = "1"; });
after(() => { if (counts === undefined) delete process.env.D1_AH_SCRIPTS_SQUAD_COUNTS; else process.env.D1_AH_SCRIPTS_SQUAD_COUNTS = counts; });

// The mission as a client sees it: when each squad first got bodies, which positions a device was given and when, when a sequence played.
async function mission() {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, SCRIPTS), bundles);
  const session = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts });
  const rows = new Map(bundles.bundles.filter((b) => [BLAST, REFINERY].includes(b.bundle >>> 0)).flatMap((b) => b.rows.map((r) => [`${b.bundle >>> 0}:${r.typeIndex}`, r])));
  const item = (bundle, name) => ({ bundle, type_index: [...rows].find(([k, r]) => k.startsWith(`${bundle}:`) && r.name === name)[1].typeIndex });
  const m = { bodies: new Map(), came: new Map(), positions: new Map(), played: new Map(), now: () => session.ticks / session.tickHz };
  const take = (out) => {
    for (const c of out.flatMap((o) => (o.type === "rows" ? o.changes : []))) {
      const name = rows.get(`${c.item.bundle >>> 0}:${c.item.typeIndex}`)?.name;
      if (!name) continue;
      if (c.kind === "squad") {
        m.bodies.set(name, c.state.bodies ?? 0);
        if (c.state.bodies > 0 && !m.came.has(name)) m.came.set(name, m.now());
      }
      if (c.kind === "object" && c.state.device) m.positions.set(name, [...(m.positions.get(name) ?? []), { is: Math.round(c.state.device.position * 100) / 100, at: m.now() }]);
      if (c.kind === "sequence" && c.state.playing && !m.played.has(name)) m.played.set(name, m.now());
    }
  };
  const tell = (msg) => take(session.handle(msg));
  m.wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) tell({ now: session.ticks + 1, type: "tick" }); };
  m.enter = (set) => tell({ type: "active_bundles", bundles: bundles.slices.find((s) => s.slice_set === set).bundles });
  m.cross = (bundle, name) => tell({ type: "trigger", ...item(bundle, name), key: "0" });
  m.inside = (name, count) => tell({ type: "player_monitor", ...item(REFINERY, name), count });
  m.count = (bundle, name, count) => tell({ type: "squad_alive", ...item(bundle, name), count });
  m.up = (names) => names.filter((n) => m.came.has(n));
  tell({ type: "start" });
  m.enter(16);
  tell({ key: "0", type: "player_spawned" });
  for (let i = 0; i < 40 && !m.came.has("sq_bonzo_blast_fallen01"); i++) m.wait(1); // the objective comes up first
  m.wait(1);
  return m;
}

describe("Fist of Crota's first two fights (replay, assist off)", { skip }, () => {
  it("as the mission begins, only the Fallen, the Hive that hold the ground and the ritual stand", async () => {
    const m = await mission();
    assert.deepEqual(m.up(["sq_bonzo_blast_fallen01", "hive_crota_thrall_spawn.t00", ACOLYTES]).length, 3);
    assert.deepEqual(m.up([...THRALL, BLADE, `${PREFAB}.wave_spawns_squad`, ...WAVES]), []);
    assert.equal(m.positions.get(CLOUD).at(-1).is, 0.1, "the cloud the Acolytes kneel around");
    m.wait(120);
    assert.deepEqual(m.up([...THRALL, BLADE, ...WAVES]), [], "and nothing comes by itself");
  });

  it("Omnigul is seen before she screams, her Thrall follow the scream, and she leaves as the party reaches their ground", async () => {
    const m = await mission();
    m.cross(BLAST, "pt_omnigul_start");
    m.wait(4);
    assert.equal(m.bodies.get("sq_omnigul"), 1);
    assert.equal(m.played.has("seq_sfx_omnigul_laugh"), false, "not in the moment she is made");
    m.wait(4);
    const scream = m.played.get("seq_sfx_omnigul_laugh");
    assert.ok(scream - m.came.get("sq_omnigul") >= 5.9, "her scream");
    assert.deepEqual(m.up(THRALL), []);
    m.wait(4);
    assert.deepEqual(m.up(THRALL), THRALL);
    assert.ok(Math.min(...THRALL.map((n) => m.came.get(n))) - scream >= 3.6, "after the scream");
    assert.equal(m.positions.get("hive_crota_thrall_spawn_1.o_fx").at(-1).is, 1, "out of the smoke");
    assert.equal(m.came.has("hive_crota_thrall_spawn_1.t00_x"), false);
    for (const n of THRALL) m.count(BLAST, n, 1);
    m.wait(1);
    for (const n of THRALL) m.count(BLAST, n, 0);
    m.wait(4);
    assert.ok(m.came.has("hive_crota_thrall_spawn_1.t00_x"), "the second ones, once the first are down");
    m.wait(30);
    assert.equal(m.bodies.get("sq_omnigul"), 1, "she watches");
    m.cross(BLAST, "pt_omnigul_leave");
    m.wait(1);
    assert.equal(m.bodies.get("sq_omnigul"), 0, "gone");
  });

  it("she also leaves for a party that is on that ground before she has called them", async () => {
    const m = await mission();
    m.cross(BLAST, "pt_omnigul_start");
    m.wait(9);
    m.cross(BLAST, "pt_omnigul_leave");
    m.wait(20);
    assert.ok(m.came.has("hive_crota_thrall_spawn_1.t00_x"));
    assert.equal(m.bodies.get("sq_omnigul"), 0);
  });

  it("the Blade of Crota comes out of the cloud when the three Acolytes have fallen", async () => {
    const m = await mission();
    m.enter(152);
    m.inside(`${PREFAB}._player_monitor`, 1);
    m.count(REFINERY, ACOLYTES, 3);
    m.wait(5);
    m.count(REFINERY, ACOLYTES, 1);
    m.wait(2);
    assert.equal(m.came.has(BLADE), false, "one still kneels");
    m.count(REFINERY, ACOLYTES, 0);
    m.wait(5);
    assert.deepEqual(m.up([BLADE, `${PREFAB}.wave_spawns_squad`]).length, 2);
    const burst = m.positions.get(CLOUD).find((p) => p.is === 0.5);
    assert.ok(burst.at < m.came.get(BLADE), "the cloud first");
  });

  it("he also comes to a party that leaves them alone", async () => {
    const m = await mission();
    m.enter(152);
    m.count(REFINERY, ACOLYTES, 3);
    m.wait(60);
    assert.equal(m.came.has(BLADE), false, "nobody has come in yet");
    m.inside(`${PREFAB}._player_monitor`, 1);
    m.wait(5);
    m.inside(`${PREFAB}._player_monitor`, 0);
    m.wait(12);
    assert.ok(m.came.has(BLADE));
  });

  it("the waves come at the places on the way, in the recorded order; a place that was missed is made up for at the next", async () => {
    const m = await mission();
    m.enter(152);
    m.wait(1);
    const at = (place) => { m.cross(REFINERY, place); m.wait(1); return m.up(WAVES).length; };
    assert.deepEqual(["pt_ramp_1", "pt_ramp_2", "pt_railyard", "pt_knights"].map(at), [1, 2, 4, 5]);
    const other = await mission();
    other.enter(152);
    other.wait(1);
    other.cross(REFINERY, "pt_ramp_2");
    other.wait(1);
    assert.deepEqual(other.up(WAVES), ["sq_wave01", "sq_wave02"]);
    other.cross(REFINERY, "pt_knights");
    other.wait(1);
    assert.deepEqual(other.up(WAVES), WAVES);
  });
});
