// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// OPT-IN (D1_AH_SCRIPTS_NAMED_SQUADS=1): squads and their named members as the activity host serves them.
//
// A named member is an Actor row named <squad>__<member> beside its Squad row in the same bundle (sq_tank__tank,
// sq_bossbattle_boss01__servitor, sq_objective_fallen01d__shank01). Two things go wrong without this, both seen in
// Devil's Lair on 56578 (emulator bec4647); the third behaviour, squadCount(), is
// D1_AH_SCRIPTS_SQUAD_COUNTS=1 (below):
//
//   - A squad whose script places only its members (place_shanks(): each __shankNN.place(), never the squad) leaves
//     the squad row never placed, and the host serves a never-placed squad as the client's default (row_encoders.rs
//     "squad": no objective, task -1). Its members took no orders and stayed where they spawned. Here such a squad
//     goes out placed (placedAt) once one of its members is placed, with the objective and task its script gave it.
//
//   - A squad every cell of which is a named member (sq_tank: one cell, __tank; sq_bossbattle_boss01: one cell,
//     __servitor) went out from place() with an unnamed body in that cell, and the script's placement of the member
//     made a second one: two Walkers (the first on the ground, not in the skiff) and two Sepiks (the first early,
//     before the adds were down). Here such a squad's place() sends no unnamed bodies and places each of its members
//     the script has neither placed nor held back (a member the script sent placed: false, as the boss battle does
//     with its boss until the adds are down, waits for its own place()).
//
// Observed: two or more members of one Shank squad placed in the same update can leave the first unspawned, out of
// reach and counted alive (#1508). So where such a squad's place() places its members here, they go out one per
// update, SHANK_SPACING s apart, after the squad row.
//
// With D1_AH_SCRIPTS_SQUAD_COUNTS=1 as well (session.mjs), a named-member squad's count follows its members' own
// reports. Devil's Lair's sq_bossbattle_boss01 read 0 just after the fight's first set_task while __servitor's own
// report (actor_state) said alive before and after, and the script ends the strike on alive_count() == 0: it ended
// with Sepiks standing. So a squad's count of 0 goes in as the number of its named members last reported alive
// (generation > 0, not failed), when there are any (squadCount). The client's 0 can also come a moment BEFORE the
// member's own death report (the Walker's squad, sq_tank): then nothing would send the 0 again and the door after
// the Walker stayed shut. So when a member goes down and its squad's last count from the client was 0, the squad's
// count goes in again (reportMember's answer), now without that member.
//
// A squad with unnamed cells as well (sq_objective_fallen03c: three cells, one __captain_major) is left as its script
// placed it. Names and cells come from the content export (rows' name and cells); with no names nothing changes.

const isPlaced = (s) =>
  (s.wave ?? 0) > 0 ||
  (s.bodies ?? 0) > 0 ||
  (s.roster ?? []).some((n) => n > 0) ||
  (s.placedAt ?? null) !== null;

const SHANK_SPACING = 1; // s
const keyOf = (item) => `${item.bundle >>> 0}:${item.typeIndex}`;

export class NamedMembers {
  // bundles: the session's content (ActivityBundleTag[] with row names); types: the 56578 type ids.
  constructor(bundles, types) {
    this.squadOf = new Map(); // actor key -> squad key
    this.squads = new Map(); // squad key -> { cells, members: [actor typeIndex] }
    for (const tag of bundles ?? []) {
      const squads = new Map();
      for (const r of tag.rows ?? []) {
        if (r.typeId === types.Squad && r.name) squads.set(r.name, r);
      }
      for (const r of tag.rows ?? []) {
        const at = r.typeId === types.Actor && r.name ? r.name.lastIndexOf("__") : -1;
        const sq = at > 0 ? squads.get(r.name.slice(0, at)) : undefined;
        if (!sq) continue;
        const squadKey = `${tag.bundle >>> 0}:${sq.typeIndex}`;
        this.squadOf.set(`${tag.bundle >>> 0}:${r.typeIndex}`, squadKey);
        const entry = this.squads.get(squadKey) ?? { cells: (sq.cells ?? []).length, members: [] };
        entry.members.push(r.typeIndex);
        if (/__shank\d*$/.test(r.name)) entry.shanks = (entry.shanks ?? 0) + 1;
        this.squads.set(squadKey, entry);
      }
    }
    this.actorTypeId = types.Actor;
    this.state = new Map(); // squad key -> { item, state, memberPlaced }
    this.actorSet = new Map(); // actor key -> the script's last placed (true/false), or "ours"
    this.memberAlive = new Map(); // actor key -> the client's last member report: alive or not
    this.clientCount = new Map(); // squad key -> the client's own last count (before squadCount), this placement
    this.queue = new Map(); // squad key -> { at, changes }: a Shank squad's members still to be placed
  }

  // The queued member placements whose turn has come: at most one per squad.
  due(now) {
    const out = [];
    for (const [key, q] of this.queue) {
      if (now < q.at) continue;
      out.push(q.changes.shift());
      q.at = now + SHANK_SPACING;
      if (q.changes.length === 0) this.queue.delete(key);
    }
    return out;
  }

  // A hard wipe: what has not gone out yet is not placed.
  wiped() {
    for (const q of this.queue.values()) for (const c of q.changes) this.actorSet.delete(keyOf(c.item));
    this.queue.clear();
  }

  // The client's own report on a named member (actor_state): alive = a unit, generation > 0, not failed. Returns the
  // squad ({bundle, typeIndex}) whose count goes in again: the member went down after its squad's client count of 0.
  reportMember(item, alive) {
    const key = keyOf(item);
    const was = this.memberAlive.get(key);
    this.memberAlive.set(key, alive);
    const squadKey = this.squadOf.get(key);
    if (was !== true || alive || squadKey === undefined || this.clientCount.get(squadKey) !== 0) return undefined;
    return { bundle: item.bundle >>> 0, typeIndex: Number(squadKey.split(":")[1]) };
  }

  // A new placement of a squad: its last client count and its members' alive reports are from the wave before. A
  // stale alive=true would otherwise hold the squad's 0 off for good (squadCount) and block alive_count() == 0.
  placed(item) {
    this.clientCount.delete(keyOf(item));
    for (const m of this.squads.get(keyOf(item))?.members ?? []) this.memberAlive.delete(`${item.bundle >>> 0}:${m}`);
  }

  // A squad's reported count as the scripts read it: 0 holds only when none of its named members is reported alive.
  squadCount(item, count) {
    this.clientCount.set(keyOf(item), count);
    if (count !== 0) return count;
    const sq = this.squads.get(keyOf(item));
    if (!sq) return count;
    return sq.members.filter((m) => this.memberAlive.get(`${item.bundle >>> 0}:${m}`) === true).length;
  }

  get size() {
    return this.squadOf.size;
  }

  // Rewrites one step's changes in place; returns notes for the log.
  apply(changes, now = 0) {
    const notes = [];
    // 1. what the script said about members in this step
    for (const c of changes) {
      if (c.kind !== "actor" || !c.item || typeof c.state?.placed !== "boolean") continue;
      const key = keyOf(c.item);
      if (this.actorSet.get(key) !== "ours" || c.state.placed === false) this.actorSet.set(key, c.state.placed);
      const queued = c.state.placed === false ? this.queue.get(this.squadOf.get(key)) : undefined;
      if (queued) queued.changes = queued.changes.filter((x) => keyOf(x.item) !== key);
      if (queued?.changes.length === 0) this.queue.delete(this.squadOf.get(key));
      const squadKey = c.state.placed ? this.squadOf.get(key) : undefined;
      if (squadKey) {
        const known = this.state.get(squadKey) ?? {};
        known.memberPlaced = true;
        this.state.set(squadKey, known);
      }
    }
    // 2. a squad of named members only: its cells are its members
    const add = [];
    for (const c of changes) {
      if (c.kind !== "squad" || !c.item) continue;
      const key = keyOf(c.item);
      const sq = this.squads.get(key);
      const st = c.state ?? {};
      if (!sq || sq.cells === 0 || sq.members.length < sq.cells) continue;
      if (!((st.bodies ?? 0) > 0 || (st.roster ?? []).some((n) => n > 0))) continue;
      c.state = {
        ...st,
        bodies: 0,
        placedAt: st.placedAt ?? 1,
        roster: (st.roster ?? new Array(sq.cells).fill(0)).map(() => 0),
      };
      for (const m of sq.members) {
        const actorKey = `${c.item.bundle >>> 0}:${m}`;
        if (this.actorSet.has(actorKey)) continue;
        this.actorSet.set(actorKey, "ours");
        const change = {
          item: { bundle: c.item.bundle, typeId: this.actorTypeId, typeIndex: m },
          kind: "actor",
          state: { carried: false, placed: true },
        };
        if (sq.shanks > 1) {
          const q = this.queue.get(key) ?? { at: now, changes: [] };
          q.changes.push(change);
          this.queue.set(key, q);
        } else add.push(change);
        notes.push(`named members: squad ${key} placed as its member ${m} (no unnamed body)`);
      }
      const known = this.state.get(key) ?? {};
      known.memberPlaced = true;
      this.state.set(key, known);
    }
    changes.push(...add, ...this.due(now));
    // 3. a squad one of whose members is placed goes out placed
    const seen = new Set();
    for (const c of changes) {
      if (c.kind !== "squad" || !c.item) continue;
      const key = keyOf(c.item);
      seen.add(key);
      const known = this.state.get(key) ?? {};
      if (known.memberPlaced && !isPlaced(c.state ?? {})) {
        c.state = { ...c.state, placedAt: 1 };
      }
      this.state.set(key, { ...known, item: c.item, state: c.state });
    }
    for (const [key, known] of this.state) {
      if (seen.has(key) || !known.memberPlaced || !known.state || isPlaced(known.state)) continue;
      known.state = { ...known.state, placedAt: 1 };
      changes.unshift({ item: known.item, kind: "squad", state: known.state });
      notes.push(`named members: squad ${key} placed with its member (its objective and task go out)`);
    }
    return notes;
  }
}
