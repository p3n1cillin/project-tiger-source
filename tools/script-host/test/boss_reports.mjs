// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// What a replay's client says about the bosses. The shared wait on a squad (tools/strike-gen/carry.mjs) never carries a boss on: it waits for
// the client to report it alive and then down to 0, and the lab assist does not answer was_reported_alive() (it is the client's). A replay with no
// client therefore reports each boss squad the script places, as a client would: a count of 1 once the squad has bodies, then 0 after FALL_AFTER
// script seconds (ours: a replay value). Every other squad is left unreported, so the wait carries it on after 60 s with its script line.

import { bossTest } from "../tools/strike-gen/carry.mjs";

const FALL_AFTER = 30; // script seconds (ours, a replay value)

// session: the ActivitySession; bundles: its content export. Returns observe(out), to call with each tick's messages.
export function bossReporter(session, bundles) {
  const isBoss = bossTest();
  const bosses = new Map();
  for (const { bundle, rows } of bundles.bundles) for (const r of rows) if (r.typeId === 1 && isBoss(r)) bosses.set(`${bundle >>> 0}:${r.typeIndex}`, r);
  const state = new Map(); // key -> time the 1 was reported, or "down"
  return {
    observe(out) {
      const now = session.runtime.now;
      for (const m of out) {
        if (m.type !== "rows") continue;
        for (const c of m.changes) {
          if (c.kind !== "squad" || !(c.state.bodies > 0)) continue;
          const key = `${c.item.bundle >>> 0}:${c.item.typeIndex}`;
          if (!bosses.has(key) || state.has(key)) continue;
          state.set(key, now);
          session.handle({ bundle: c.item.bundle, count: 1, type: "squad_alive", type_index: c.item.typeIndex });
        }
      }
      for (const [key, at] of state) {
        if (at === "down" || now - at < FALL_AFTER) continue;
        state.set(key, "down");
        const [bundle, typeIndex] = key.split(":").map(Number);
        session.handle({ bundle, count: 0, type: "squad_alive", type_index: typeIndex });
      }
    },
  };
}
