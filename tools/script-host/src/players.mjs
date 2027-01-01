// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Which player it was, and what a script can do to one of them. BullShcript's scripts know the players only together: a
// flag is on all of them, an object was used, a report came in. A raid asks who (who carries the relic, who took the
// brand), and marks him. The host names him by his key (PROTOCOL.md: `key` of incident, trigger, interaction and object_held); to
// a script a player is that string, "" is nobody and "?" somebody the client did not name.
//
//   <incident_listener>.listen_for(name)     from now on, the client's reports of that name (a name or a "0x…" hash)
//   <incident_listener>.next_player()        whom the next of them is about; "" once all are read
//   <incident_listener>.next_source()        object name for the next report, "" when unknown
//   <incident_listener>.announce(name)       the host says the incident itself: one of the game's lines in everybody's feed
//   <incident_listener>.announce(name, player)    the same for a line about somebody ("picked up a Relic")
//   <any row>.round_won(n)                   round n of the Prison of Elders is won: the host pays every present player
//   <player_trigger>.tripped_by()            who tripped it since it was last set (reset())
//   <player_monitor>.is_down(player)         he has died and is not back yet, wherever he is
//   <player_monitor>.standing_player(n)      one of the party who is on his feet, the n-th, counted round; "" when nobody is
//   <player_monitor>.standing_slot(n, players...)    keep living selections, filling vacancies from the party
//   <object>.holder()                        who carries it
//   <object>.released_within(seconds)          changed from held to free recently, still free
//   <object>.next_user()                     who used it (its interactable): each use once, in their order
//   <activity_flag>.add_player(player)       the flag is on him as well, whatever it is on the others
//   <object_filter>.add_player(player)       the filter names him (his player bundle's row, 0x808005F2)
//   <activity_flag>.remove_player(player)    <activity_flag>.remove_players()    <activity_flag>.has_player(player)
//
// An object with no import identifier is reported used by no name (incident 3569 carries the empty one): it is then the one the
// scripts have enabled for that player, first the one a flag of his own or a filter with his name opens. With none of those it is
// one the scripts never said anything of, so that anybody can use it (a chest), and whose next_user() they ask for.

import { addPredicate } from "./row_reports.mjs";

const SOMEBODY = "?";
const installed = new WeakSet();
const byWriter = new WeakMap();
// The number of the week: they are counted from Tuesday, 6 January 1970, 09:00 UTC, and change with the weekly reset (as
// d1-activity-host/src/checkpoints.rs reset_week counts them).
const FIRST_RESET = (5 * 24 + 9) * 3600;
const WEEK = 7 * 24 * 3600;
export const weekOf = (ms) => Math.max(0, Math.floor((ms / 1000 - FIRST_RESET) / WEEK));
const hashOf = (bs, name) => (/^0x[0-9a-f]+$/i.test(name) ? Number.parseInt(name, 16) : bs.api.fnv1(String(name))) >>> 0;

export class Players {
  // out(message): to the activity host. keys(): the players there are, by key.
  constructor({ runtime, types, itemKey, out, keys, week }) {
    this.types = types;
    this.itemKey = itemKey;
    this.out = out;
    this.keys = keys;
    this.week = Number.isInteger(week) ? week : -1;
    this.objects = new Map();
    this.filters = new Map();
    this.flags = new Map();
    this.shared = new Set();
    this.reports = new Map();
    this.uses = new Map();
    this.held = new Map();
    this.released = new Map();
    this.knownCarriers = new Set();
    this.lostSince = new Map();
    this.missing = key => runtime.world.at(key)?.objectAlive === false;
    this.clock = () => runtime.now;
    // Updates both the client's hard_wipe_globals row and the host's
    // countdown gate. The next phase restores its own darkness rule.
    this.endDarkness = phase => {
      if (this.raidPhase === phase && runtime.hardWipeArmed) runtime.setHardWipeArmed(false);
    };
    this.tripped = new Map();
    this.fallen = new Set();
    this.cursors = new WeakMap();
    this.asked = new Set();
    this.actorWindows = new Map();
    this.farm = undefined;
    // Session-local, like the root objects. Encounter wipes retain earlier
    // activations. Starting another activity constructs a new Players.
    this.raidMonitors = new Set();
    this.raidCacheUsers = new Set();
    byWriter.set(runtime.writer, this);
  }

  // The world begins again: nobody has done anything, and nobody carries a flag of his own.
  wiped() {
    this.farm?.reset();
    for (const [hash, players] of this.flags) for (const player of players) this.out({ active: false, hash, player, type: "activity_flag" });
    for (const map of [this.flags, this.reports, this.uses, this.held, this.released, this.knownCarriers, this.lostSince, this.tripped, this.fallen, this.actorWindows]) map.clear();
    this.cursors = new WeakMap();
  }

  // The row went back to what the content gives it.
  forget(row) {
    const key = this.itemKey(row.bundle, row.typeIndex);
    for (const map of [this.objects, this.filters, this.uses, this.held, this.released, this.knownCarriers, this.lostSince, this.tripped, this.asked, this.actorWindows]) map.delete(key);
  }

  // A change as it goes out: which objects can be used, and what the filters let through.
  changed(change) {
    const key = this.itemKey(change.item.bundle, change.item.typeIndex);
    if (change.kind === "object") {
      const [last, state] = [this.objects.get(key)?.state, change.state ?? {}];
      // Taken away or made anew: nobody has that one in his hands.
      if (!state.present || state.incarnation !== last?.incarnation) {
        this.held.delete(key);
        this.released.delete(key);
        this.knownCarriers.delete(key);
        this.lostSince.delete(key);
      }
      this.objects.set(key, { item: change.item, state });
    } else if (change.kind === "objectFilter") this.filters.set(key, change.state?.predicates ?? []);
    else if (change.kind === "playerTrigger") this.tripped.delete(key);
  }

  died(key) {
    this.fallen.add(String(key));
  }

  // He stands again; without a name, everybody does.
  lives(key) {
    if (key === undefined) this.fallen.clear();
    else this.fallen.delete(String(key));
  }

  // The flags on everybody, as the scripts raise and clear them.
  everybody(hash, active) {
    if (active) this.shared.add(hash >>> 0);
    else this.shared.delete(hash >>> 0);
  }

  // A report's player; with one player in the game it can only be him.
  who(key) {
    if (key !== undefined) return String(key);
    const keys = this.keys();
    return keys.length === 1 ? String(keys[0]) : SOMEBODY;
  }

  // Local bots are guests, not joined clients. Only Aksis selections
  // and their interaction windows need the additional standing bodies.
  interruptKeys() {
    const keys = this.keys();
    if (this.raidPhase !== "guard_boss_phase" || keys.length !== 1 ||
        !this.companions || this.clock() - this.companions.at > 1) return keys;
    return [...new Set([...keys, ...this.companions.keys])];
  }

  incident(hash, key, source = "") {
    this.reports.get(hash)?.push({ player: key === undefined ? SOMEBODY : String(key), source });
  }

  trips(row, key) {
    this.tripped.set(this.itemKey(row.bundle, row.typeIndex), this.who(key));
  }

  holds(msg, row) {
    const id = this.itemKey(row.bundle, row.typeIndex);
    const previous = this.held.get(id);
    // A delayed keyed release must not drop a teammate's newer pickup.
    // Native object-state releases have no key and remain authoritative.
    if (this.raidPhase === "horizon_phase" && !msg.held && msg.key != null &&
        previous && previous !== SOMEBODY && previous !== String(msg.key)) return false;
    const holder = msg.held ? this.who(msg.key) : "";
    if (msg.held) this.released.delete(id);
    else if (previous) this.released.set(id, this.clock());
    if (previous !== holder) this.lostSince.delete(id);
    if (holder && this.keys().includes(holder)) this.knownCarriers.add(id);
    else this.knownCarriers.delete(id);
    this.held.set(id, holder);
    return true;
  }

  // How far the scripts have opened an object to a player: 0 not at all, 1 to everybody, 2 by a flag that everybody has,
  // 3 by one that is his own.
  opened(object, player) {
    const { interactable, present } = object.state;
    if (!present || !interactable) return 0;
    if (!interactable.filter) return interactable.enabled ? 1 : 0;
    const filter = this.itemKey(interactable.filter.bundle, interactable.filter.typeIndex);
    let most = 0;
    for (const p of this.filters.get(filter) ?? []) {
      if (p.kind === "allPlayers") most = Math.max(most, 1);
      if (p.kind === "player" && p.item.player === player) most = 3;
      if (p.kind !== "playersWithActivityFlag") continue;
      if (this.flags.get(p.flagNameHash >>> 0)?.has(player)) most = 3;
      else if (this.shared.has(p.flagNameHash >>> 0)) most = Math.max(most, 2);
    }
    // `enabled` beside a filter: for everybody but those it names.
    return interactable.enabled ? (most > 0 ? 0 : 1) : most;
  }

  // The object an interaction without a name is about.
  usedBy(player) {
    let best;
    for (const [key, object] of this.objects) {
      const opened = this.opened(object, player);
      if (opened > 1 && opened > (best?.opened ?? 0)) best = { item: object.item, key, opened };
    }
    if (best) return best;
    for (const key of this.asked) {
      const { item, state } = this.objects.get(key) ?? {};
      if (state?.present && !state.interactable) best = { item, key, opened: 0 };
    }
    return best;
  }

  // The one object without a name of its own that is open to him, by whatever way; none if there are several.
  onlyOpen(player, nameless) {
    const open = [...this.objects].filter(([, object]) => this.opened(object, player) > 0 && nameless(object.item));
    return open.length === 1 ? { item: open[0][1].item, key: open[0][0] } : undefined;
  }

  used(key, player) {
    if (!this.uses.has(key)) this.uses.set(key, []);
    this.uses.get(key).push(player);
  }
}

const own = (self) => byWriter.get(self.writer);

// Once per verb table, like the rows' verbs (row_reports.mjs).
export function installPlayerVerbs(bs) {
  if (installed.has(bs.nativeRegistry) || !bs.nativeRegistry.verb) return;
  installed.add(bs.nativeRegistry);
  const verb = (name, run) => bs.nativeRegistry.verb(name, (self, args) => (own(self) ? run(own(self), self, args) : true));
  const flagOf = (self) => (self.handle === undefined ? undefined : hashOf(bs, self.handle));
  const objectKey = (players, self) => (self.row?.typeId === self.types.Object ? players.itemKey(self.row.bundle, self.row.typeIndex) : undefined);

  verb("listen_for", (players, self, args) => {
    const hash = hashOf(bs, args[0]);
    if (!players.reports.has(hash)) players.reports.set(hash, []);
    players.cursors.set(self, { at: players.reports.get(hash).length, hash });
    self.writer.note(`${self.path}:listen_for(${args[0]})`);
    return true;
  });
  verb("next_player", (players, self) => {
    const cursor = players.cursors.get(self);
    const player = cursor && players.reports.get(cursor.hash)?.[cursor.at]?.player;
    if (player === undefined) return "";
    cursor.at += 1;
    self.writer.note(`${self.path}:next_player() -> ${player}`);
    return player;
  });
  verb("next_source", (players, self) => {
    const cursor = players.cursors.get(self);
    const report = cursor && players.reports.get(cursor.hash)?.[cursor.at];
    if (!report) return "";
    cursor.at += 1;
    return report.source;
  });
  verb("announce", (players, self, args) => {
    const hash = hashOf(bs, args[0]);
    const player = args[1] === undefined || args[1] === null ? undefined : String(args[1]);
    if (player === "" || player === SOMEBODY) return true;
    players.out({ name_hash: hash, ...(player === undefined ? {} : { player }), type: "announce" });
    self.writer.note(`${self.path}:announce(${args.join(", ")})`);
    return true;
  });
  verb("round_won", (players, self, args) => {
    players.out({ round: Number(args[0]) || 0, type: "prison_round" });
    self.writer.note(`${self.path}:round_won(${args[0]})`);
    return true;
  });
  verb("spend", (players, self, args) => {
    const [item, player] = [hashOf(bs, args[0]), String(args[1] ?? "")];
    if (player === "" || player === SOMEBODY) return true;
    players.out({ item, player, type: "spend" });
    self.writer.note(`${self.path}:spend(${args.join(", ")})`);
    return true;
  });
  verb("takes_part", (players, self, args) => {
    const player = String(args[0] ?? "");
    if (player === "" || player === SOMEBODY) return true;
    players.out({ player, type: "takes_part" });
    self.writer.note(`${self.path}:takes_part(${player})`);
    return true;
  });
  verb("reward", (players, self, args) => {
    const player = String(args[1] ?? "");
    players.out({ prize: String(args[0]), ...(player === "" || player === SOMEBODY ? {} : { player }), type: "reward" });
    self.writer.note(`${self.path}:reward(${args.join(", ")})`);
    return true;
  });
  verb("week", () => weekOf(Date.now()));
  verb("tripped_by", (players, self) => (self.row?.typeId === self.types.PlayerTrigger ? players.tripped.get(players.itemKey(self.row.bundle, self.row.typeIndex)) : undefined) ?? "");
  verb("is_down", (players, self, args) => players.fallen.has(String(args[0] ?? "")));
  // no player of the party is down (ours: the generated idle release counts only then)
  verb("everyone_standing", (players) => players.keys().every((key) => !players.fallen.has(key)));
  verb("standing_player", (players, self, args) => {
    const standing = players.interruptKeys().filter((key) => !players.fallen.has(key));
    const player = standing[Math.abs(Math.trunc(Number(args[0] ?? 0))) % (standing.length || 1)] ?? "";
    self.writer.note(`${self.path}:standing_player(${args[0]}) -> ${player}`);
    return player;
  });
  verb("standing_slot", (players, self, [slot, ...selected]) => {
    const living = players.interruptKeys().filter(key => !players.fallen.has(key));
    const retained = new Set(selected.filter(key => living.includes(key)));
    const order = [...retained, ...living.filter(key => !retained.has(key))];
    return order.length ? order[slot % order.length] : "";
  });
  // the week the content's calendar has for this activity (the host says so in its hello), or -1
  verb("calendar_week", (players) => players.week);
  verb("holder", (players, self) => players.held.get(objectKey(players, self)) ?? "");
  // Only an explicit object loss can start recovery. An anonymous carrier
  // or guest may still have the part even when it isn't standing on the map.
  verb("lost_carry_for", (players, self, args) => {
    const id = objectKey(players, self);
    const holder = players.held.get(id);
    const carried = holder && !players.fallen.has(holder) &&
      (!players.knownCarriers.has(id) || players.keys().includes(holder));
    if (!players.missing(id) || carried) {
      players.lostSince.delete(id);
      return false;
    }
    if (!players.lostSince.has(id)) players.lostSince.set(id, players.clock());
    return players.clock() - players.lostSince.get(id) >= Number(args[0]);
  });
  verb("released_within", (players, self, args) => {
    const since = players.released.get(objectKey(players, self));
    if (since == null) return false;
    const age = players.clock() - since;
    return age >= 0 && age <= Number(args[0]);
  });
  // A named actor interaction has its own bounded window. Never infer
  // actor use from an unrelated, nameless object pickup.
  verb("watch_actor", (players, self, args) => {
    if (self.row?.typeId !== self.types.Actor) return false;
    const key = players.itemKey(self.row.bundle, self.row.typeIndex);
    if (args.length) players.actorWindows.set(key, { allowed: new Set(args.filter(Boolean)), user: "" });
    else players.actorWindows.delete(key);
    return true;
  });
  // Changing the empowered players never opens a window or erases a plate report.
  verb("revise_actor_watch", (players, self, args) => {
    if (self.row?.typeId !== self.types.Actor) return false;
    const window = players.actorWindows.get(players.itemKey(self.row.bundle, self.row.typeIndex));
    if (!window || window.user) return false;
    window.allowed = new Set(args.filter(Boolean));
    return true;
  });
  verb("watch_actor_plate", (players, self, args) => {
    const row = bs.boundObjectOf(args[0])?.row;
    if (self.row?.typeId !== self.types.Actor || row?.typeId !== self.types.Object || row.bundle !== self.row.bundle) return false;
    const window = players.actorWindows.get(players.itemKey(self.row.bundle, self.row.typeIndex));
    if (!window || window.plate != null || window.user) return false;
    window.plate = players.itemKey(row.bundle, row.typeIndex);
    window.plateUser = "";
    return true;
  });
  verb("actor_plate_user", (players, self) => {
    if (self.row?.typeId !== self.types.Actor) return "";
    return players.actorWindows.get(players.itemKey(self.row.bundle, self.row.typeIndex))?.plateUser ?? "";
  });
  verb("actor_user", (players, self) => {
    if (self.row?.typeId !== self.types.Actor) return "";
    return players.actorWindows.get(players.itemKey(self.row.bundle, self.row.typeIndex))?.user ?? "";
  });
  verb("raid_encounter_cleared", (players,self,args) => {
    players.endDarkness(String(args[0]));
    return true;
  });
  verb("raid_cache_finished", players => {
    const roster = players.keys();
    return roster.length > 0 && roster.every(key => players.raidCacheUsers.has(key));
  });
  verb("monitor_ready", players => {
    players.clearedScreenPhase = players.raidPhase;
    return true;
  });
  verb("monitor_phase", (players,self,args) => {
    const phase = String(args[0]);
    if (phase === "nest_boss_phase" && players.raidPhase === "nest_exit_phase") return true;
    if (phase === "horizon_phase" && players.raidPhase === "horizon_trench_phase") return true;
    return players.raidPhase === phase && (phase === "nest_exit_phase" || players.clearedScreenPhase === phase);
  });
  verb("monitor_lit", (players,self,args) => players.raidMonitors.has(String(args[0])));
  verb("farm_solved", players => !!players.farm?.solved);
  verb("farm_used", players => !!players.farm?.centerUsed);
  verb("arm_farm", (players,self) => {
    const monitor = players.farm?.rows.get("guard_caves_phase.o_left_monitor");
    if (players.farm?.active && monitor &&
        objectKey(players,self) === players.itemKey(monitor.bundle,monitor.typeIndex))
      players.farm.armed = true;
    return true;
  });
  verb("next_user", (players, self) => {
    const key = objectKey(players, self);
    players.asked.add(key);
    return players.uses.get(key)?.shift() ?? "";
  });
  const change = (active) => (players, self, args) => {
    const [hash, player] = [flagOf(self), String(args[0] ?? "")];
    if (hash === undefined || player === "" || player === SOMEBODY) return true;
    if (!players.flags.has(hash)) players.flags.set(hash, new Set());
    const holders = players.flags.get(hash);
    if (holders.has(player) === active) return true;
    if (active) holders.add(player);
    else holders.delete(player);
    players.out({ active, hash, player, type: "activity_flag" });
    self.writer.note(`${self.path} activity flag ${self.handle} ${active ? "set on" : "taken from"} ${player}`);
    return true;
  };
  const flagged = change(true);
  verb("add_player", (players, self, args) => {
    if (self.row?.typeId !== self.types.ObjectFilter) return flagged(players, self, args);
    const player = String(args[0] ?? "");
    return player === "" || player === SOMEBODY ? true : addPredicate(self, { item: { player }, kind: "player" }, `add_player(${player})`);
  });
  verb("remove_player", change(false));
  verb("remove_players", (players, self) => {
    for (const player of [...(players.flags.get(flagOf(self)) ?? [])]) change(false)(players, self, [player]);
    return true;
  });
  verb("has_player", (players, self, args) => players.flags.get(flagOf(self))?.has(String(args[0])) === true);
}
