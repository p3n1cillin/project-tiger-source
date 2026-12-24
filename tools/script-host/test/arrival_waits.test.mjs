// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// No strike or raid waits only for a spot on the way out when the party may already stand in the next phase's area: the wait also takes
// entered() of an encounter whose bundle the next area loads (tools/strike-gen/arrival.mjs). The walk finds the places from the scripts and
// the content export's slice sets, so a new one without it fails. Offline: nothing here says it works in game.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { SITES } from "../tools/strike-gen/arrival.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const fnv = (s) => [...s].reduce((h, c) => (Math.imul(h, 0x01000193) ^ c.charCodeAt(0)) >>> 0, 0x811c9dc5);
const groupOf = (name) => (name.startsWith("0x") ? Number(name) : /^bundle_[0-9a-f]{8}$/.test(name) ? parseInt(name.slice(7), 16) : fnv(name)) >>> 0;
const worlds = existsSync(SCRIPTS) ? readdirSync(SCRIPTS).filter((w) => /^strike_|_portal_|raid/.test(w) && existsSync(join(SCRIPTS, w, "es", w, `${w}.es`))) : [];
const skip = !bundlesPathFor("moon_raid_1") ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# arrival_waits skipped: ${skip}`);

// Left as they are, "world phase": why.
const LEFT_OUT = new Map([
  ["mars_portal_3_com01 2", "the phase has its boss (the taken boss): arrival elsewhere must not be read as a way past it"],
]);
const SPOT = /^[\w.\[\]]+\.(reached|is_triggered|was_entered|test_any_inside)\(\)$/;

// Every phase followed by a phase in another region that loads a bundle of this world no earlier region loads.
function exits(world) {
  const dir = join(SCRIPTS, world, "es", world);
  const root = readFileSync(join(dir, `${world}.es`), "utf8");
  const slices = JSON.parse(readFileSync(bundlesPathFor(world), "utf8")).slices;
  const region = [...root.matchAll(/^@phase\("(\w+)",\s*("?)(\w+)\2/gm)].map((m) => ({ name: m[1], hash: m[3].startsWith("0x") ? Number(m[3]) : fnv(m[3]) }));
  const file = new Map([...root.matchAll(/^(\w+) (\w+)\r?$/gm)].map((m) => [m[2], m[1]]));
  const own = new Map();
  for (const f of readdirSync(join(dir, world)).filter((f) => f.endsWith(".es"))) {
    const text = readFileSync(join(dir, world, f), "utf8");
    const at = /^@activity_bundle\(("?)(\w+)\1\)/m.exec(text);
    if (at) own.set(f.slice(0, -3), { group: groupOf(at[2]), text });
  }
  const loads = (r) => slices.find((s) => s.region_hash === r.hash)?.bundles ?? [];
  return region.slice(0, -1).flatMap((here, i) => {
    const earlier = new Set(region.slice(0, i + 1).flatMap(loads));
    const proof = [...own].filter(([, e]) => loads(region[i + 1]).includes(e.group) && !earlier.has(e.group)).map(([name]) => name);
    const path = join(dir, world, `${file.get(here.name)}.esp`);
    return proof.length === 0 || here.hash === region[i + 1].hash ? [] : [{ phase: i + 1, proof, own, mission: readFileSync(path, "utf8") }];
  });
}

// The phase's last wait, when it is for spots alone: an encounter's one-line predicate is read for what it asks.
function lastSpotWait({ mission, own }) {
  const lines = mission.slice(mission.indexOf("script main():")).split(/\r?\n/).map((l) => l.replace(/\s+#.*$/, "").trim());
  const last = lines.filter((l) => /^(sleep_until|sleep_until_timeout|fight|while)\b/.test(l)).at(-1) ?? "";
  const cond = /^sleep_until\((.*)\)$/.exec(last)?.[1];
  if (!cond) return undefined;
  const spot = (c) => {
    if (SPOT.test(c)) return true;
    const call = /^(?:(\w+)\.)?(\w+)\(\)$/.exec(c);
    const text = call && (call[1] ? own.get(call[1])?.text : mission);
    const body = text && new RegExp(`^def ${call[2]}\\(\\):\\r?\\n    return (.+?)\\r?$`, "m").exec(text)?.[1];
    return Boolean(body) && spot(body);
  };
  return cond.split(" or ").every((c) => c.endsWith(".entered()") || spot(c)) ? cond : undefined;
}

describe("a party already in the next area is not held by a spot on the way", { skip }, () => {
  it("every phase that ends on a spot alone also takes the next area's arrival", () => {
    const missing = [];
    const unused = new Set(LEFT_OUT.keys());
    let seen = 0;
    for (const world of worlds) {
      for (const exit of exits(world)) {
        const cond = lastSpotWait(exit);
        if (!cond) continue;
        seen += 1;
        const key = `${world} ${exit.phase}`;
        if (cond.includes(".entered()")) continue;
        if (!unused.delete(key)) missing.push(`${key}: ${cond} (${exit.proof.join(", ")} would prove arrival)`);
      }
    }
    assert.deepEqual(missing, []);
    assert.deepEqual([...unused], [], "a place left out is gone");
    assert.ok(seen > 25, `found ${seen}`);
  });

  it("asks an encounter whose bundle only the next area loads", () => {
    for (const [world, phase, enc, squad] of SITES) {
      const exit = exits(world).find((e) => e.phase === phase);
      assert.ok(exit?.proof.includes(enc), `${world} phase ${phase}: ${enc}`);
      assert.match(exit.own.get(enc).text, new RegExp(`def entered\\(\\):\\r?\\n    return ${squad}(\\[0\\])?\\.area_entered\\(\\)`), `${world} ${enc}`);
    }
  });

  it("ends Crota's End's first phase for a party that is in the Abyss, without either spot", { skip: !findBullshcript() && "no built BullShcript checkout" }, async () => {
    const bs = await loadBullshcript();
    const file = bundlesPathFor("moon_raid_1");
    const bundles = readBundlesFile(file);
    const { slices } = JSON.parse(readFileSync(file, "utf8"));
    const active = (set) => ({ type: "active_bundles", bundles: slices.find((s) => s.slice_set === set).bundles });
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, "moon_raid_1")), bundles);
    const session = await ActivitySession.create({ activity: "moon_raid_1", bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts });
    const phases = [];
    const send = (msg) => phases.push(...session.handle(msg).filter((m) => m.type === "phase").map((m) => m.name));
    const run = (seconds) => { for (let i = 0; i < seconds * 10; i++) send({ type: "tick", now: session.ticks + 1 }); };
    // As the host does: the start slice set's bundles before start (region 16, which does not load the Abyss).
    send(active(16));
    send({ type: "start" });
    send({ type: "player_spawned", key: "0" });
    const trigger = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle }))).find((r) => r.name === "raid1_hellmouth_descent_phase.pt_raid1_hellmouth_descent");
    run(5);
    send({ type: "trigger", bundle: trigger.bundle, type_index: trigger.typeIndex });
    run(120);
    assert.ok(!phases.includes("raid1_abyss_maze_phase"), `held on the Hellmouth: ${phases}`);
    send(active(0));
    run(5);
    assert.ok(phases.includes("raid1_abyss_maze_phase"), `${phases}`);
    // after a hard wipe everyone respawns behind: an area counts again only when the host reports it
    send({ type: "hard_wipe" });
    assert.equal(session.areas.size, 0);
  });
});
