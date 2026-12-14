// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A mission replayed offline with ONLY the messages the activity host really sends, and no lab assist: player_spawned, the player
// triggers (each fired once, a few seconds into the phase), a cinematic's end, an interaction with the object a phase's button
// objective is bound to, and squad_alive reports (a placed squad seen with its members, then all of them gone in one report; the
// session derives the kills from that). Not a test file: the story tests import it. Offline, synthetic: nothing here says a trigger
// fires or a squad dies in game.

import { join } from "node:path";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, readBundlesFile } from "../src/session.mjs";

// options: world, scripts (the ps4/scripts/56578 folder), exportPath, maxSeconds, trigDelay (s into a phase before its triggers fire),
// kills (derive kills from squad_alive), mute (regex on a squad's row name: the host never reports that squad), zero (regex: the host only ever reports that squad with no members), fire (name => bool: which player triggers the player walks into; default all)
export async function hostPlay({ world, scripts, exportPath, maxSeconds = 1500, trigDelay = 8, kills = true, mute = null, zero = null, fire = () => true }) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(exportPath);
  const list = bundles.bundles ?? bundles;
  const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(scripts, world)), bundles);
  const session = await ActivitySession.create({
    activity: world, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), killsFromAlive: kills, phaseIndex: 0, scripts: synth.scripts,
  });
  const nameOf = (bundle, typeIndex, typeId) => list.find((b) => b.bundle === bundle)?.rows.find((r) => r.typeIndex === typeIndex && r.typeId === typeId)?.name;
  const triggers = list.flatMap((b) => b.rows.filter((r) => r.typeId === 29 && fire(r.name)).map((r) => ({ bundle: b.bundle, name: r.name, type_index: r.typeIndex })));
  const phases = [];
  const placed = []; // every placement: { t, name, bodies, objective, task }
  const devices = new Map(); // object row name -> device positions in the order sent
  const pending = new Map();
  const once = new Set();
  let phase = "", phaseAt = 0, done = false, t = 0;
  const scan = (msgs) => {
    for (const m of msgs) {
      if (m.type === "phase") { phase = m.name; phaseAt = t; phases.push([m.name, Math.round(t * 10) / 10]); }
      if (m.type === "activity_complete") done = true;
      if (m.type !== "rows") continue;
      for (const c of m.changes) {
        if (c.kind === "squad" && c.state?.placedAt !== undefined && c.state.bodies > 0) {
          const k = `${c.item.bundle}:${c.item.typeIndex}`;
          const p = pending.get(k);
          if (!p || p.placedAt !== c.state.placedAt) {
            pending.set(k, { at: t, bundle: c.item.bundle, killedByScript: false, n: c.state.bodies, placedAt: c.state.placedAt, stage: 0, type_index: c.item.typeIndex });
            placed.push({ bodies: c.state.bodies, name: nameOf(c.item.bundle, c.item.typeIndex, 1), objective: c.state.objective !== undefined, t, task: c.state.task });
          } else if (c.state.killed !== undefined) p.killedByScript = true;
        }
        if (c.kind === "object" && c.state?.device !== undefined) {
          const n = nameOf(c.item.bundle, c.item.typeIndex, 4);
          if (!devices.has(n)) devices.set(n, []);
          devices.get(n).push(c.state.device.position);
        }
      }
    }
  };
  const send = (m) => scan(session.handle(m));
  send({ type: "start" });
  send({ key: "0", type: "player_spawned" });
  const hz = session.tickHz;
  for (let i = 1; i <= maxSeconds * hz && !done; i++) {
    t = i / hz;
    send({ now: i, type: "tick" });
    if (t - phaseAt > trigDelay) {
      for (const tr of triggers) if (!once.has(tr.name)) { once.add(tr.name); send({ bundle: tr.bundle, type: "trigger", type_index: tr.type_index }); }
    }
    if (phase && t - phaseAt > 6) {
      for (const b of list) {
        for (const r of b.rows) {
          if (!r.name.startsWith(`${phase}.`)) continue;
          if (r.typeId === 6 && r.name.endsWith("._cinematic") && !once.has(r.name)) { once.add(r.name); send({ bundle: b.bundle, type: "cinematic_finished", type_index: r.typeIndex }); }
          // a button objective's binding row (type 61) names the interaction
          if (r.typeId === 61 && r.name.endsWith("._object") && r.importIdent !== undefined && t - phaseAt > 12 && !once.has(r.name)) { once.add(r.name); send({ names: [r.importIdent], type: "interaction" }); }
        }
      }
    }
    for (const p of pending.values()) {
      if (mute && mute.test(nameOf(p.bundle, p.type_index, 1) ?? "")) continue;
      if (p.stage === 0 && t - p.at > 3) { p.stage = 1; send({ bundle: p.bundle, count: zero && zero.test(nameOf(p.bundle, p.type_index, 1) ?? "") ? 0 : p.n, type: "squad_alive", type_index: p.type_index }); }
      else if (p.stage === 1 && t - p.at > 14 && !p.killedByScript) { p.stage = 2; send({ bundle: p.bundle, count: 0, type: "squad_alive", type_index: p.type_index }); }
    }
  }
  const waiting = session.runtime.debugSnapshot().threads.filter((x) => x.state !== "dead").map((x) => String(x.waitingOn));
  return { devices, done, phase, phases, placed, seconds: t, waiting };
}
