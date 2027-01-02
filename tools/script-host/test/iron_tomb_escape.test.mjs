// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Iron Tomb's Remnants and its escape, replayed on the content export (D1_BUNDLES_DIR; skips without it): the three Iron Lords hang
// until each fights, the tomb blows up around a party that runs, the clock runs out without holding anybody, and the doors shut behind all.
import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "mission_mutt";
const FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578", W);
const file = bundlesPathFor(W);
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !file && `D1_BUNDLES_DIR is not set to the content export folder holding ${W}.json`;
for (const k of ["DEVICE_ROWS", "OBJECT_STATES", "HOP_ONS", "SQUAD_GENERATION", "CARRIERS"]) process.env[`D1_AH_SCRIPTS_${k}`] = "1"; // as in ps4/profiles/full-game.env
process.env.D1_SCRIPTS_DARKNESS_ZONES = "1";

const ESCAPE = "mission_mutt_tomb_escape_phase";
const OBJECTIVE = `${ESCAPE}.mutt_tomb_escape_objective._player_objective`;
const OUT = `${ESCAPE}.tomb_escape_monitor`;
const SACKS = [0, 1, 2].map((i) => `siva_iron_lord_sack_object[${i}]`);
const DOORS = ["seraph_giant_door1_object", "seraph_giant_door2_object", "seraph_main_door_left_object", "seraph_main_door_right_object"];
const SETS = [["_int1", "_int2"], [1, 2], [3, 4], [5, 6, 7]].map((s) => s.map((n) => `escape_tomb_explosion${n}_fx_sequence`));
const FADE = "white_fade_hop_on";
const KILLS = "replicator_explosion_killvolume_toggle";

async function at(phaseIndex, party = 1) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
  const s = await ActivitySession.create({ activity: W, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts, assist: { kinds: new Set(["ready"]), seconds: 1 } });
  assert.deepEqual(s.loaded().compile_errors, []);
  const rows = bundles.bundles.filter((b) => [0xeff29b22, 0xde5cc722].includes(b.bundle >>> 0)).flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle })));
  const row = (name) => rows.find((r) => r.name === name) ?? assert.fail(`a row ${name}`);
  const id = (r) => `${r.bundle >>> 0}:${r.typeId}:${r.typeIndex}`;
  const seen = new Map();
  let complete = false;
  const take = (out) => {
    for (const m of out) {
      if (m.type === "activity_complete") complete = true;
      if (m.type === "rows") for (const c of m.changes) seen.set(id(c.item), [...(seen.get(id(c.item)) ?? []), structuredClone(c.state)]);
    }
  };
  const w = {
    advance: (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) take(s.handle({ now: s.ticks + 1, type: "tick" })); },
    states: (name) => seen.get(id(row(name))) ?? [],
    last: (name) => w.states(name).at(-1),
    send: (msg) => take(s.handle(msg)),
    tell: (type, name, more) => take(s.handle({ type, bundle: row(name).bundle, type_index: row(name).typeIndex, ...more })),
    until: (done, seconds, what) => { for (let i = 0; i < seconds && !done(); i++) w.advance(1); assert.ok(done(), what); },
    // `count` players stand in a monitor's volume
    stand: (name, count) => { w.tell("player_monitor", name, { count }); w.tell("monitor_all", name, { all: count >= party }); },
    complete: () => complete,
    armed: () => s.hardWipeArmed,
  };
  take(s.handle({ type: "start" }));
  for (let i = 0; i < party; i++) {
    if (i > 0) w.send({ key: String(i), type: "player_joined" });
    w.send({ key: String(i), type: "player_spawned" });
  }
  w.send({ type: "players", players: Array.from({ length: party }, (_, i) => ({ key: String(i), ready: true })) });
  return w;
}

// The escape has begun: nobody's use of the console is reported, so it begins by itself.
async function running(party) {
  const w = await at(7, party);
  w.until(() => w.last(OBJECTIVE)?.countdown?.running, 260, "the countdown runs");
  return w;
}
const played = (w, name) => w.states(name).length > 0;
const shut = (w) => DOORS.every((d) => w.last(d)?.present && w.last(d).device?.position === 0);

describe("The Iron Tomb: the Remnants hang until they fight", { skip }, () => {
  it("they hang from when the party is in the tomb", async () => {
    const w = await at(3);
    w.advance(3);
    for (const s of SACKS) assert.ok(w.last(s)?.present, s);
  });

  it("each sack goes as its Iron Lord comes, and after a wipe all hang again", async () => {
    const w = await at(6);
    w.advance(2);
    for (const s of SACKS) assert.ok(w.last(s)?.present, s);
    w.tell("ghost_scan", "mission_mutt_tomb_boss_phase.replicator_ghost_link", { done: true, epoch: 1 });
    w.until(() => played(w, "iron_lord1_intro_aoe_sequence"), 260, "the first comes");
    assert.deepEqual(SACKS.map((s) => Boolean(w.last(s).present)), [false, true, true]);
    w.tell("squad_alive", "tomb_iron_lord1_squad", { count: 1 });
    w.advance(5);
    w.tell("squad_alive", "tomb_iron_lord1_squad", { count: 0 });
    w.until(() => played(w, "iron_lord2_intro_aoe_sequence"), 40, "the second comes");
    assert.deepEqual(SACKS.map((s) => Boolean(w.last(s).present)), [false, false, true]);
    w.until(() => played(w, "iron_lord3_intro_aoe_sequence"), 40, "the third comes");
    assert.deepEqual(SACKS.map((s) => Boolean(w.last(s).present)), [false, false, false]);
    w.send({ type: "hard_wipe" });
    w.advance(3);
    for (const s of SACKS) assert.ok(w.last(s)?.present, s);
  });
});

describe("The Iron Tomb: the escape", { skip }, () => {
  it("shows 60 s, and the chamber goes up with its sound and a shake that ends", async () => {
    const w = await running();
    assert.equal(w.last(OBJECTIVE).countdown.duration, 60);
    w.advance(22);
    assert.ok(w.last("mutt_escape_audio_object")?.present);
    for (const s of ["siva_chamber_explode_windup_sequence", "siva_chamber_explode_sequence", "fx_escape_ambient_explosion_01_seq"]) assert.ok(played(w, s), s);
    const shake = w.states("camera_shake_hop_on");
    assert.ok(shake[0].players && !shake.at(-1).players);
  });

  it("each set of explosions goes off once, at its own place, whichever is skipped", async () => {
    const w = await running();
    w.advance(5);
    for (const q of SETS.flat()) assert.ok(!played(w, q), q);
    for (const n of [3, 1, 4]) {
      w.stand(`explosion_set${n}_monitor`, 1);
      w.advance(1);
      for (const q of SETS[n - 1]) assert.equal(w.states(q).length, 1, q);
      w.stand(`explosion_set${n}_monitor`, 0);
      w.advance(1);
      w.stand(`explosion_set${n}_monitor`, 1);
      w.advance(1);
      for (const q of SETS[n - 1]) assert.equal(w.states(q).length, 1, `${q} once`);
    }
    for (const q of SETS[1]) assert.ok(!played(w, q), `${q} was skipped`);
  });

  it("the second group of the escape's enemies comes as somebody reaches its place, with the first still standing", async () => {
    const w = await running();
    w.advance(5);
    const bodies = () => w.last("escape_inf_squad[0]")?.bodies > 0;
    assert.ok(!bodies());
    w.stand("escape_squads_spawn_monitor", 1);
    w.advance(2);
    assert.ok(bodies());
  });

  for (const party of [1, 3]) {
    it(`the doors shut once all ${party} are out, then the mission ends`, async () => {
      const w = await running(party);
      w.advance(10);
      for (const d of [...DOORS, "escape_siva_debris_object"]) assert.ok(!w.last(d)?.present, `${d} is not in the way`);
      for (let n = 1; n < party; n++) {
        w.stand(OUT, n);
        w.advance(3);
        assert.ok(!DOORS.some((d) => w.last(d)?.present), `${n} of ${party} out`);
      }
      if (party > 1) w.send({ key: "1", type: "player_died" });
      w.stand(OUT, party);
      w.advance(3);
      if (party > 1) {
        assert.ok(!DOORS.some((d) => w.last(d)?.present), "one of them is down");
        w.send({ key: "1", type: "player_respawned" });
        w.advance(3);
      }
      assert.ok(shut(w));
      w.until(w.complete, 60, "the mission is complete");
      assert.ok(!played(w, FADE) && !played(w, KILLS));
      assert.ok(!w.last("final_camera_shake_hop_on").players);
    });
  }

  it("the doors are made open and only then shut: none is seen to open", async () => {
    const w = await running();
    w.advance(10);
    w.stand(OUT, 1);
    w.advance(5);
    for (const d of DOORS) {
      // a new object's first write holds its components back; channels[2] is [stamp, 1 = there at once, position]
      const moves = w.states(d).filter((s) => s.present && s.device).map((s) => [s.device.position, s.commands?.[0]?.device?.channels[2][1] === 1]);
      assert.deepEqual(moves, [[1, true], [0, false]], d);
    }
  });

  it("a late joiner who is not out holds the others no longer than the clock, and no door shuts on him", async () => {
    const w = await running(2);
    w.stand(OUT, 2);
    w.tell("monitor_all", OUT, { all: false });
    w.send({ key: "2", type: "player_joined" });
    w.advance(20);
    assert.ok(!w.complete());
    w.until(w.complete, 120, "the mission is complete");
    assert.ok(!DOORS.some((d) => w.last(d)?.present) && !played(w, FADE));
  });

  it("with the time up and nobody out the screen goes white and comes back, and who lives goes on", async () => {
    const w = await running();
    w.advance(61);
    assert.ok(w.last(FADE).players);
    assert.equal(w.last(KILLS).state, 1);
    w.advance(4);
    assert.ok(!w.last(FADE).players);
    assert.equal(w.last(KILLS).state, 0);
    w.until(w.complete, 60, "the mission goes on");
    assert.ok(!DOORS.some((d) => w.last(d)?.present));
  });

  it("with the whole party dead in the chamber its wipe starts again at the console, with a whole clock", async () => {
    const w = await running();
    assert.ok(w.armed(), "a darkness zone");
    w.advance(61);
    w.send({ key: "0", type: "player_died" });
    w.advance(20);
    assert.ok(!w.complete());
    w.send({ type: "hard_wipe" });
    w.send({ key: "0", type: "player_spawned" });
    w.advance(5);
    assert.ok(!w.last(OBJECTIVE)?.countdown?.running && !w.last(FADE)?.players && !w.last(KILLS)?.state);
    w.until(() => w.last(OBJECTIVE)?.countdown?.running, 260, "the countdown runs again");
    w.advance(40);
    assert.ok(!w.complete() && !w.last(FADE)?.players);
    w.stand(OUT, 1);
    w.advance(3);
    assert.ok(shut(w));
  });

  it("where no wipe comes the mission goes on all the same", async () => {
    const w = await running();
    w.advance(61);
    w.send({ key: "0", type: "player_died" });
    w.until(w.complete, 120, "the mission goes on");
  });
});
