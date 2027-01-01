// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Dreadnaught's voice lines (tools/story-gen/dreadnaught.mjs), replayed on the content export (D1_BUNDLES_DIR; skips without
// it): whichever of the three channels goes first, the lines come in the order of the original's transcripts, never two at once, and
// the thanks for the victory only once the tank is down. Offline: the host's sequence rows; nothing here says a line is heard in game.
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const W = "mission_touchdown";
const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const file = process.env.D1_BUNDLES_DIR && bundlesPathFor(W);
const skip = !file && "D1_BUNDLES_DIR is not set";

const P = "phase_touchdown_";
const line = (n) => `tch${String(n).padStart(4, "0")}_ghost_dialogue`;
// the rows with speech this mission says, in the order of both transcripts; 0030, 0064 and 0066 have none
const TO_THE_CORE = [10, 20, 23, 25, 15, 60].map(line);
const CHANNELS = [70, 80, 100].map(line); // others are left, the weapon cycles down, it is down
const AFTER = [101, 120, 135, 140, 153, 170, 175].map(line);
const SPOKEN = [...TO_THE_CORE, ...CHANNELS, ...AFTER];

const AT_THE_CHASM = 45; // seconds into the walk; the hall's own two volumes lie in one another, 100 m before it

// The mission from its first step to its end. `nodes`: [node, seconds after the core is in view], the Ghost's scans; the tank falls
// `tank` seconds into the last fight, long after the squads that came with it; `wipeAt`: a team wipe that many seconds into it;
// `past`: the party walks past the volume at the chasm.
async function play({ nodes, tank = 70, wipeAt, past = false }) {
  process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1"; // the lights' devices
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
  const s = await ActivitySession.create({
    activity: W, assist: { kinds: new Set(["ready", "cinematic"]), seconds: 5 }, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts,
  });
  const row = (name) => rows.find((r) => r.name === name) ?? assert.fail(`no row ${name}`);
  const now = () => s.ticks / s.tickHz;
  const trigger = (name) => ({ type: "trigger", players: 1, name });
  const alive = (name, count) => ({ type: "squad_alive", count, name });
  const fight = [
    [4, alive("cabal_w2s1_squad", 3)], [4, alive("cabal_w2s3_squad", 3)], [4, alive("goliath_squad", 1)],
    [22, alive("cabal_w2s1_squad", 0)], [26, alive("cabal_w2s3_squad", 0)], [tank, alive("goliath_squad", 0)],
  ];
  const steps = { // phase -> [seconds after it begins, what the party does]
    [`${P}infiltrate_shroud`]: [
      [15, trigger("hall_kickoff_trigger")], [18, trigger("hall_fallback_trigger")], ...(past ? [] : [[AT_THE_CHASM, trigger("chasm_kickoff_trigger")]]), [58, trigger(`${P}infiltrate_shroud.objective_fallback_trigger`)],
      [75, trigger(`${P}infiltrate_shroud.find_path._player_trigger`)], [85, trigger(`${P}infiltrate_shroud.goto_core._player_trigger`)],
      [110, trigger(`${P}infiltrate_shroud.goto_core_fallback._player_trigger`)],
    ],
    [`${P}disable_core`]: [[5, trigger(`${P}disable_core.view_trigger`)], ...nodes.map(([node, at]) => [5 + at, { type: "ghost_scan", done: true, name: `${P}disable_core.${node}_node_ghost_link` }])],
    [`${P}goto_breech`]: [[15, trigger(`${P}goto_breech.investigate_cabal._player_trigger`)], [40, { type: "interaction", names: [], name: `${P}goto_breech.deploy_link_placement._object` }]],
    [`${P}secure_breech`]: wipeAt ? [...fight.filter(([at]) => at < wipeAt), [wipeAt, { type: "hard_wipe" }]] : fight,
  };
  const heard = []; // { name, at, end }
  const went = {}; // node -> when its shell went
  const lights = {}; // light -> when it leaves its place, seconds into the walk
  let walk;
  const epoch = {}; // ghost link -> the scan the script last asked for
  const playing = new Map();
  let due = [];
  let done;
  let tankAt;
  const send = (message) => {
    for (const m of s.handle(message)) {
      if (m.type === "activity_complete") done ??= now();
      if (m.type === "phase" && m.name === `${P}infiltrate_shroud`) walk = now();
      if (m.type === "phase") {
        due = (steps[m.name] ?? []).map(([at, what]) => [now() + at, what]);
        if (m.name === `${P}secure_breech`) steps[m.name] = fight; // it begins again after the wipe
      }
      for (const c of m.type === "rows" ? m.changes : []) {
        const r = rows.find((x) => x.bundle === c.item.bundle >>> 0 && x.typeId === c.item.typeId && x.typeIndex === c.item.typeIndex);
        if (c.kind === "ghostLink") epoch[r.name] = c.state.epoch;
        const shell = /^phase_touchdown_disable_core\.(\w+)_shell$/.exec(r?.name)?.[1];
        if (shell && c.kind === "object" && c.state.present === false) went[shell] ??= now();
        if (/_lure_device$/.test(r?.name) && c.state.position === 1) lights[r.name] ??= now() - walk;
        if (c.kind !== "sequence" || !SPOKEN.includes(r.name)) continue;
        const id = c.state.playing?.id;
        if (id !== undefined && playing.get(r.name) !== id) heard.push({ name: r.name, at: now(), end: now() + r.sequenceDurationSeconds });
        playing.set(r.name, id);
      }
    }
  };
  send({ type: "start" });
  send({ key: "0", type: "player_spawned" });
  while (now() < 900 && !(done && now() > done + 25)) {
    send({ now: s.ticks + 1, type: "tick" });
    for (const [, { name, ...what }] of due.filter(([at]) => at <= now())) {
      if (name === "goliath_squad" && what.count === 0) tankAt = now();
      send(name === undefined ? what : { ...what, bundle: row(name).bundle, type_index: row(name).typeIndex, key: "0", ...(what.type === "ghost_scan" ? { epoch: epoch[name] } : {}) });
    }
    due = due.filter(([at]) => at > now());
  }
  return { done, heard, lights, tankAt, went };
}

const names = (heard) => heard.map((h) => h.name);
const over = (heard) => heard.slice(1).filter((h, i) => h.at < heard[i].end).map((h) => h.name);

describe("The Dreadnaught's voice lines (replay)", { skip }, () => {
  for (const order of [["passage", "wall", "breech"], ["breech", "wall", "passage"], ["wall", "passage", "breech"], ["breech", "passage", "wall"]]) {
    it(`come in the original's order, one at a time, with the channels ${order.join(", ")}`, async () => {
      const { done, heard, tankAt, went } = await play({ nodes: order.map((node, i) => [node, 30 + 70 * i]) });
      assert.ok(done, "the mission ends");
      assert.deepEqual(names(heard), SPOKEN);
      assert.deepEqual(over(heard), [], "none begins over another");
      const at = (n) => heard.find((h) => h.name === line(n)).at;
      const gone = Object.values(went).sort((a, b) => a - b);
      [70, 80, 100].forEach((n, i) => assert.ok(at(n) >= gone[i] && at(n) < gone[i] + 4, `${line(n)} follows channel ${i + 1}: ${at(n)} s, it went at ${gone[i]} s`));
      assert.ok(at(170) >= tankAt, "thanks for the victory only once the tank is down");
    });
  }

  it("the second light waits at the chasm until somebody comes there, and the line on the bridge with it", async () => {
    const { heard, lights } = await play({ nodes: [["passage", 30], ["wall", 100], ["breech", 170]] });
    assert.ok(lights.hall_lure_device >= 15 && lights.hall_lure_device < 17, `the one in the hall leaves at ${lights.hall_lure_device} s`);
    assert.ok(lights.chasm_lure_device >= AT_THE_CHASM && lights.chasm_lure_device < AT_THE_CHASM + 2, `the one at the chasm leaves at ${lights.chasm_lure_device} s`);
    assert.equal(names(heard)[2], line(23));
    const walkedPast = await play({ nodes: [["passage", 30], ["wall", 100], ["breech", 170]], past: true });
    assert.ok(walkedPast.lights.chasm_lure_device >= 58 && walkedPast.lights.chasm_lure_device < 60, `it leaves for a party that walks past its volume, too: ${walkedPast.lights.chasm_lure_device} s`);
    assert.deepEqual(names(walkedPast.heard), SPOKEN);
  });

  it("say only that the weapon is down when a party takes the channels all at once", async () => {
    const { done, heard } = await play({ nodes: [["passage", 30], ["wall", 31], ["breech", 32]] });
    assert.ok(done);
    assert.deepEqual(over(heard), []);
    assert.deepEqual(names(heard), SPOKEN.filter((n) => names(heard).includes(n)), "in order");
    for (const n of [line(100), ...AFTER]) assert.ok(names(heard).includes(n), n);
  });

  it("are not said again after a team wipe in the last fight, and the rest still come", async () => {
    const { done, heard } = await play({ nodes: [["passage", 30], ["wall", 100], ["breech", 170]], wipeAt: 30 });
    assert.ok(done);
    assert.deepEqual(names(heard), SPOKEN);
    assert.deepEqual(over(heard), []);
  });
});
