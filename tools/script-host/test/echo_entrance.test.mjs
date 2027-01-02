// SPDX-FileCopyrightText: Copyright 2027 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Bosses come in with their own entrance. The Echo of Oryx in Fear's Embrace, Kings of Decay and Entropy's Pinnacle: he comes in with his own entrance, nobody can hurt him
// meanwhile, and after five seconds everybody can, whatever else goes on, also after a team wipe in the middle of it.
// Played with a stand-in client from his phase on; the lab assist stands where somebody has to. Offline: nothing here says how it looks.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { clientReporter } from "../tools/test-support/client_reports.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const WORLDS = [
  { world: "mission_microwave", bundle: 0x6bb0c6e1, phaseIndex: 2, squad: "boss_squad", performance: "boss_performance", hopOn: "invulnerable_hop_on", filter: "invulnerable_filter" },
  { world: "quest_sightline", bundle: 0x41a7d88d, phaseIndex: 2, squad: "boss_squad", performance: "boss_performance", hopOn: "invulnerability_hop_on", filter: "invulnerability_filter" },
  { world: "quest_catalyst", bundle: 0xc6348bb7, phaseIndex: 4, squad: "shade_squad", performance: "shade_performance", hopOn: "invulnerable_hop_on", filter: "invulnerable_filter" },
  { world: "mission_topknot", bundle: 0x9caeadd0, phaseIndex: 4, squad: "ogre_squad", performance: "ogre_machine", hopOn: "ogre_immune_hopon", filter: "ogre_immune_filter", scene: 0x36cd86bb },
];
// Bosses with an entrance of their own in the content and no row that is known to keep them from harm meanwhile.
const LORD = { world: "mission_mutt", bundle: 0xeff29b22, phaseIndex: 6, scene: 0xdb0e83d8, seconds: 800 }; // the scan and the axe before them may take 480 s here
const SCENES = [
  { world: "mission_elevator", bundle: 0x9d6d5f70, phaseIndex: 3, squad: "boss_squad", performance: "shade_machine" },
  { world: "mission_destroyer", bundle: 0xb3cdc348, phaseIndex: 3, squad: "kraken_squad", performance: "ultra_ogre_intro_performance", scene: 0x9be2c7d5 },
  ...[1, 2, 3].map((n) => ({ ...LORD, squad: `tomb_iron_lord${n}_squad`, performance: `iron_lord${n}_performance` })),
];
const ENTRANCE = 0xf1fd5203;
const skip = !findBullshcript() ? "no built BullShcript checkout" : ![...WORLDS, ...SCENES].every((w) => bundlesPathFor(w.world, process.env)) ? "no content export (set D1_BUNDLES_DIR)" : false;

const rowsOf = (w) => readBundlesFile(bundlesPathFor(w.world, process.env)).bundles.find((b) => b.bundle >>> 0 === w.bundle).rows;

// [second, what]: "comes" (the squad is placed), "entrance", "on" and "off" (the hop-on), "done". `wipeAfter`: seconds after he first comes.
// `healths`: what is left of him, one each ten seconds after he came; `tasks`: the orders he got.
async function play(w, { wipeAfter, seconds = 500, healths = [] } = {}) {
  process.env.D1_AH_SCRIPTS_HOP_ONS = "1"; // as on our servers: without the row settings a performance's second name does not go out
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(w.world, process.env));
  const rows = bundles.bundles.find((b) => b.bundle >>> 0 === w.bundle).rows;
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, w.world)), bundles);
  const session = await ActivitySession.create({
    activity: w.world, assist: { kinds: new Set(["trigger", "ready"]), seconds: 10 }, bs, bundles, emit: () => undefined,
    incidents: IncidentTable.load(), phaseIndex: w.phaseIndex, scripts,
  });
  assert.deepEqual(session.loaded().compile_errors, []);
  const client = clientReporter(session, bundles, { fall: 30 });
  const events = [];
  const tasks = [];
  let now = 0, placed, filter, scene;
  const typeId = { hopOn: 24, machine: 40, objectFilter: 33, squad: 1 };
  const take = (out) => {
    for (const m of out) {
      if (m.type === "activity_complete") events.push([now, "done"]);
      if (m.type === "rows_cleared") scene = undefined; // the client's rows are at their defaults again: number 1 is a new one
      for (const c of m.type === "rows" ? m.changes : []) {
        if (c.item.bundle >>> 0 !== w.bundle) continue;
        const name = rows.find((r) => r.typeId === typeId[c.kind] && r.typeIndex === c.item.typeIndex)?.name;
        if (name === w.squad && c.state.task !== undefined && c.state.task !== tasks.at(-1)) tasks.push(c.state.task);
        if (name === w.hopOn) events.push([now, c.state.filter ? "on" : "off"]);
        if (name === w.filter) filter = c.state;
        if (name === w.performance && c.state.performance?.generation !== scene) {
          scene = c.state.performance.generation;
          events.push([now, c.state.performance.name >>> 0 === (w.scene ?? ENTRANCE) && c.state.performance.override >>> 0 === bs.api.fnv1("complete") >>> 0 ? "entrance" : "another scene"]);
        }
        if (name === w.squad && c.state.bodies > 0 && c.state.placedAt !== placed) {
          placed = c.state.placedAt;
          events.push([now, "comes"]);
        }
      }
    }
    client.observe(out);
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  let wipeAt;
  for (let i = 1; i <= seconds * session.tickHz && !events.some((e) => e[1] === "done"); i++) {
    now = i / session.tickHz;
    take(session.handle({ now: i, type: "tick" }));
    const first = events.find((e) => e[1] === "comes");
    const hurt = first ? healths[(now - first[0]) / 10 - 1] : undefined;
    if (hurt !== undefined) take(session.handle({ type: "actor_health", bundle: w.bundle, type_index: rows.find((r) => r.name === `${w.squad}__boss`).typeIndex, fraction: hurt }));
    if (wipeAfter !== undefined && first && wipeAt === undefined && now >= first[0] + wipeAfter) {
      wipeAt = now;
      take([...session.handle({ type: "hard_wipe" }), ...session.handle({ key: "0", type: "player_spawned" })]);
    }
  }
  return { at: (what) => events.filter((e) => e[1] === what).map((e) => e[0]), filter, tasks, wipeAt };
}

describe("the Echo of Oryx comes in", { skip }, () => {
  it("quest_sightline: each quarter of his health gives him his next order, phase_0 to phase_3", async () => {
    const w = WORLDS.find((x) => x.world === "quest_sightline");
    const tasks = rowsOf(w).find((r) => r.name === "boss_objective").tasks.map((t) => t.name >>> 0);
    const { fnv1 } = (await loadBullshcript()).api;
    assert.deepEqual((await play(w, { healths: [1, 0.7, 0.45, 0.2] })).tasks, [0, 1, 2, 3].map((n) => tasks.indexOf(fnv1(`phase_${n}`) >>> 0)));
  });
  for (const w of WORLDS) {
    it(`${w.world}: with his entrance, out of reach for five seconds`, async () => {
      const run = await play(w);
      const [comes] = run.at("comes"), on = run.at("on"), off = run.at("off").filter((t) => t > on[0]);
      assert.equal(run.at("comes").length, 1, "he comes");
      assert.equal(on.length, 1, "once");
      assert.ok(on[0] <= comes, "before he stands");
      assert.equal(run.filter.predicates.length, 1, "him and nobody else");
      assert.deepEqual([run.at("entrance").length, run.at("another scene")], [1, []]);
      assert.ok(run.at("entrance")[0] - comes < 0.5, "as he comes");
      assert.equal(off.length, 1, "it ends once");
      assert.ok(off[0] - comes > 4 && off[0] - comes < 6, `it ends ${off[0] - comes} s after he comes`);
      assert.ok(run.at("done").length, "the mission ends");
    });

    it(`${w.world}: after a team wipe in the middle of it, he can be hurt as he comes again`, async () => {
      const run = await play(w, { wipeAfter: 2, seconds: 900 });
      const comes = run.at("comes").at(-1), off = run.at("off").at(-1);
      assert.equal(run.at("comes").length, 2, "he comes again");
      assert.ok(comes > run.wipeAt, "after the wipe");
      assert.equal(run.at("entrance").length, 2, "with his entrance");
      assert.ok(off > comes && off - comes < 6, `it ends ${off - comes} s after he comes again`);
      assert.ok(run.at("on").every((t) => t < off), "and does not come back");
      assert.ok(run.at("done").length, "the mission ends");
    });
  }

  for (const w of SCENES) {
    it(`${w.world}: ${w.squad} comes with its own entrance`, async () => {
      const run = await play(w, { seconds: w.seconds });
      assert.deepEqual([run.at("comes").length, run.at("entrance").length, run.at("another scene")], [1, 1, []]);
      assert.ok(Math.abs(run.at("entrance")[0] - run.at("comes")[0]) < 0.5, "as it comes");
    });
  }
});
