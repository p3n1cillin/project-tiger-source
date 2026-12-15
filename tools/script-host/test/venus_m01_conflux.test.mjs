// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A Stranger's Call (act_venus_m01_engineering): the two sensor objectives wait 54 s and 40 s (the 56578 reference
// timing) and the Vex block (the conflux) is done when a player uses its interactable, not when the marching squads die.
// Offline replay on the private content export (D1_BUNDLES_DIR); the replay skips without it, saying so. No emulator, no
// client, no player: nothing here says the conflux can be used in game.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const WORLD = "act_venus_m01_engineering";
const FOLDER = resolve(HERE, "../../../ps4/scripts/56578", WORLD);
const ES = join(FOLDER, "es", WORLD, WORLD);

const bundlesFile = bundlesPathFor(WORLD);
const skipReplay = bundlesFile && existsSync(bundlesFile) && findBullshcript() ? false : "no content export (set D1_BUNDLES_DIR) or no BullShcript checkout";
if (skipReplay) console.log(`# venus_m01 conflux replay skipped: ${skipReplay}`);

const text = (name) => readFileSync(join(ES, name), "utf8");

// One replay; assisted kinds name what the lab assist may release (the interactable is the player's use of the conflux).
async function replay(kinds, limitSeconds) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesFile);
  const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
  const session = await ActivitySession.create({
    activity: WORLD,
    assist: { kinds: new Set(kinds), seconds: 20 },
    bs,
    bundles,
    emit: () => undefined,
    incidents: IncidentTable.load(),
    phaseIndex: 0,
    scripts: synth.scripts,
  });
  const messages = [];
  const take = (out) => messages.push(...out);
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  const phaseAt = [];
  let completeAt;
  for (let tick = 1; tick <= limitSeconds * session.tickHz; tick++) {
    const out = session.handle({ now: tick, type: "tick" });
    take(out);
    for (const m of out) if (m.type === "phase") phaseAt.push([m.name, Math.round(session.runtime.now)]);
    if (completeAt === undefined && out.some((m) => m.type === "activity_complete")) completeAt = session.runtime.now;
    if (messages.some((m) => m.type === "ended")) break;
  }
  return { bundles, completeAt, messages, phaseAt, session };
}

// The row name of an item in the export, "bundle:typeIndex" keyed.
function nameIndex(bundles) {
  const names = new Map();
  for (const b of bundles.bundles ?? bundles) for (const r of b.rows) names.set(`${b.bundle}:${r.typeIndex}`, r.name);
  return names;
}

describe("A Stranger's Call sensors and conflux follow the reference", () => {
  it("waits 54 s and 40 s on the sensors and arms the conflux as a filter interaction", () => {
    const sensors = text(`${WORLD}_mission2.esp`);
    assert.match(sensors, /pf_sensor01\.announce\(\)\n\s+sleep\(54\)/);
    assert.match(sensors, /pf_sensor02\.announce\(\)\n\s+sleep\(40\)/);
    const block = text(`${WORLD}_mission4.esp`);
    assert.match(block, /sleep_until\(enc_entrance_m01\.block_used\(\)\)\n\s+enc_entrance_m01\.block_disarm\(\)\n\s+pf_vex_block\.finish\(\)/);
    assert.ok(!block.includes("march_cleared"), "the marching squads no longer end the block");
    const enc = text("enc_entrance_m01.es");
    assert.match(enc, /act_venus_m01_engineering_interact pf_vex_block/);
    const klass = readFileSync(join(FOLDER, "es", WORLD, `${WORLD}_interact.esu`), "utf8");
    assert.ok(!klass.includes("enable_all_players"), "the filter form, not enable_all_players");
    assert.ok(klass.includes("add_players_with_activity_flag"));
  });

  describe("replay on the content export", { skip: skipReplay }, () => {
    it("with the player's use of the conflux it runs through kill, resist and the outro", async () => {
      const { completeAt, phaseAt } = await replay(["squad", "trigger", "interactable", "cinematic", "ready"], 3600);
      console.log(`# venus_m01 assisted: ${phaseAt.map(([n, t]) => `${n} ${t}`).join(", ")}; activity_complete at ${Math.round(completeAt)} s`);
      const names = phaseAt.map(([n]) => n);
      assert.deepEqual(names.slice(-3), ["phase_entrance_vex_conflux", "phase_entrance_resist_vex", "phase_engineering_outro"]);
      assert.ok(completeAt !== undefined, "activity_complete");
      const at = Object.fromEntries(phaseAt);
      assert.ok(at.phase_entrance_goto - at.phase_shattered_coast_sensors >= 54 + 40, "both sensor waits are served");
    });

    it("places no Vex squad during the scan of the conflux, and places them once resist the Vex begins", async () => {
      const { bundles, messages } = await replay(["squad", "trigger", "interactable", "cinematic", "ready"], 3600);
      const names = nameIndex(bundles);
      const nameOf = (item) => names.get(`${item.bundle}:${item.typeIndex}`);
      const VEX = /^sq_(?!dummies$)/;
      // The ordered events: objective states, and squads placed (bodies in the world).
      const events = [];
      for (const m of messages) {
        if (m.type !== "rows") continue;
        for (const c of m.changes) {
          const n = nameOf(c.item ?? {});
          if (!n) continue;
          if (c.kind === "playerObjective") events.push({ n: n.replace(/\._player_objective$/, "").replace(/^[^.]*\./, ""), state: c.state.state });
          if (c.kind === "squad" && c.state?.placedAt !== undefined && c.state.bodies > 0) events.push({ squad: n });
        }
      }
      const at = (f) => events.findIndex(f);
      const scan = at((e) => e.n === "pf_vex_block");
      const resist = at((e) => e.n === "pf_resist_vex");
      assert.ok(scan >= 0 && resist > scan, "the scan objective is announced, then resist the Vex");
      const placed = events.map((e, i) => [e, i]).filter(([e]) => e.squad && VEX.test(e.squad));
      assert.ok(placed.length > 0, "the Vex squads are placed in the replay");
      for (const [e, i] of placed) assert.ok(i > resist, `${e.squad} is placed after resist the Vex is announced (not during the scan)`);
      for (const want of ["sq_march01", "sq_mid_snipers", "sq_def_center01"]) assert.ok(placed.some(([e]) => e.squad === want), `${want} is placed`);
    });

    it("creates the conflux's model before the scan is armed", async () => {
      const { bundles, messages } = await replay(["squad", "trigger", "interactable", "cinematic", "ready"], 3600);
      const names = nameIndex(bundles);
      const objects = [];
      for (const m of messages) {
        if (m.type !== "rows") continue;
        for (const c of m.changes) if (c.kind === "object" && c.state?.present) objects.push(names.get(`${c.item.bundle}:${c.item.typeIndex}`));
      }
      const model = objects.indexOf("o_vex_block_network_a");
      const prompt = objects.indexOf("pf_vex_block._object");
      assert.ok(model >= 0, "the conflux's model object is created");
      assert.ok(prompt >= 0 && model < prompt, "the model is created before the interact object is armed");
    });

    it("places the Vex waves one after the other, each once the one before is dead", async () => {
      const placedFirst = (bundles, messages) => {
        const names = nameIndex(bundles);
        const first = new Map();
        for (const m of messages) {
          if (m.type !== "rows") continue;
          for (const c of m.changes) {
            if (c.kind !== "squad" || c.state?.placedAt === undefined || !(c.state.bodies > 0)) continue;
            const n = names.get(`${c.item.bundle}:${c.item.typeIndex}`);
            if (!first.has(n)) first.set(n, c.state.placedAt);
          }
        }
        return first;
      };
      // Squads killed by the assist: each wave is placed strictly after the one before.
      const assisted = await replay(["squad", "trigger", "interactable", "cinematic", "ready"], 3600);
      const at = placedFirst(assisted.bundles, assisted.messages);
      const order = ["sq_march01", "sq_march02", "sq_march03", "sq_mid_snipers", "sq_def_center01", "sq_left_ledge_sniper", "sq_def_anchor01"];
      for (const n of order) assert.ok(at.has(n), `${n} is placed`);
      for (let i = 1; i < order.length; i++) assert.ok(at.get(order[i]) > at.get(order[i - 1]), `${order[i]} is placed after ${order[i - 1]}`);
      // Nothing kills the squads: wave 1 stands, and wave 2 is never placed.
      const held = await replay(["trigger", "interactable", "cinematic", "ready"], 1200);
      const stuck = placedFirst(held.bundles, held.messages);
      assert.ok(stuck.has("sq_march01"), "wave 1 is placed");
      for (const n of ["sq_march02", "sq_march03", "sq_mid_snipers", "sq_def_center01"]) assert.ok(!stuck.has(n), `${n} waits for the wave before it to be dead`);
    });

    it("without it the mission stops at the Vex block", async () => {
      const { completeAt, messages, phaseAt } = await replay(["squad", "trigger", "cinematic", "ready"], 1800);
      const names = phaseAt.map(([n]) => n);
      assert.ok(names.includes("phase_entrance_vex_conflux"), "the block phase began");
      assert.ok(!names.includes("phase_entrance_resist_vex"), "kill and resist never began");
      assert.equal(completeAt, undefined, "no activity_complete");
      assert.ok(!messages.some((m) => m.type === "ended"));
    });
  });
});
