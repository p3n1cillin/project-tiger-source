// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A Vex warp gate's channel 0x175B82AA on its gate member (a row "<squad>__gate" of the one gate prefab), which recordings of
// the original send soon after the gate is placed; what it shows (the gate's glow) is expected from that, not seen. No script
// writes the gate's member, so the host does, once, when the squad is first placed.

const GATE = 1121922920;
const CHANNEL = 0x175b82aa;
// by "<bundle>/<type index>" of the member: [seconds after the placement, value], in the recording's order. Every gate not named
// here has 0.2, which is what the recordings give all the others.
const SHARED = [[0, 0.2]];
const RAMP = [[0, 0.1], [2, 0.2]];
const RECORDED = {
  "0b2207ec/27": RAMP, // the Venus pocket gate
  "8ea7860a/48": RAMP, // The Undying Mind
  "d50aa1c1/97": RAMP, // and its Taken version
  "e2e79d8e/41": [[0, 1]], // the large gate of Eye of a Gate Lord
  // recordings have these three stand and never send them the channel
  "51804887/95": [],
  "51804887/97": [],
  "ebdaafc6/110": [],
};

export const glowOf = (bundle, typeIndex) => RECORDED[`${(bundle >>> 0).toString(16).padStart(8, "0")}/${typeIndex}`] ?? SHARED;

export class GateGlow {
  constructor(bundles, types) {
    this.types = types;
    this.gates = new Map(); // "bundle:squad index" -> the member's index
    for (const { bundle, rows } of bundles) {
      const squads = new Map((rows ?? []).filter((r) => r.typeId === types.Squad).map((r) => [r.name, r.typeIndex]));
      for (const row of rows ?? []) {
        if (row.typeId !== types.Actor || row.importIdent !== GATE) continue;
        const squad = squads.get(row.name.replace(/__gate$/, ""));
        if (squad !== undefined) this.gates.set(`${bundle >>> 0}:${squad}`, row.typeIndex);
      }
    }
    this.writes = new Map(); // member -> how many it has had: the client takes a behaviour only under a new number
    this.clear();
  }

  // the row is gone from the client: the next placement writes again
  forget(row) {
    const squad = `${row.bundle >>> 0}:${row.typeIndex}`;
    if (row.typeId !== this.types.Squad || !this.lit.delete(squad)) return;
    this.queue = this.queue.filter((w) => `${w.item.bundle >>> 0}:${w.item.typeIndex}` !== `${row.bundle >>> 0}:${this.gates.get(squad)}`);
  }

  // a wipe
  clear() {
    this.lit = new Set();
    this.queue = [];
  }

  // every squad change; `now` in seconds
  saw(change, now) {
    if (change.kind !== "squad" || !(change.state?.bodies > 0)) return;
    const squad = `${change.item.bundle >>> 0}:${change.item.typeIndex}`;
    const member = this.gates.get(squad);
    if (member === undefined || this.lit.has(squad)) return;
    this.lit.add(squad);
    const item = { bundle: change.item.bundle, typeId: this.types.Actor, typeIndex: member };
    for (const [after, value] of glowOf(item.bundle, member)) this.queue.push({ at: now + after, item, value });
  }

  due(now) {
    const out = [];
    this.queue = this.queue.filter((w) => {
      if (w.at > now) return true;
      const key = `${w.item.bundle >>> 0}:${w.item.typeIndex}`;
      const incarnation = (this.writes.get(key) ?? 0) + 1;
      this.writes.set(key, incarnation);
      out.push({ item: w.item, kind: "actor", state: { placed: true, behaviour: { incarnation, channels: [{ id: CHANNEL, values: [w.value] }] } } });
      return false;
    });
    return out;
  }
}
