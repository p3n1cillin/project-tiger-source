// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Court of Oryx (ps4/scripts/56578/ambient_hiveship, bundle 0xc0b675d3) played by a made-up client: a rune at each of
// its statues, every champion and pair, the three of the third tier, a fight that is not won, and a summoner who leaves.
// Offline only; skips without BullShcript and the content export.

import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { weekOf } from "../src/players.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const WORLD = "ambient_hiveship";
const COURT = 0xc0b675d3;
const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), `../../../ps4/scripts/56578/${WORLD}`);
// The identifiers of the statues' objects, and the rune each one takes (content).
const STATUES = { statue_a: [0xf27bd809, 342707701], statue_b: [0xf27bd80a, 342707700], statue_c: [0xf27bd80b, 342707703] };
const skip = !findBullshcript()
  ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)"
  : !bundlesPathFor(WORLD)
    ? `D1_BUNDLES_DIR is not set to the content export folder holding ${WORLD}.json`
    : false;
const KNOBS = ["CARRIERS", "ABILITIES", "NAMED_SQUADS", "SQUAD_LEAVES", "MEMBER_STATES", "SQUAD_CELLS", "SQUAD_COUNTS", "DEVICE_ROWS", "PLAYER_MONITOR"];

let shared;
async function load() {
  for (const k of KNOBS) process.env[`D1_AH_SCRIPTS_${k}`] = "1"; // as the full-game profile has them
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(WORLD));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, SCRIPTS), bundles);
  return { bs, bundles, scripts, rows: bundles.bundles.find((b) => b.bundle >>> 0 === COURT).rows };
}

// The Court and a client whose enemies come up, lose health and die; with `fierce` nobody does, and whoever `spared` names doesn't.
async function court({ seed = 1, fierce = false, spared = /^$/ } = {}) {
  const { bs, bundles, scripts, rows } = await (shared ??= load());
  const session = await ActivitySession.create({
    activity: WORLD, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts, seed,
  });
  assert.deepEqual(session.loaded().compile_errors, []);
  const w = { said: [], objective: undefined, clock: undefined, objectives: new Set(), orders: [], placed: [], here: new Map(), positions: new Map(), switches: new Map(), rows: rows.map((r) => r.name), now: 0 };
  const later = [];
  const lives = new Map();
  const seconds = () => w.now / session.tickHz;
  const at = (delay, message) => later.push([w.now + Math.round(delay * session.tickHz), { bundle: COURT, ...message }]);
  const change = ({ item, kind, state }) => {
    const name = rows[item.typeIndex]?.name;
    if (kind === "playerObjective" && state.state !== 0) {
      [w.objective, w.clock] = [state.state, state.countdown?.duration ?? w.clock];
      w.objectives.add(name);
      if (w.said.at(-1)?.[1] !== `objective ${state.state}`) w.said.push([seconds(), `objective ${state.state}`]);
    }
    if (kind === "object") w.here.set(name, state.present);
    if (kind === "device") w.positions.set(name, state.position);
    if (kind === "triggerGroup") w.switches.set(name, state.state);
    if (kind === "squad" && state.bodies > 0 && state.placedAt === w.now) w.placed.push({ name, at: seconds() });
    if (fierce) return;
    if (kind === "squad" && state.bodies > 0 && state.placedAt === w.now) {
      at(1, { type: "squad_alive", type_index: item.typeIndex, count: state.bodies });
      if (!/boss|spawner/.test(name)) at(12, { type: "squad_alive", type_index: item.typeIndex, count: 0 });
    }
    const script = state.commandScript;
    if (kind === "actor" && script?.atoms?.length && !w.orders.some((o) => o.name === name && o.cookie === script.cookie)) {
      w.orders.push({ name, cookie: script.cookie, at: seconds(), sequence: script.atoms[0].kind === 1 ? script.atoms[0].name >>> 0 : undefined });
    }
    const life = state.incarnation ?? 1;
    if (kind === "actor" && state.placed && lives.get(name) !== life && !/pilot/.test(name) && !spared.test(name)) {
      lives.set(name, life);
      at(1, { type: "actor_state", type_index: item.typeIndex, generation: life, cookie: 0, pc: 0, failed: false });
      const lasts = /boss_squad|ultra/.test(name) ? 60 : 20;
      for (const [part, fraction] of [[0.05, 1], [0.4, 0.6], [0.7, 0.3], [1, 0]]) at(1 + part * lasts, { type: "actor_health", type_index: item.typeIndex, fraction });
    }
  };
  const take = (messages) => {
    for (const m of messages) {
      assert.notEqual(m.type, "error", m.text);
      if (m.type === "log") assert.ok(!m.missing && !/attempt to/i.test(m.text), m.text);
      if (m.type === "ready") assert.deepEqual(m.unresolved, []);
      if (["announce", "takes_part", "spend", "reward"].includes(m.type)) w.said.push([seconds(), m.type, m.item ?? m.prize ?? m.name_hash, m.player]);
      if (m.type === "rows") m.changes.filter((c) => c.item.bundle >>> 0 === COURT).forEach(change);
    }
  };
  w.uses = (statue, key) => take(session.handle({ type: "interaction", names: [STATUES[statue][0]], key }));
  w.summonerIsIn = (there) =>
    take(session.handle({ type: "player_monitor", bundle: COURT, type_index: rows.findIndex((r) => r.name === "ring_of_blood_core.summoner_player_monitor"), count: Number(there) }));
  w.run = (howLong, until = () => false) => {
    for (const end = w.now + howLong * session.tickHz; w.now < end && !until(); ) {
      w.now++;
      for (const due of later.filter(([tick]) => tick === w.now)) take(session.handle(due[1]));
      take(session.handle({ now: w.now, type: "tick" }));
    }
  };
  w.of = (kind) => w.said.filter((s) => s[1] === kind).map((s) => s.slice(2));
  take(session.handle({ bundles: [COURT], type: "active_bundles" }));
  take(session.handle({ type: "start" }));
  w.run(5);
  return w;
}

// The floor's fires that are on. A switch nobody has ordered is on in the client.
const fires = (w) => w.rows.filter((n) => /^ring_of_blood_aod_floor\.(fire_floor|center|bottom|stairs|top_volume)\w*_toggle$/.test(n) && w.switches.get(n) !== 0);

const statuesWait = (w) => Object.keys(STATUES).every((s) => w.here.get(`${s}.rune_object`) && w.positions.get(`${s}.statue_device`) === 0);

async function won(statue, options, clock) {
  const w = await court(options);
  assert.ok(statuesWait(w), "a rune can be presented at each");
  w.uses(statue, "0123456789abcdef");
  w.summonerIsIn(true);
  w.run(12);
  assert.deepEqual([w.of("takes_part").length, w.of("spend")], [1, []], "a lost fight costs no rune");
  assert.deepEqual([w.objective, w.clock], [2, clock]);
  assert.ok(Object.keys(STATUES).every((s) => !w.here.get(`${s}.rune_object`)), "nobody can call another meanwhile");
  w.run(clock, () => w.objective > 2);
  assert.equal(w.objective, 3, "won");
  assert.deepEqual(w.of("spend"), [[STATUES[statue][1], "0123456789abcdef"]], "their rune, once");
  assert.deepEqual(w.of("reward"), [[`court:${Object.keys(STATUES).indexOf(statue) + 1}`, "0123456789abcdef"]]);
  const [paid, over] = ["reward", "objective 3"].map((k) => w.said.find((s) => s[1] === k)[0]);
  assert.ok(paid < over, "paid while the host still knows who takes part");
  w.run(5);
  assert.ok(w.here.get("ring_of_blood_core.chest_object"), "the chest");
  w.run(60);
  assert.ok(statuesWait(w) && !w.here.get("ring_of_blood_core.chest_object"), "and all of it again");
  return w;
}

it("the first tier: every champion can be summoned and beaten in three minutes", { skip }, async () => {
  const met = new Set();
  for (let seed = 1; seed <= 6; seed++) (await won("statue_a", { seed }, 180)).objectives.forEach((o) => met.add(o));
  assert.ok(met.size > 2, `by lot: ${[...met]}`);
});

it("the second tier: two of them at once, in four minutes", { skip }, async () => {
  const met = new Set();
  for (let seed = 1; seed <= 8; seed++) {
    const w = await won("statue_b", { seed }, 240);
    assert.equal(w.of("announce").length, 2, "both are named");
    w.objectives.forEach((o) => met.add(o));
  }
  assert.ok(met.size > 2, `by lot: ${[...met]}`);
});

// His shield takes damage of kind 4 only. What deals it is a sequence of his own, and a script has to order it.
it("Bracus Horu'usk is drawn, and his shield breaks each time a wave of his Taken is dead", { skip }, async () => {
  let met = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const w = await court({ seed });
    w.uses("statue_a", "p1");
    w.summonerIsIn(true);
    w.run(8);
    if (!w.objectives.has("ring_of_blood_taken_shields._player_objective")) continue;
    met++;
    w.run(180, () => w.objective > 2);
    const waves = w.placed.filter((p) => /taken_shields\.wave_(one|two|three)_fodder_squad$/.test(p.name)).map((p) => p.at);
    const breaks = w.orders.filter((o) => o.name === "ring_of_blood_taken_shields.boss_squad__centurion");
    assert.ok(waves.length > 1 && breaks.length > 0, `waves at ${waves}, shield at ${breaks.map((b) => b.at)}`);
    for (const [i, b] of breaks.entries()) {
      assert.equal(b.sequence, 0xbcb10cf6, "stunned_shield");
      assert.ok(b.at >= waves[i] + 12, "not while they stand");
      if (waves[i + 1] !== undefined) assert.ok(b.at + 15 < waves[i + 1], "and there is time before the next");
    }
  }
  assert.ok(met > 0, "he is drawn");
});

it("the third tier: one of three, another every week", { skip }, async () => {
  const now = Date.now;
  const met = new Set();
  try {
    for (const week of [0, 1, 2]) {
      Date.now = () => now() + week * 7 * 24 * 3600 * 1000;
      (await won("statue_c", {}, 300)).objectives.forEach((o) => met.add(o));
    }
  } finally {
    Date.now = now;
  }
  assert.deepEqual([...met].sort(), ["mini_crota", "turret_ogre", "vestige"].map((n) => `ring_of_blood_${n}._player_objective`));
});

// Her shield takes damage of kind 4 only. What deals it is a sequence of her own, and a script has to order it.
it("Kagoor's shield breaks when her great Ogre is dead, before she calls him back", { skip }, async () => {
  const now = Date.now;
  try {
    for (const week of [0, 1, 2]) {
      Date.now = () => now() + week * 7 * 24 * 3600 * 1000;
      const w = await court({ spared: /turret_ogre\.boss_squad/ }); // or she falls in the same moment as he
      w.uses("statue_c", "p1");
      w.summonerIsIn(true);
      w.run(12);
      if (!w.objectives.has("ring_of_blood_turret_ogre._player_objective")) continue;
      w.run(300, () => w.objective > 2);
      const hers = w.orders.filter((o) => o.name === "ring_of_blood_turret_ogre.boss_squad__boss");
      assert.equal(hers[0]?.sequence, 0xcb869062, "break_shield comes first");
      return;
    }
    assert.fail("she comes in one of three weeks");
  } finally {
    Date.now = now;
  }
});

it("the floor burns while the great one it belongs to is there, and only then", { skip }, async () => {
  const now = Date.now;
  const most = [];
  try {
    for (const week of [0, 1, 2]) {
      Date.now = () => now() + week * 7 * 24 * 3600 * 1000;
      const w = await court();
      assert.deepEqual(fires(w), [], "whoever walks in lives");
      w.uses("statue_c", "p1");
      w.summonerIsIn(true);
      w.run(12);
      most.push(fires(w).length);
      w.run(300, () => w.objective > 2);
      w.run(5);
      assert.deepEqual(fires(w), [], "and it goes out");
    }
  } finally {
    Date.now = now;
  }
  assert.deepEqual(most.sort((a, b) => a - b), [0, 0, 11], "all twelve but the one under the platform");
});

it("a fight nobody wins in time pays nothing, and the statues take runes again", { skip }, async () => {
  const w = await court({ fierce: true });
  w.uses("statue_a", "p1");
  w.uses("statue_b", "p2"); // a moment later: they call nothing
  w.summonerIsIn(true);
  w.run(170);
  assert.equal(w.objective, 2);
  w.run(30);
  assert.equal(w.objective, 4, "the time is up");
  assert.deepEqual([w.of("spend"), w.of("reward"), w.said.filter((s) => s[1] === "takes_part").map((s) => s[3])], [[], [], ["p1"]]);
  assert.deepEqual(w.of("announce").at(-1), [0x52e43a58, undefined], "they escape");
  w.run(60);
  assert.ok(statuesWait(w));
});

it("the summoner has to stay: told so, then it is over", { skip }, async () => {
  const w = await court({ fierce: true });
  w.uses("statue_a", "p1");
  w.summonerIsIn(true);
  w.run(40);
  w.summonerIsIn(false);
  w.run(8);
  w.summonerIsIn(true);
  w.run(30);
  assert.equal(w.objective, 2, "back in time");
  w.summonerIsIn(false);
  w.run(25);
  assert.equal(w.objective, 4);
  const about = w.of("announce").filter((a) => [0x79d60665, 0xd8f8e4c3].includes(a[0] >>> 0)).map((a) => a[0] >>> 0);
  assert.deepEqual(about, [0x79d60665, 0x79d60665, 0xd8f8e4c3], "told each time, then abandoned");
});

it("the week changes with the weekly reset, Tuesday 09:00 UTC", () => {
  const reset = Date.UTC(2026, 11, 29, 9);
  assert.equal(weekOf(reset) - weekOf(reset - 1), 1);
  assert.equal(weekOf(reset + 7 * 24 * 3600 * 1000 - 1), weekOf(reset));
  assert.equal(weekOf(Date.UTC(1970, 0, 6, 9)), 0);
});
