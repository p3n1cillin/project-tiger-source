// SPDX-License-Identifier: GPL-2.0-or-later
//
// The router sees everything the raid's scripts make (rows) and everything the game reports back. This keeps the part a
// raider would see - which Conflux is lit, which Oracles are up, whether the Templar has his shield, which pillar waits
// for somebody - by the rows' own names, and writes it to content/generated/raid.json (at most 4 times a second, and
// every 2 s as a sign of life). The bots' raid sense (bodylab/raid.py) reads it; the rules live there, not here.
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { solePlayer } from "./wrath_delivery.mjs";
import { botOf } from "./raid_hands.mjs";

const KIND = { squad: 1, member: 2, object: 4, sequence: 5, device: 22, hopOn: 24, zone: 27, monitor: 28 };
// the boss's own casts, by name hash (FNV-1), as the scripts give them: script 0x18C23237, argument
const CASTS = new Map([[0xbf11d00f, "past"], [0x14d9d952, "future"], [0x3ca5f7f6, "expulsion"], [0x5f0a4b88, "detain"],
    [0x50aeec32, "oversoul"], [0x0e4f575f, "song"]]);            // (Crota's End: his Oversoul, the end of Ir Yut's song)


// the opening's plates
const PLATE = /^(left|right|center)_switch_pillar\.o_altar$/;

// more: { state(), touched }: what else a raider would see (raid_console.mjs: who has a Brand, who has something to give back)
export function makeRaidState({ file, note = () => {}, more, hands } = {}) {
    const s = { on: false, world: null, names: new Map(), phase: null, phaseAt: 0, now: 0, wipes: 0,
                objects: new Map(), squads: new Map(), hop: new Map(), mon: new Map(), zone: new Map(), held: new Map(), seq: new Map(), doors: new Map(), plates: new Map(), gone: new Map(),
                cast: null, dirty: false, wrote: 0, last: "" };
    // done and died there): of a name that several parts of a raid have, the plain name is the one of the place your client is in (the host tells the scripts which: active_bundles).
    // The others are kept as name@bundle until somebody is there again. A name only one part has is never touched, and before the host has said anything all is as it was.
    let guardian;
    const voltage = new Map();
    let denShield, denExposed;
    const resetDen = () => { denShield = denExposed = undefined; };
    let twice = new Map(), active = null;                                 // "kind/name" -> whose it is right now; the bundles of the place
    const HAVE = { [KIND.object]: ["objects", "held", "gone"], [KIND.squad]: ["squads"], [KIND.hopOn]: ["hop"], [KIND.monitor]: ["mon"], [KIND.zone]: ["zone"], [KIND.sequence]: ["seq"], [KIND.device]: ["doors"] };
    const away = (n, b) => `${n}@${b.toString(16)}`;
    s.place = (bundles) => {
        const here = new Set((bundles ?? []).map((b) => b >>> 0));
        const rename = (kind, a, b) => { for (const m of HAVE[kind] ?? []) if (s[m].has(a)) { s[m].set(b, s[m].get(a)); s[m].delete(a); s.dirty = true; } };
        for (const [k, own] of twice) {
            const [, kind, n] = /^(\d+)\/(.*)$/.exec(k);
            if (own !== undefined && !here.has(own)) { rename(kind, n, away(n, own)); twice.set(k, undefined); }
            if (twice.get(k) !== undefined) continue;
            const back = [...here].find((b) => (HAVE[kind] ?? []).some((m) => s[m].has(away(n, b))));
            if (back !== undefined) { rename(kind, away(n, back), n); twice.set(k, back); }
        }
        active = here;
    };
    const key = (i) => `${i.bundle >>> 0}:${i.typeIndex ?? i.type_index}`;
    const joined = new Set(), departed = new Set();
    s.load = (world, exportFile) => {
        joined.clear();
        departed.clear();
        s.on = false;
        s.aksisFinal = false;
        resetDen();
        if (!exportFile || !existsSync(exportFile)) return false;
        const ex = JSON.parse(readFileSync(exportFile, "utf8"));
        const seen = new Map(); twice = new Map(); active = null;
        for (const b of ex.bundles ?? []) for (const r of b.rows ?? []) {
            s.names.set(`${r.typeId}/${b.bundle >>> 0}:${r.typeIndex}`, r.name);
            const k = `${r.typeId}/${r.name}`;
            if (seen.has(k) && seen.get(k) !== b.bundle && HAVE[r.typeId]) twice.set(k, undefined);
            seen.set(k, b.bundle);
        }
        guardian = undefined;
        s.empowered = [];
        s.boostPlayers = [];
        s.plateAccepted = false;
        s.vosikOpen = false;
        s.world = world; s.on = true; s.dirty = true;
        note(`# raid: ${world}'s state goes to the bots (${file ?? "no file"})`);
        return true;
    };
    const nameOf = (kind, i) => {
        const n = s.names.get(`${kind}/${key(i)}`), k = `${kind}/${n}`;
        if (!n || !twice.has(k)) return n;
        const b = i.bundle >>> 0;
        if (active && !active.has(b)) return away(n, b);
        twice.set(k, b);
        return n;
    };
    const put = (map, name, value) => {
        const was = map.get(name);
        if (JSON.stringify(was) === JSON.stringify(value)) return;
        if (value === undefined) map.delete(name); else map.set(name, value);
        s.dirty = true;
    };
    // Whose a plate is: its device says who takes it (0.1 the party, 0.2 the Vex) and its timer how far they are. "taking" is
    // the party's, but only once the timer is full; "open" is nobody's: somebody has to stand on it.
    const plate = (side, st) => {
        const dev = st.device?.position ?? 0, run = st.objectTimer?.running;
        const who = dev > 0.15 ? "theirs" : dev <= 0.05 ? "dark" : run && run.rate > 0 ? "ours" : "open";
        const k = `${who} ${run ? `${run.startedAt} ${run.rate}` : ""}`;
        if (s.plates.get(side)?.k === k) return;
        s.plates.set(side, { k, who, full: who === "ours" ? s.now + (10 * run.seconds) / run.rate : 0 });
        s.dirty = true;
    };
    const plates = () => Object.fromEntries([...s.plates].map(([side, p]) => [side, p.who === "ours" && s.now < p.full ? "taking" : p.who]));
    // the sidecar's own changes
    s.rows = (msg) => {
        if (!s.on) return;
        for (const c of msg.changes ?? []) {
            if (!c.item || !c.state) continue;
            const st = c.state;
            if (c.kind === "object") {
                const n = nameOf(KIND.object, c.item);
                if (!n || n.startsWith("dynamic_object_candy")) continue;
                const was = s.objects.get(n);
                const up = st.present !== false && (st.incarnation ?? 1) > 0;
                if (up && n === "room_wipe_light_object" && s.phase === "nest_boss_phase") {
                    resetDen();
                    s.urgent = true;
                }
                if (!up) { if (was) s.gone.set(n, { shot: !!was.dead, at: s.now }); put(s.objects, n, undefined); put(s.held, n, undefined); continue; }
                const pl = PLATE.exec(n);
                if (pl) plate(pl[1], st);
                const same = was && was.inc === (st.incarnation ?? 1);
                if (was && !same && s.world === "raid_promise") put(s.held, n, undefined);
                const run = st.objectTimer?.running, dev = st.device?.position ?? (same ? was.dev : undefined);
                put(s.objects, n, { inc: st.incarnation ?? 1, dev, devAt: same && was.dev === dev ? was.devAt : s.now,
                                    left: run && run.rate > 0 ? Math.round(run.seconds) : undefined, back: run && run.rate < 0 ? Math.round(run.seconds * 10) / 10 : undefined,
                                    at: same && was.left === (run && run.rate > 0 ? Math.round(run.seconds) : undefined) ? was.at : s.now, dead: same ? was.dead : undefined });      // (a clock that got more time counts from there)
            } else if (c.kind === "squad") {
                const n = nameOf(KIND.squad, c.item);
                if (n) put(s.squads, n, { ...(s.squads.get(n) ?? {}), task: st.task });
            } else if (c.kind === "sequence") {
                const n = nameOf(KIND.sequence, c.item);
                if (n) put(s.seq, n, st.playing ? s.now : undefined);
            } else if (c.kind === "device") {
                const n = nameOf(KIND.device, c.item);
                if (n) {
                    const level = Math.round((st.position ?? 0) * 1000) / 1000;
                    if (s.world === "raid_promise" && /^d_station[012]$/.test(n) && s.doors.get(n) !== level) s.urgent = true;
                    put(s.doors, n, level);
                }
            } else if (s.world === "raid_promise" && c.kind === "objectFilter" && nameOf(33, c.item) === "of_boost_filter") {
                s.boostPlayers = (st.predicates ?? []).filter(p => p.kind === "player" && !p.remove)
                    .map(p => p.item?.player);
                s.empowered = s.boostPlayers.map(botOf).filter(i => i > 0);
                s.dirty = s.urgent = true;
            } else if (c.kind === "hopOn") {
                const n = nameOf(KIND.hopOn, c.item);
                if (s.world === "raid_promise" && s.phase === "nest_boss_phase" && n === "ho_outer_shield") {
                    if (st.filter && st.filter.bundle===c.item.bundle && nameOf(33,st.filter)==="of_boss") {
                        denShield = c.item.bundle;
                        denExposed = undefined;
                    } else if (!st.filter && denShield===c.item.bundle) {
                        denShield = undefined;
                        denExposed = s.now;
                    }
                    s.dirty = s.urgent = true;
                }
                if (s.world === "raid_promise" && n === "ho_fallen_shield") {
                    // The Foundry applies the empty filter only after a confirmed break.
                    s.vosikOpen = !!st.filter && st.filter.bundle === c.item.bundle &&
                        nameOf(33, st.filter) === "of_clear";
                    s.dirty = s.urgent = true;
                }
                if (n && !st.players && !st.filter) {
                    put(s.hop, n, undefined);
                    if (n === "boss.ho_boss_interactable") s.plateAccepted = false;
                    if (n === "boss.ho_boss_interactable" || n === "ho_boost_applier") s.urgent = true;
                }
                else if (s.world === "raid_promise" && n === "ho_boost_applier") {
                    put(s.hop, n, st.filter && nameOf(33, st.filter) === "of_boost_filter" ? true : undefined);
                    s.urgent = true;
                }
                else if (s.world === "raid_promise" && n === "boss.ho_boss_interactable" && st.filter) {
                    put(s.hop, n, true);
                    s.urgent = true;
                }
            } else if (c.kind === "actor" && st.commandScript) {
                const n = nameOf(KIND.member, c.item);
                const cs = st.commandScript;
                for (const a of cs.atoms ?? []) {
                    const what = a.atom === "ability" ? CASTS.get(Number(a.argument) >>> 0) : undefined;
                    if (n && what && (s.cast?.cookie !== cs.cookie || s.cast?.by !== n)) { s.cast = { by: n, what, at: s.now, cookie: cs.cookie }; s.dirty = true; }
                }
            }
        }
    };
    // Filter delayed reports before the hand tracker changes its drop
    // location or substitutes a bot key. The session checks these too.
    s.acceptRelay = m => {
        if (s.world !== "raid_promise" || m.type !== "object_held") return true;
        const name = nameOf(KIND.object,m);
        if (!/^o_carry_object_[abc]_hard$/.test(name)) return true;
        // A late pickup or release must not recreate a drop between
        // a checkpoint reset and the next skiff placing its parts.
        if (!s.objects.has(name)) return false;
        if (m.key == null) return true;
        if (m.held) return !departed.has(String(m.key));
        const current = s.held.get(name);
        return typeof current !== "string" || current === String(m.key);
    };
    // the client's own reports, on their way to the scripts
    s.report = (m) => {
        if (!s.on) return;
        if (s.world === "raid_promise" && ["players","player_joined","player_left"].includes(m.type)) {
            if (m.type === "players") {
                const active = new Set((m.players ?? []).map(p => String(p.key)));
                for (const key of joined) if (!active.has(key)) departed.add(key);
                joined.clear();
                for (const key of active) { joined.add(key); departed.delete(key); }
            } else if (m.type === "player_joined") {
                joined.add(String(m.key));
                departed.delete(String(m.key));
            } else if (joined.delete(String(m.key))) departed.add(String(m.key));
            const next = m.type === "players" ? solePlayer(m.players) : undefined;
            if (guardian !== next) s.dirty = s.urgent = true;
            guardian = next;
        }
        if (m.type === "tick" && typeof m.now === "number") { s.now = m.now; return; }
        if (m.type === "active_bundles") { s.place(m.bundles); return; }
        if (m.type === "hard_wipe") {
            hands?.resetRelay();
            s.aksisFinal = false;
            resetDen();
            voltage.clear();
            if (s.world === "raid_promise") {
                s.farm = undefined;
                s.urgent = true;
                for (const n of s.objects.keys()) {
                    // A checkpoint may reuse incarnation 1. Keep persistent
                    // screens and rewards, but never carry a dead beacon or
                    // a previous warning into the new attempt.
                    const base = n.split("@",1)[0];
                    if (/^o_carry_object_[abc]_hard$/.test(base) || base.includes("_beacon[") ||
                        base === "room_wipe_light_object" || base.startsWith("boss.o_boost_object[") ||
                        /^boss[.]safe_zone\[\d+\][.]o_lights$/.test(base)) s.objects.delete(n);
                }
            }
            s.plateAccepted = false;
            s.wipes += 1; s.cast = null; s.empowered = []; s.boostPlayers = []; s.vosikOpen = false;
            for (const map of [s.squads, s.hop, s.mon, s.zone, s.held, s.seq]) map.clear();
            s.dirty = true;
            return;
        }
        if (m.bundle === undefined) return;
        const at = (kind) => nameOf(kind, m);
        if (s.world==="raid_promise" && s.phase==="guard_boss_phase" && m.type==="actor_health" &&
            at(KIND.member)==="boss.sq_boss__boss" && Number.isFinite(m.fraction)) {
            const final = m.fraction>0 && m.fraction<=.05;
            if (s.aksisFinal!==final) {
                s.aksisFinal=final;
                s.dirty=s.urgent=true;
            }
        }
        if (m.type === "object_alive") {
            const n = at(KIND.object), o = n && s.objects.get(n);
            if (o && !o.dead && m.alive === false && s.world === "raid_promise" && s.phase === "foundry_phase" && n.includes("_beacon[")) {
                // A beacon may respawn before the next bot poll. Preserve
                // the disappearance of the previous incarnation briefly.
                voltage.set(n,{inc:o.inc, at:s.now});
                s.urgent = true;
            }
            if (o) put(s.objects, n, { ...o, dead: m.alive ? undefined : true });
        }
        else if (m.type === "object_held") {
            const n = at(KIND.object), holder = m.held ? (m.key ?? true) : undefined;
            if (n) {
                if (s.world === "raid_promise" && /^o_carry_object_[abc]_hard$/.test(n) && s.held.get(n) !== holder)
                    s.urgent = true;
                put(s.held, n, holder);
            }
        }
        else if (m.type === "hop_on") {
            const n = at(KIND.hopOn);
            if (n === "boss.ho_boss_interactable" && !m.active) s.plateAccepted = false;
            if (n) put(s.hop, n, m.active ? true : undefined);
        }
        else if (m.type === "player_monitor") { const n = at(KIND.monitor); if (n) put(s.mon, n, m.count || undefined); }
        else if (m.type === "safe_zone") { const n = at(KIND.zone); if (n) put(s.zone, n, m.inside || undefined); }
        // 3 it fights. Engaged here is now, not once: a Gorgon that calmed down (or a new one in its place) sees nobody.
        else if (m.type === "squad_alive") {
            const n = at(KIND.squad), q = n && s.squads.get(n);
            if (s.phase==="guard_boss_phase" && n && /^(cannon_captain|promise_servitor)\[/.test(n) && q?.n!==m.count)
                s.urgent=true;
            if (n) put(s.squads, n, { ...(q ?? {}), n: m.count, ...(m.count ? {} : { engaged: undefined, state: undefined }) });
        }
        else if (m.type === "squad_state") { const n = at(KIND.squad), q = n && s.squads.get(n); if (n && q?.state !== m.state) put(s.squads, n, { ...(q ?? {}), state: m.state, engaged: m.state === 3 ? true : m.state === 1 ? undefined : q?.engaged }); s.urgent ||= m.state === 3 && !q?.engaged; }
        else if (m.type === "squad_engaged") {
            const n = at(KIND.squad), q = n && s.squads.get(n);
            if (n) put(s.squads, n, { ...(q ?? {}), sensed: !!m.engaged, engaged: m.engaged ? (q?.sensed ? q.engaged : true) : undefined });
            s.urgent ||= m.engaged && !q?.sensed;                                       // (a Gorgon leaves ten seconds: not a quarter of one for waiting)
        }
    };
    s.darkIs = (on) => { if (s.on && on !== s.dark) { s.dark = on; s.dirty = true; } };      // the scripts' hard wipe: nobody respawns
    // The two screens can repeat the same digits in consecutive sections.
    // Require the displayed device levels as well as a fresh section call.
    s.farmCall = (text) => {
        if (s.world !== "raid_promise" || s.phase !== "guard_caves_phase") return;
        if (s.farm && text === "Server Farm reenter section "+s.farm[0]) {
            s.farmRetry = (s.farmRetry ?? 0)+1;
            s.urgent = s.dirty = true;
            return;
        }
        const match = /^Server Farm section ([0-3]) column ([0-5]) row ([0-5])$/.exec(text);
        if (!match && text !== "Server Farm retry" && !text.startsWith("Server Farm: four occupied")) return;
        s.farmRetry = 0;
        s.farm = match ? match.slice(1).map(Number) : undefined;
        s.urgent = s.dirty = true;
    };
    s.confirmPlate = () => {
        if (s.world !== "raid_promise" || s.phase !== "guard_boss_phase" ||
            s.wiping || !s.hop.get("boss.ho_boss_interactable")) return;
        s.plateAccepted = true;
        s.urgent = s.dirty = true;
    };
    s.phaseIs = (name) => {
        if (!s.on || !name) return;
        if (s.world==="raid_promise" && (name==="horizon_cinematic_phase" || s.phase==="horizon_cinematic_phase"))
            s.urgent=true;
        resetDen();
        voltage.clear();
        s.aksisFinal=false;
        s.farm=undefined;
        s.plateAccepted=false;
        s.phase=name;
        s.phaseAt=s.now;
        s.wiping=false;
        s.dirty=true;
    };
    s.wipeIs = (dead) => { if (s.on && !!dead !== !!s.wiping) { if (dead) s.farm = undefined; s.wiping = !!dead; s.dirty = true; } };
    const shown = (map) => [...map].filter(([n]) => !n.includes("@"));            // (what is kept for another place is not told)
    s.state = () => ({
        ...(voltage.size ? {voltage_taken:Object.fromEntries([...voltage]
            .filter(([,v])=>s.now>=v.at && s.now-v.at<=5).map(([name,v])=>[name,v.inc]))} : {}),
        ...(s.farm && ["left","right"].every((side,i) =>
            s.doors.get("guard_caves_phase.d_"+side+"_monitor") === Math.round((s.farm[i+1]+1)*1000/7)/1000)
            ? {farm: s.farm, farm_retry:s.farmRetry || undefined} : {}),
        world: s.world, dark: !!s.dark, phase: s.phase, phase_s: (s.now - s.phaseAt) / 10, wiping: !!s.wiping || undefined, now: s.now, wipes: s.wipes, cast: s.cast ? { by: s.cast.by, what: s.cast.what, ago: (s.now - s.cast.at) / 10, id: s.cast.cookie } : null,
        objects: Object.fromEntries(shown(s.objects).map(([n, o]) => [n, { inc: o.inc, dev: o.dev, dev_s: o.dev === undefined ? undefined : (s.now - o.devAt) / 10, left: o.left, back: o.back, up_s: (s.now - o.at) / 10, dead: o.dead }])),
        gone: Object.fromEntries(shown(s.gone).filter(([, g]) => s.now - g.at < 60).map(([n, g]) => [n, { shot: g.shot, ago: (s.now - g.at) / 10 }])),
        squads: Object.fromEntries(shown(s.squads).filter(([, q]) => (q.n ?? 0) > 0 || q.engaged)), hop: Object.fromEntries(shown(s.hop)), mon: Object.fromEntries(shown(s.mon)), doors: Object.fromEntries(shown(s.doors)),
        plates: s.plates.size ? plates() : undefined, zone: Object.fromEntries(shown(s.zone)), held: Object.fromEntries(shown(s.held)), seq: Object.fromEntries(shown(s.seq).map(([n, t]) => [n, (s.now - t) / 10])),
        ...(s.world === "raid_promise" && s.hop.get("boss.ho_boss_interactable") ? {
            empowered: s.empowered ?? [],
            plate_accepted: s.plateAccepted || undefined,
            guardian_empowered: !!guardian && !!s.boostPlayers?.includes(guardian)
        } : {}),
        ...(s.world === "raid_promise" && s.hop.get("ho_boost_applier") ? { preparing: s.empowered ?? [] } : {}),
        ...(s.aksisFinal && !s.wiping ? {aksis_final:true} : {}),
        ...(s.world === "raid_promise" && s.vosikOpen ? { vosik_open: true } : {}),
        ...(s.phase === "nest_boss_phase" && !s.wiping && denExposed!==undefined &&
            s.now>=denExposed && s.now-denExposed<150 && !s.objects.has("room_wipe_light_object") &&
            s.doors.get("d_door_nest_boss")!==1 ? { den_open:true } : {}),
        ...(more?.state() ?? {}),
        ...(s.world === "raid_promise" ? hands?.relay() : {}),
    });
    const ago = (t) => (t === undefined ? undefined : (s.now - t) / 10);
    s.write = (clock = Date.now()) => {
        if (!s.on || !file) return false;
        if (more?.touched) s.dirty = true;
        if (!(s.dirty && clock - s.wrote >= (s.urgent ? 40 : 250)) && clock - s.wrote < 2000) return false;
        s.wrote = clock; s.dirty = s.urgent = false;
        try { writeFileSync(file + ".tmp", JSON.stringify({ t: clock / 1000, ...s.state() })); renameSync(file + ".tmp", file); } catch { return false; }
        return true;
    };
    return s;
}
