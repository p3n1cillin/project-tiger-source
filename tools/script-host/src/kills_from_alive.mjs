// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// OPT-IN (D1_SCRIPTS_KILLS_FROM_ALIVE=1): kills derived from the client's enemy-status reports.
//
// The activity host sends `squad_alive` (udt 6 live counts) but never the `squad_kill` / `kill` messages BullShcript's kill
// listeners count. With the knob on, a `squad_alive` whose count is lower than the last count for that squad is read as that many
// members lost, and each lost member is credited the way the two messages would have been. This is a DERIVATION, not the client's own
// kill report: it cannot tell who killed a member, and it can be wrong when a member leaves the count without being killed (a squad
// the script removes, a member that despawns, a report that skips a placement). What it never credits:
//   - the first report for a squad (there is nothing to compare with);
//   - a count going up or staying the same;
//   - a squad the script placed again (the count restarts: the next report is a first report);
//   - a squad the script killed with squad.kill() (the drop that follows is the script's own, not a player's), until it is placed again;
//   - anything after the rows were cleared (a hard wipe or a phase reset): every squad starts over.
// A drop of several members in one report credits each of them.

export class KillsFromAlive {
  // options: { identOf(key) -> import identifier or undefined, squadKill(ident), kill(details), log(text) }
  constructor({ identOf, squadKill, kill, log }) {
    this.identOf = identOf;
    this.squadKill = squadKill;
    this.kill = kill;
    this.log = log ?? (() => undefined);
    this.squads = new Map(); // key -> { last, placedAt, killed, muted }
  }

  state(key) {
    let s = this.squads.get(key);
    if (!s) {
      s = { killed: undefined, last: undefined, muted: false, placedAt: undefined };
      this.squads.set(key, s);
    }
    return s;
  }

  // A squad_alive report. Returns how many members it credited.
  onAlive(key, count) {
    const s = this.state(key);
    const previous = s.last;
    s.last = count;
    if (previous === undefined || !(count < previous)) return 0;
    if (s.muted) {
      this.log(`kills-from-alive: ${key} -${previous - count} not credited (the script removed this squad)`);
      return 0;
    }
    const lost = previous - count;
    const ident = this.identOf(key);
    for (let i = 0; i < lost; i += 1) {
      if (ident !== undefined) this.squadKill(ident);
      this.kill(minimalKillDetails());
    }
    this.log(
      `kills-from-alive: ${key} -${lost} (${previous} -> ${count}) credited` +
        (ident === undefined ? " as kill (the squad row has no import identifier)" : ` as squad_kill 0x${ident.toString(16)} + kill`)
    );
    return lost;
  }

  // A row change the script made (from the runtime). Only squad rows matter: a new placedAt restarts the count, a new killed
  // value is the script removing the squad.
  onChange(change, squadTypeId) {
    if (change.kind !== "squad" || (change.item?.typeId !== undefined && change.item.typeId !== squadTypeId)) return;
    const key = keyOf(change.item);
    const s = this.state(key);
    const state = change.state ?? {};
    if (state.placedAt !== undefined && state.placedAt !== s.placedAt) {
      s.placedAt = state.placedAt;
      s.last = undefined;
      s.muted = false;
      s.killed = state.killed;
    }
    if (state.killed !== undefined && state.killed !== s.killed) {
      s.killed = state.killed;
      s.muted = true;
      s.last = undefined;
    }
  }

  // The runtime cleared rows (a hard wipe or a phase reset): the squads start over.
  onCleared(items) {
    for (const item of items ?? []) this.squads.delete(keyOf(item));
  }

  reset() {
    this.squads.clear();
  }
}

export const keyOf = (item) => `${Number(item.bundle) >>> 0}:${Number(item.typeIndex)}`;

// What the kill listeners of BullShcript need from a kill that nothing but a count tells us: no killer, no victim, no assists, and no
// incident names, bubble, dead combatant or object identifiers. Unscoped listeners with no such filter (any kill by any player
// audience) and squad-scoped listeners (capped by the number of kill incidents) count it; a listener filtered on a killer, a victim,
// a bubble or a combatant name does not.
export const minimalKillDetails = () => ({ assists: [], killer: {}, victim: {} });

// D1_SCRIPTS_KILLS_FROM_ALIVE=1 turns the derivation on; anything else (unset, empty, 0) leaves it off.
export const killsFromAliveEnv = (env = process.env) => (env.D1_SCRIPTS_KILLS_FROM_ALIVE ?? "").trim() === "1";
