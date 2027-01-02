// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Four reworked strikes have two or three fights for the same room, one of them the Taken's. A run plays one of them, and the same one
// after a team wipe. Replayed on the private content export with the lab assist. Needs BullShcript; skips without them. Offline: nothing
// here is seen in the game.

import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { openWorld } from "../tools/sandbox.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const SEEDS = [2654435769, 123456789, 987654321, 3141592653]; // between them every fight below comes at least once

// world: rooms, each a list of its fights; a fight is the objectives or squads only it has
const ROOMS = {
  mars_portal_2_com01: [
    [["sq_taken_cave_platform_anchor"], ["sq_cave_platform_center_anchor"]],
    [["pf_obj_taken_outpost_kill_majors"], ["pf_obj_gatehouse_outer_loot", "pf_obj_gatehouse_outer_kill_squad"]],
    [["pf_obj_gatehouse_arena_scan", "pf_obj_gatehouse_arena_boss"], ["pf_obj_gatehouse_outer_kill", "sq_arena_major"]],
  ],
  mars_portal_3_com01: [
    [["pf_objective_lower_taken_kill", "pf_objective_lower_taken_polyps", "pf_objective_lower_taken_boss"], ["pf_objective_lower_gate"]],
    [["pf_objective_kill", "pf_objective_taken_int", "pf_objective_taken_necro"], ["pf_objective_cyclops"]],
  ],
  mars_portal_1_com01: [[["pf_kill_taken_penthouse"], ["pf_kill_vex_penthouse"], ["pf_killsquads_penthouse1"]]],
  venus_portal_2_redux: [
    [["pf_kill_taken"], ["pf_kill_fallen"]],
    [["pf_kill_taken_boss"], ["pf_kill_archon"]],
  ],
};

// what a run announces and places, by the last part of the name
async function play(world, seed) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world));
  const names = new Map(bundles.bundles.flatMap((b) => b.rows.map((r) => [`${b.bundle >>> 0}:${r.typeId}:${r.typeIndex}`, r.name.replace("._player_objective", "")])));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const s = await ActivitySession.create({
    activity: world, bs, bundles, scripts, seed, phaseIndex: 0, emit: () => undefined, incidents: IncidentTable.load(),
    assist: { kinds: new Set(["squad", "trigger", "interactable", "cinematic", "ready"]), seconds: 5 },
  });
  const seen = new Set();
  let complete = false;
  const take = (out) => {
    for (const m of out) {
      if (m.type === "activity_complete") complete = true;
      for (const c of m.type === "rows" ? m.changes : []) {
        if (c.kind === "squad" ? c.state?.bodies > 0 : c.item.typeId === 32 && !c.initial) seen.add(names.get(`${c.item.bundle >>> 0}:${c.item.typeId}:${c.item.typeIndex}`).split(".").at(-1));
      }
    }
  };
  take(s.handle({ type: "start" }));
  take(s.handle({ key: "0", type: "player_spawned" }));
  for (let tick = 1; tick <= 3000 * s.tickHz && !complete; tick++) take(s.handle({ now: tick, type: "tick" }));
  return { seen, complete };
}

const skipFor = (world) => (!findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor(world) && "no content export (set D1_BUNDLES_DIR)");

describe("strikes with more than one fight for a room", () => {
  for (const [world, rooms] of Object.entries(ROOMS)) {
    it(`${world} plays one of them in a run, and ends`, { skip: skipFor(world) }, async () => {
      const came = rooms.map(() => new Set());
      for (const seed of SEEDS) {
        const { seen, complete } = await play(world, seed);
        assert.ok(complete, `seed ${seed} ends`);
        rooms.forEach((fights, room) => {
          const played = fights.flatMap((only, i) => (only.some((n) => seen.has(n)) ? [i] : []));
          assert.equal(played.length, 1, `seed ${seed}, room ${room}: ${played.map((i) => fights[i].filter((n) => seen.has(n)))}`);
          assert.deepEqual(fights[played[0]].filter((n) => !seen.has(n)), [], `seed ${seed}, room ${room}: the whole fight`);
          came[room].add(played[0]);
        });
      }
      assert.deepEqual(came.map((c) => c.size), rooms.map((r) => r.length), "every fight came in some run");
    });
  }

  it("mars_portal_2_com01 brings the same fight back after each of six wipes", { skip: skipFor("mars_portal_2_com01") }, async () => {
    const client = await openWorld({ world: "mars_portal_2_com01", maps: join(tmpdir(), "no-maps-here"), auto: true, phase: 1 });
    try {
      const came = [];
      const { setSquad } = client;
      client.setSquad = (key, state) => {
        setSquad.call(client, key, state);
        const first = /^sq_(taken_cave_platform_anchor|cave_platform_center_anchor)$/.exec(client.name(key))?.[1];
        if (state.state !== "placed" || !first || came.length >= 7) return;
        came.push(first);
        if (came.length < 7) client.later(2, () => client.act({ do: "wipe" }));
      };
      client.run(600);
      assert.equal(came.length, 7, came.join(" "));
      assert.equal(new Set(came).size, 1, came.join(" "));
    } finally {
      client.close();
    }
  });
});
