#!/usr/bin/env node
// SPDX-FileCopyrightText: Copyright 2027 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Dead ends: plays every world's phases with a client that reports some squads (so the scripts know reports flow) but never the ones,
// the object uses or the triggers of the chosen kind, and prints every step that then waits for good. To be judged by reading: a boss or
// a place to walk to holds by design. Offline, synthetic: not in-game.
//
//   node tools/dead-ends.mjs [--mute squads|half|objects|triggers] [--seed N] [--world W]...
//
// One JSON line per hold, then one per world. Needs D1_BUNDLES_DIR and a built BullShcript.

import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { listWorlds, openWorld } from "./sandbox.mjs";

const HOLD = 330; // s the same waits stand: longer than every clock of ours (60 s unreported, 240 s idle)
const PHASE_MOST = 2400; // s
const MUTES = {
  // every squad but the bosses
  squads: (client, key) => !client.isBoss(client.rows.get(key).row),
  // about half of them, another half with another seed
  half: (client, key, seed) => !client.isBoss(client.rows.get(key).row) && ((client.session.api.fnv1(`${key} ${seed}`) >>> 0) >>> 7) % 2 === 0,
};
const KIND = { objects: ["object", "device"], triggers: ["trigger", "monitor"] };

// The holds of one world: [{ world, phase, t, waits: ["thread: wait"], muted: [row names let go of] }].
export async function deadEnds({ world, mute = "squads", seed = 1, onHold = () => {} }) {
  const client = await openWorld({ world, auto: true, maps: "/nonexistent" });
  const holds = [];
  const heard = new Set(); // rows that are reported after all: a hold on them was told
  const quiet = new Map(); // muted squads the script placed: key -> [item, bodies]
  const silent = (key) => client.rows.has(key) && !heard.has(key)
    && (MUTES[mute] ? client.rows.get(key).kind === "squad" && MUTES[mute](client, key, seed) : KIND[mute].includes(client.rows.get(key).kind));
  const asked = new Set();
  let released = 0;
  const { stand, member, fire, monitor, use, input, targets } = client;
  // "fallen() or next_area.entered()": nobody can walk on while what the fight opens is shut, so that way out counts only after a hold
  client.targets = () => targets.call(client).filter((x) => !x.id.startsWith("area ") || released > 0
    || client.waits.some((w) => w.on.replace(/\.(?:entered|passed)\(\)$/, "") === x.id.slice(5)));
  client.stand = (key, item, want) => (silent(key) ? quiet.set(key, [item, want]) : stand.call(client, key, item, want));
  client.member = (actor, ...rest) => silent(actor.squad) || member.call(client, actor, ...rest);
  client.fire = (key) => (silent(key) ? asked.add(key) : fire.call(client, key));
  client.monitor = (key, n) => (silent(key) ? asked.add(key) : monitor.call(client, key, n));
  client.use = (key) => (silent(key) ? asked.add(key) : use.call(client, key));
  client.input = (msg) => {
    if (msg.type === "object_alive" && !msg.alive) {
      const key = [...client.rows.values()].find((r) => r.kind === "object" && r.bundle === msg.bundle >>> 0 && r.row.typeIndex === msg.type_index)?.key;
      if (silent(key)) return void asked.add(key);
    }
    input.call(client, msg);
  };
  // some squad of the world is reported: the flow is open (a count of a squad with named members can read 0)
  for (const r of client.rows.values()) {
    if (client.session.reportFlow.on) break;
    if (r.kind === "squad") client.input({ type: "squad_alive", bundle: r.bundle, type_index: r.row.typeIndex, count: 1 });
  }
  // The party stands where the encounter is that a step asks about: its scripts stand still while nobody is in its area.
  const goWhereAsked = () => {
    for (const w of client.waits) {
      if (w.thread !== "main") continue;
      for (const [, name, what] of w.on.matchAll(/(?<![\w.])(\w+)\.(\w+)\(/g)) {
        if (what === "entered" || what === "passed") continue;
        const bundle = (/^bundle_[0-9a-f]{8}$/.test(name) ? Number.parseInt(name.slice(7), 16) : client.session.api.fnv1(name)) >>> 0;
        const active = [...(client.session.activeBundles ?? [])];
        const slice = client.slices.find((x) => x.bundles.includes(bundle));
        if (slice && active.length > 0 && !active.includes(bundle)) client.areas([...new Set([...active, ...slice.bundles])]);
      }
    }
  };
  const phases = client.session.activity?.phases ?? [];
  let phase = -2;
  let began = 0;
  let since = 0;
  let last = "";
  try {
    while (!client.outcome && phases.length > 0) {
      client.tick();
      if (client.tickNo % client.hz !== 0) continue;
      if (client.phase !== phase) [phase, began, since, last, released] = [client.phase, client.t, client.t, "", 0];
      goWhereAsked();
      const waits = client.waits.filter((w) => !w.thread.startsWith("seq_cue_")).map((w) => `${w.thread}: ${w.on}`).sort();
      if (waits.join("\n") !== last) [last, since] = [waits.join("\n"), client.t];
      const most = client.t - began > PHASE_MOST;
      if (client.t - since < HOLD && !most) continue;
      const muted = [...new Set([...quiet.keys(), ...asked])].filter(silent);
      const hold = { world, phase: client.stepName(), step: phase + 1, t: Math.round(client.t - began), ...(most ? { endless: true } : {}), ...(released ? { released } : {}), waits, muted: muted.map((k) => client.name(k)) };
      holds.push(hold);
      onHold(hold);
      since = client.t;
      if (muted.length > 0 && !most) {
        released++;
        for (const key of muted) heard.add(key);
        for (const [key, [item, want]] of quiet) if (muted.includes(key)) client.stand(key, item, want);
        quiet.clear();
        asked.clear();
      } else if (phase + 1 < phases.length) client.act({ do: "phase", index: phase + 1 });
      else break;
    }
  } finally {
    client.close();
  }
  return { world, outcome: client.outcome ?? "held", phases: phases.length, seconds: Math.round(client.t), holds };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const all = (name) => process.argv.flatMap((a, i) => (a === name ? [process.argv[i + 1]] : []));
  const mute = all("--mute")[0] ?? "squads";
  if (!MUTES[mute] && !KIND[mute]) throw new Error("--mute wants squads, half, objects or triggers");
  const worlds = all("--world").length > 0 ? all("--world") : listWorlds("/nonexistent").map((w) => w.world);
  for (const world of worlds) {
    const began = Date.now();
    const say = (x) => process.stdout.write(`${JSON.stringify(x)}\n`);
    try {
      const { holds, ...sum } = await deadEnds({ world, mute, seed: Number(all("--seed")[0] ?? 1), onHold: say });
      say({ ...sum, holds: holds.length, ms: Date.now() - began });
    } catch (error) {
      say({ world, error: String(error.stack).slice(0, 400) });
    }
  }
}
