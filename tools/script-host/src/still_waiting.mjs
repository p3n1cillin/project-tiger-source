// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Says in the log what a mission step waits on when it does not end: where a player is stuck, and why.

// s into a step
const TELL_AT = [180, 600];
const EVERY = 15; // s between looks: a snapshot describes every thread
const AT_MOST = 6;

export class StillWaiting {
  constructor(runtime, phaseName, log) {
    Object.assign(this, { log, phaseName, runtime });
    this.phase = undefined;
    this.next = 0;
  }

  tick() {
    const { now, phaseIndex } = this.runtime;
    if (this.phase !== phaseIndex) {
      Object.assign(this, { began: now, phase: phaseIndex, since: new Map(), told: 0 });
    } else if (now < this.next || this.told === TELL_AT.length) return;
    this.next = now + EVERY;
    const since = new Map();
    for (const t of this.runtime.debugSnapshot().threads) {
      if (t.state === "dead" || !t.waitingOn || t.waitingOn.startsWith("until time")) continue;
      const id = `${t.name} on ${t.waitingOn}`;
      since.set(id, this.since.get(id) ?? now);
    }
    this.since = since;
    if (now - this.began < TELL_AT[this.told]) return;
    this.told += 1;
    // What this step began, the longest wait first; what waited before it (ambient fights) does not hold it.
    const own = [...since].filter(([, at]) => at > this.began).sort((a, b) => a[1] - b[1]).map(([id]) => id);
    const list = own.length > 0 ? own : [...since.keys()];
    this.log(`still in step ${phaseIndex} "${this.phaseName(phaseIndex)}" after ${Math.round(now - this.began)} s, waiting: ${
      list.slice(0, AT_MOST).join("; ") || "nothing"}${list.length > AT_MOST ? `; and ${list.length - AT_MOST} more` : ""}`);
  }
}
