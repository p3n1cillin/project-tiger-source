// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// What a Ghost scans: a ghost link, a row of type 63 (gl_*, *_ghost_link). In every activity, whatever the row settings.
// No script type names such a row, so a member is given it by bundle and name. Declare it as an interactable_incident_listener
// il_*: BullShcript takes any other member with no row of its own name for a mistake.
//
//   <il_*>.bind_scan("0x36F21793", name)   the bundle as text: a script's own numbers are too coarse for it
//   <il_*>.bind_scan("0x14D44D70", list, n)      the n-th of a list
//   <il_*>.start_scan()      it can be scanned, once
//   <il_*>.stop_scan()       it cannot
//   <il_*>.is_scanned()      somebody's Ghost has scanned it since start_scan()

// The host's arrival cushion (script_bridge.rs DEFAULT_ARRIVAL_CUSHION_S, D1_AH_SCRIPTS_ARRIVAL_CUSHION): how long after the
// client arrived it may still be taking the area's full row list, so how long an offer made in that window waits before it
// goes out once more.
export const REPEAT_SECONDS = 20;

const byWriter = new WeakMap();
const installed = new WeakSet();

export class GhostScans {
  constructor(runtime, bundles, itemKey) {
    this.bundles = bundles;
    this.itemKey = itemKey;
    // Per row the number of its last start_scan(), never set back: a scan of before a wipe is not one of after it.
    this.epochs = new Map();
    this.said = new Map();
    // The members bind_scan() gave their row.
    this.bound = new Set();
    // Per bound row the row itself and whether a member's scan verb has it enabled: what arrived() offers again.
    this.live = new Map();
    // The last arrival's time (the runtime's seconds) and the rows whose offer went out within REPEAT_SECONDS of it: an offer
    // made while the client was still taking the area's rows is lost, so it goes out once more, only if the client still says
    // nothing of the number.
    this.arrivalAt = undefined;
    this.repeats = new Map(); // key -> { row, due }
    byWriter.set(runtime.writer, this);
    this.runtime = runtime;
    this.writer = runtime.writer;
  }

  // The host's ghost_scan: what the client says of the row.
  take(msg, row) {
    this.said.set(this.itemKey(row.bundle, row.typeIndex), { done: Boolean(msg.done), epoch: Number(msg.epoch) });
  }

  // The client has arrived in an area (active_bundles): the offer of a link it was moving when it was made is wiped
  // by the full row list it takes with the move, so every enabled link the client has said nothing of yet goes out
  // again with a new number, once per arrival. Only one it has not spoken of at its number: a scan under way (the
  // client has said something of it) is not cut, and a finished one is never offered again.
  arrived(at = this.runtime.now) {
    this.arrivalAt = at;
    this.repeats.clear(); // the offers below cover what a pending repeat would
    for (const [key, link] of this.live) {
      if (!link.enabled || this.said.get(key)?.epoch === (this.epochs.get(key) ?? 0)) continue;
      this.epochs.set(key, (this.epochs.get(key) ?? 0) + 1);
      this.writer.set(link.row, { kind: "ghostLink", state: { enabled: true, epoch: this.epochs.get(key) } }, "ghost link arrived()");
    }
  }

  // After the scripts' tick: an offer made within REPEAT_SECONDS of the arrival goes out once more, once, only if the client
  // still says nothing of the number: a scan under way is not cut, a finished or stopped one is not offered.
  tick() {
    for (const [key, { due }] of this.repeats) {
      if (this.runtime.now < due) continue;
      this.repeats.delete(key);
      const link = this.live.get(key);
      if (!link?.enabled || this.said.get(key)?.epoch === (this.epochs.get(key) ?? 0)) continue;
      this.epochs.set(key, (this.epochs.get(key) ?? 0) + 1);
      this.writer.set(link.row, { kind: "ghostLink", state: { enabled: true, epoch: this.epochs.get(key) } }, "ghost link repeat()");
    }
  }
}

export function installGhostScanVerbs(bs) {
  if (installed.has(bs.nativeRegistry)) return;
  installed.add(bs.nativeRegistry);
  const keyOf = (self) => byWriter.get(self.writer).itemKey(self.row.bundle, self.row.typeIndex);
  const isScan = (self) => self.row !== undefined && self.row.typeId === self.types.GhostLink;
  bs.nativeRegistry.verb("bind_scan", (self, args) => {
    const [bundle, name] = [Number(args[0]) >>> 0, args[2] === undefined ? String(args[1]) : `${args[1]}[${Number(args[2])}]`];
    const row = byWriter.get(self.writer).bundles?.find((b) => b.bundle >>> 0 === bundle)?.rows.find((r) => r.typeId === self.types.GhostLink && r.name === name);
    if (row) {
      const scans = byWriter.get(self.writer), key = scans.itemKey(bundle, row.typeIndex);
      self.row = { bundle, name, typeId: row.typeId, typeIndex: row.typeIndex };
      scans.bound.add(self.path);
      scans.live.set(key, { row: self.row, enabled: scans.live.get(key)?.enabled === true });
    }
    self.writer.note(`${self.path}:bind_scan(${name}) ${row ? `-> t${row.typeId}#${row.typeIndex}` : "(no such ghost link)"}`);
    return true;
  });
  const scan = (enabled) => (self, _args, method) => {
    if (!isScan(self)) {
      self.writer.note(`${self.path}:${method}() (not a ghost link)`);
      return true;
    }
    const scans = byWriter.get(self.writer), { epochs } = scans, key = keyOf(self);
    if (enabled) epochs.set(key, (epochs.get(key) ?? 0) + 1);
    scans.live.set(key, { row: self.row, enabled });
    if (!enabled) {
      scans.repeats.delete(key);
    } else if (scans.arrivalAt !== undefined && scans.runtime.now - scans.arrivalAt < REPEAT_SECONDS) {
      // The offer went out within the arrival cushion of it: the client may still be taking the area's rows, so one more goes
      // out a cushion after the arrival.
      scans.repeats.set(key, { row: self.row, due: scans.arrivalAt + REPEAT_SECONDS });
    }
    self.writer.set(self.row, { kind: "ghostLink", state: { enabled, epoch: epochs.get(key) ?? 0 } }, `ghost link ${method}()`);
    return true;
  };
  bs.nativeRegistry.verb("start_scan", scan(true));
  bs.nativeRegistry.verb("stop_scan", scan(false));
  bs.nativeRegistry.verb("is_scanned", (self) => {
    if (!isScan(self)) return false;
    const { said, epochs } = byWriter.get(self.writer), key = keyOf(self);
    return said.get(key)?.done === true && said.get(key).epoch === epochs.get(key);
  });
}
