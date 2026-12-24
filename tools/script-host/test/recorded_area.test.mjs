// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Objects and orders a recording of the original has earlier or later than the scripts had them (tools/strike-gen/
// recorded_area.mjs and SITES): the listed rows are made as the mission starts, Winter's Run's hatch opens after the
// defence, and Eye of a Gate Lord's pillar shows its charge. The text tests need nothing private; the replays need the
// content export (D1_BUNDLES_DIR) and skip without it. Offline: nothing here says anything is seen in game.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { overlaySet } from "../tools/replay-generated.mjs";
import { AREA_OBJECTS } from "../tools/strike-gen/recorded_area.mjs";

const SCRIPTS = fileURLToPath(new URL("../../../ps4/scripts/56578", import.meta.url));
const WORLDS = [...new Set(AREA_OBJECTS.map(([w]) => w))];
const read = (w, file) => readFileSync(join(SCRIPTS, w, "es", w, file), "utf8").replace(/\r/g, "");

describe("script text", () => {
  it("every listed world has scripts that make its area objects, and none of them is explosive", () => {
    for (const [world, , names] of AREA_OBJECTS) {
      assert.ok(existsSync(join(SCRIPTS, world, "es")), world);
      assert.match(read(world, `${world}.es`), /make_area\(\)/, world);
      assert.ok(!/explosive/.test(names), `${world}: ${names}`);
    }
  });
  it("Winter's Run's hatch opens after the defence, in both worlds", () => {
    for (const world of ["venus_portal_2", "venus_portal_2_redux"]) {
      const text = read(world, join(world, `${world}_mission4.esp`));
      assert.equal(text.split("o_fallen_door.set_device_position(1)").length, 2, world);
      assert.ok(text.indexOf("o_fallen_door.set_device_position(1)") > text.indexOf("pf_defend_ghost.finish()"), world);
    }
  });
});

const dir = process.env.D1_BUNDLES_DIR;

// the object rows a world's replay makes and orders, up to `seconds` of script time
async function replay(bs, world, seconds) {
  const top = join(SCRIPTS, world);
  const bundles = readBundlesFile(bundlesPathFor(world, process.env));
  const session = await ActivitySession.create({ activity: world, assist: { seconds: 20, kinds: new Set(["squad", "trigger", "interactable", "cinematic", "ready"]) },
    bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts: overlaySet(bs.api, top, top) });
  const names = new Map(bundles.bundles.flatMap((b) => b.rows.map((r) => [`${b.bundle >>> 0}:${r.typeId}:${r.typeIndex}`, r.name])));
  const events = [];
  let done = false;
  const take = (messages, t) => {
    for (const m of messages) {
      if (m.type === "activity_complete") done = true;
      for (const c of m.type === "rows" ? m.changes : []) {
        const name = names.get(`${c.item.bundle >>> 0}:${c.item.typeId}:${c.item.typeIndex}`);
        if (!c.initial) events.push({ t, name, bundle: c.item.bundle >>> 0, state: c.state, objective: c.kind === "playerObjective" });
      }
    }
  };
  take(session.handle({ type: "start" }), 0);
  take(session.handle({ key: "0", type: "player_spawned" }), 0);
  for (let i = 1; i <= seconds * session.tickHz && !done; i++) take(session.handle({ now: i, type: "tick" }), i / session.tickHz);
  return { events, bundles };
}

describe("replays", { skip: dir ? false : "D1_BUNDLES_DIR is not set (the content export)" }, () => {
  it("every listed row is made as the mission starts, in all listed worlds", async () => {
    const bs = await loadBullshcript();
    const late = [];
    for (const world of WORLDS) {
      const { events, bundles } = await replay(bs, world, 5);
      const made = new Set(events.filter((e) => e.state.present).map((e) => `${e.bundle}:${e.name}`));
      for (const [, bundle, names] of AREA_OBJECTS.filter(([w]) => w === world)) {
        const rows = bundles.bundles.find((b) => b.bundle >>> 0 === bundle).rows;
        for (const name of names.split(" ")) {
          const want = name.endsWith("[]") ? rows.filter((r) => r.name.startsWith(`${name.slice(0, -1)}`)).map((r) => r.name) : [name];
          assert.ok(want.length, `${world}: ${name}`);
          late.push(...want.filter((n) => !made.has(`${bundle}:${n}`)).map((n) => `${world}: ${n}`));
        }
      }
    }
    assert.deepEqual(late, []);
  });
  it("Eye of a Gate Lord's pillar shows its charge and ends at 0", async () => {
    const { events } = await replay(await loadBullshcript(), "act_venus_m07_northern_tides", 3600);
    const pillar = events.filter((e) => e.name?.endsWith("pf_boss_pillar.o_altar") && e.state.device).map((e) => Math.round(e.state.device.position * 10) / 10);
    assert.ok(pillar.includes(0.1), String(pillar));
    assert.equal(pillar.at(-1), 0);
  });
});
