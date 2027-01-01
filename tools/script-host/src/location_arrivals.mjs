// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A player trigger bound to a location asks for a player in that whole area. Some steps wait for nothing else, so a report that never came
// would hold the mission for good. The host knows the area each client is in (active_bundles): a trigger still unreported this long after
// both the arming and the arrival counts as tripped.

export const ARRIVED_FOR = 30; // s, ours: time for the client's own report, and for the way from the area's edge

export class LocationArrivals {
  constructor(api, runtime, types, slices = [], bundleArea, log) {
    Object.assign(this, { api, bundleArea, log, runtime, types });
    // the area (slice set by eight) of each location, by the name hash of the location's row, without its phase
    this.areaOf = new Map(slices.map((s) => [s.region_hash >>> 0, Math.floor(s.slice_set / 8)]));
    this.since = new Map(); // area -> since when a client is in it
    this.armed = new Map(); // trigger -> { arm: its arming, at }
  }

  // The bundles of the areas the clients are in now. A bundle of several areas says nothing.
  present(bundles) {
    const now = new Set(bundles.map((b) => this.bundleArea.get(b)).filter((a) => a !== undefined));
    this.since = new Map([...now].map((a) => [a, this.since.get(a) ?? this.runtime.now]));
  }

  wiped() {
    this.since.clear();
  }

  tick() {
    if (this.since.size === 0) return;
    const { now } = this.runtime;
    for (const { row, watched } of this.runtime.objects) {
      if (row?.typeId !== this.types.PlayerTrigger || watched?.typeId !== this.types.Location) continue;
      const state = this.runtime.journal.last("playerTrigger", { bundle: row.bundle, typeId: row.typeId, typeIndex: row.typeIndex })?.state;
      const key = this.api.itemKey(row.bundle, row.typeIndex);
      if (state?.enabled !== true || this.runtime.world.at(key)?.triggerFiredAt !== undefined) {
        this.armed.delete(key);
        continue;
      }
      if (this.armed.get(key)?.arm !== state.armedAt) this.armed.set(key, { arm: state.armedAt, at: now });
      const there = this.since.get(this.areaOf.get(this.api.fnv1(watched.name.split(".").pop())));
      if (there === undefined || now - Math.max(there, this.armed.get(key).at) < ARRIVED_FOR) continue;
      this.log(`location arrivals: ${row.name} counts as tripped: a client is in ${watched.name} for ${ARRIVED_FOR} s and did not say so`);
      this.runtime.reportTriggerFired({ bundle: row.bundle, typeIndex: row.typeIndex });
    }
  }
}
