// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Winter's Run's Vex clouds: a cloud stays for as long as the scripts leave it there, so they take each one away after a while.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

// Every squad that is placed stands and falls 2 s later; a cloud stands and never falls. Players' own steps are assisted.
// Until the phase is over and 20 s have gone since the last of `names` came (at most 600 s).
async function play(world, phaseIndex, over, names) {
  const folder = fileURLToPath(new URL(`../../../ps4/scripts/56578/${world}/`, import.meta.url));
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, folder), bundles);
  const session = await ActivitySession.create({ activity: world, phaseIndex, bs, scripts, bundles, emit: () => {}, incidents: IncidentTable.load(),
    assist: { kinds: new Set(["trigger", "interactable", "ready"]), seconds: 5 } });
  assert.deepEqual(session.loaded().compile_errors, []);
  const rows = new Map(bundles.bundles.flatMap((b) => b.rows.filter((r) => r.typeId === session.types.Squad).map((r) => [`${b.bundle}:${r.typeIndex}`, { bundle: b.bundle, ...r }])));
  const clouds = new Map(), phases = [], up = [];
  let now = 0;
  const send = (msg) => {
    for (const m of session.handle(msg)) {
      if (m.type === "phase") phases.push(m.name);
      for (const c of m.type === "rows" ? m.changes : []) {
        const r = c.kind === "squad" ? rows.get(`${c.item.bundle}:${c.item.typeIndex}`) : undefined;
        if (!r) continue;
        const cloud = /cloud/.test(r.name);
        if (c.state.bodies > 0 && !clouds.has(r.name) && !up.some((u) => u.r === r)) {
          if (cloud) clouds.set(r.name, { from: now / session.tickHz });
          up.push({ r, at: now, cloud });
        } else if (cloud && !c.state.bodies && clouds.has(r.name)) clouds.get(r.name).to ??= now / session.tickHz;
      }
    }
  };
  const tell = (type, r, more) => send({ type, bundle: r.bundle, type_index: r.typeIndex, ...more });
  send({ type: "start" });
  send({ type: "player_spawned", key: "0" });
  const played = () => phases.includes(over) && names.every((n) => clouds.has(n) && now > (clouds.get(n).from + 20) * session.tickHz);
  while (now < 600 * session.tickHz && !played()) {
    send({ type: "tick", now: ++now });
    for (const u of up) {
      if (!u.told) { u.told = true; tell("squad_alive", u.r, { count: 1 }); }
      if (!u.cloud && !u.fell && now > u.at + 2 * session.tickHz) { u.fell = true; tell("squad_tally", u.r, { tally: [1] }); tell("squad_alive", u.r, { count: 0 }); }
    }
  }
  return { clouds, phases };
}

const CLOUDS = [
  ["venus_portal_2", 1, "phase_dock_objective01", ["sq_ledge_cloud"]],
  ["venus_portal_2", 3, "phase_technogod_goto", ["sq_cloud01", "sq_cloud02", "sq_cloud03"]],
  ["venus_portal_2_redux", 1, "phase_dock_objective1_redux", ["sq_bottom_cloud"]],
  ["venus_portal_2_redux", 3, "phase_technogod_goto_redux", ["sq_cloud01", "sq_cloud02", "sq_cloud03", "sq_cloud04"]],
];
for (const [world, phase, over, names] of CLOUDS) {
  const skip = !findBullshcript() ? "built compiler unavailable" : !bundlesPathFor(world) ? "world content export unavailable" : false;
  test(`${world}, phase ${phase}: ${names.join(", ")} go 12 s after they came`, { skip }, async () => {
    const { clouds, phases } = await play(world, phase, over, names);
    assert.ok(phases.includes(over), `the strike goes on: ${phases.join(", ")}`);
    // the strike runs on meanwhile, so clouds of the next phase may have come as well
    for (const name of names) {
      const { from, to } = clouds.get(name) ?? {};
      assert.ok(to - from >= 12 && to - from < 14, `${name}: placed at ${from} s, gone at ${to} s`);
    }
  });
}
