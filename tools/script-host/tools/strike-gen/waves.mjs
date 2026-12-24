// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A group arrives when the original sent it, not always "after everything before it is down". waves.tsv holds, for each pair of groups the
// recordings of the original answer, how the later one came: with the earlier one (together), when few of it were left (few_left), after a
// time with it still standing (time) or at a place with it still standing (trigger). applyWaves() moves the later group's placement forward
// in the generated text and moves the wait on the earlier group back, so every squad that was waited for is still waited for. A row whose
// `left` column names a reason is not changed. Ours: the 2 that are "few", and every case where the original's trigger is taken to be the one
// our script already waits on. Each generator calls applyWaves() after writing; running it again changes nothing (hand-written worlds too).
// test/waves_as_recorded.test.mjs walks every row.

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { splitTop } from "./carry.mjs";

export const FEW = 2; // squads' members left (ours, from the recordings' "few")
const SCRIPTS = fileURLToPath(new URL("../../../../ps4/scripts/56578", import.meta.url));
const DATA = fileURLToPath(new URL("waves.tsv", import.meta.url));
const ORDER = ["together", "trigger", "time", "few_left"];

export function rows(file = DATA) {
  return readFileSync(file, "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("#")).slice(1).map((l) => {
    const [world, script, later, earlier, how, seconds, left] = l.split("\t");
    return { world, script, later, earlier: earlier.split("+"), how, seconds: Number(seconds) || 0, left: left ?? "" };
  });
}

// ---- reading one script ---------------------------------------------------------------------------------------------------------------
const arraysOf = (text) => new Map([...text.matchAll(/^static_array<squad, (\d+)> (\w+)/gm)].map((m) => [m[2], Number(m[1])]));

// "[a, b[0]], [arr]" -> element refs, or null when an argument is not a list
function refs(args, arrays) {
  const out = [];
  for (const a of splitTop(args)) {
    if (!a.startsWith("[") || !a.endsWith("]")) return null;
    for (const n of splitTop(a.slice(1, -1))) {
      if (arrays.has(n)) for (let i = 0; i < arrays.get(n); i++) out.push(`${n}[${i}]`);
      else out.push(n);
    }
  }
  return out;
}

const UNIT = /^(?:carry_mark|arm_squad|order_squad)\(([\w[\]]+)\)$|^([\w[\]]+?)(?:__\w+)?\.(?:place|set_task|set_objective)\(.*\)$/;
const GATE = /^(?:sleep\([\d.]+\)|\w+(?:\.\w+)?\.reset\(\)|print\(.*\)|sleep_until(?:_timeout)?\((?:[\w.]+\.(?:is_triggered|test_any_inside|test_all_inside|was_entered|entered|arrived)\(\)(?: or )?)+(?:, [\d.]+)?\))$/;

// One top-level statement (its comment lines before it, its own line and what is indented under it) -> items
function classify(lines, arrays) {
  const at = lines.findIndex((l) => !/^\s*#/.test(l) && l.trim());
  if (at < 0) return [{ kind: "gate", squads: [], lines }];
  const code = lines[at].replace(/\s+#.*$/, "").trim();
  const item = (kind, squads = [], more = {}) => ({ kind, squads, lines, ...more });
  let m = /^(fight|place_group|place_squads|place_arrays)\((.*)\)$/.exec(code);
  if (m) {
    const squads = refs(m[2], arrays);
    if (!squads) return [item("barrier")];
    if (m[1] !== "fight") return [item("place", squads)];
    const pair = { lines };
    return [item("place", squads, { pair }), item("wait", squads, { pair })];
  }
  const loop = /^for (\w+) in (\w+):$/.exec(code);
  if (loop && arrays.has(loop[2]) && lines.slice(at + 1).every((l) => UNIT.exec(l.replace(/\s+#.*$/, "").trim())?.slice(1).find(Boolean) === loop[1])) {
    return [item("place", Array.from({ length: arrays.get(loop[2]) }, (_, i) => `${loop[2]}[${i}]`), { unit: loop[2] })];
  }
  const unit = UNIT.exec(code);
  if (unit) return [item("place", [unit[1] ?? unit[2]], { unit: unit[1] ?? unit[2] })];
  const dead = /(?:squads_dead|group_dead|arrays_dead)\(((?:[^()]|\([^()]*\))*)\)/g;
  m = /^sleep_until(_timeout)?\((.*)\)$/.exec(code);
  if (m) {
    const [body, limit] = m[1] ? splitTop(m[2]) : [m[2]];
    const low = /^squads_low\((.*), \d+\)$/.exec(body);
    if (low) return [item("eased", refs(low[1], arrays) ?? [])];
    const calls = [...body.matchAll(dead)];
    if (calls.length && !body.replace(dead, "").replace(/\band\b/g, "").trim()) {
      const squads = calls.map((c) => refs(c[1], arrays));
      if (squads.every(Boolean)) return [item(limit === undefined ? "wait" : "eased", squads.flat())];
    }
  }
  return [item(GATE.test(code) ? "gate" : "barrier")];
}

// text -> [{ head: [lines] } | { head, items }]: the bodies of the top-level defs and scripts as items
export function parse(text) {
  const arrays = arraysOf(text);
  const blocks = [];
  let cur = { head: [], body: [], def: false };
  for (const l of text.split("\n")) {
    const header = /^(def|script|command_script)\s/.test(l);
    if (cur.def && !header && (!l.trim() || /^\s/.test(l))) cur.body.push(l);
    else if (header || cur.def) {
      blocks.push(cur);
      cur = { head: [l], body: [], def: header };
    } else cur.head.push(l);
  }
  blocks.push(cur);
  for (const b of blocks) {
    const items = [];
    let stmt = [];
    let tail = [];
    const flush = () => {
      if (stmt.length) items.push(...classify(stmt, arrays));
      stmt = [];
    };
    for (const l of b.body) {
      if (!l.trim()) { tail.push(l); continue; }
      if (/^ {4}\S/.test(l) && stmt.some((x) => !/^\s*#/.test(x))) flush();
      stmt.push(...tail, l);
      tail = [];
    }
    flush();
    // the lines of one squad's placement are one item
    const joined = [];
    for (const it of items) {
      const prev = joined.at(-1);
      if (it.unit && prev?.unit === it.unit) prev.lines = [...prev.lines, ...it.lines];
      else joined.push(it);
    }
    b.items = joined;
    b.tail = tail;
  }
  return { blocks, arrays };
}

// ---- writing it back ------------------------------------------------------------------------------------------------------------------
// "[singles]", "[whole arrays]"; with `split` false every element stays a single (a script whose helpers take one list)
function lists(squads, arrays, split = true) {
  const left = new Set(squads);
  const whole = [];
  for (const [name, n] of split ? arrays : []) {
    const all = Array.from({ length: n }, (_, i) => `${name}[${i}]`);
    if (all.every((x) => left.has(x))) {
      whole.push(name);
      all.forEach((x) => left.delete(x));
    }
  }
  return [`[${[...left].join(", ")}]`, `[${whole.join(", ")}]`];
}

export function emit(parsed, text) {
  const { blocks, arrays } = parsed;
  const oneArg = /^def fight\(squads\):/m.test(text);
  const call = (fn, squads) => {
    const [a, g] = lists(squads, arrays);
    return g === "[]" ? `${fn}(${a}${oneArg ? "" : ", []"})` : `${fn}(${a}, ${g})`;
  };
  const place = (squads) => {
    const [a, g] = lists(squads, arrays, /^def place_squads\(/m.test(text));
    return g === "[]" ? `place_group(${a})` : `place_squads(${a}, ${g})`;
  };
  const dead = (squads) => {
    const [a, g] = lists(squads, arrays, /^def squads_dead\(/m.test(text));
    if (g === "[]" && /^def group_dead\(/m.test(text)) return `group_dead(${a})`;
    return `squads_dead(${a}, ${g})`;
  };
  const out = [];
  for (const b of blocks) {
    out.push(...b.head);
    const items = b.items;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const next = items[i + 1];
      const comments = (it.lines ?? []).filter((l) => /^\s*#/.test(l));
      if (it.pair && next?.pair === it.pair && !it.changed && !next.changed) { out.push(...it.lines); i++; continue; }
      if (it.lines && !it.changed && !it.pair) { out.push(...it.lines); continue; }
      out.push(...comments);
      if (it.kind === "place" && next?.kind === "wait" && /^def fight\(/m.test(text) && it.squads.join() === next.squads.join()) {
        out.push(...(next.lines ?? []).filter((l) => /^\s*#/.test(l) && !comments.includes(l)), `    ${call("fight", it.squads)}`);
        i++;
      } else if (it.kind === "place") out.push(`    ${place(it.squads)}`);
      else if (it.kind === "wait") out.push(`    sleep_until(${dead(it.squads)})`);
      else if (it.how === "few_left") {
        const [a, g] = lists(it.squads, arrays);
        out.push(`    sleep_until(squads_low(${a}, ${g}, ${FEW}))`);
      } else out.push(`    sleep_until_timeout(${dead(it.squads)}, ${it.seconds})  # read from recordings of the original, one observation`);
    }
    out.push(...(b.tail ?? []));
  }
  return out.join("\n");
}

const lowHelper = (kit) => `# Ours: the next group comes when ${FEW} or fewer of this one are left (see tools/strike-gen/waves.mjs).
def squads_low(squads, groups, n):
    ok = true
    left = 0
    for sq in squads:
${kit ? `        if not squad_gone(sq):
            if not sq.was_reported_alive():
                ok = false
            left = left + sq.alive_count()` : "        left = left + sq.alive_count()"}
    for group in groups:
        for sq in group:
${kit ? `            if not squad_gone(sq):
                if not sq.was_reported_alive():
                    ok = false
                left = left + sq.alive_count()` : "            left = left + sq.alive_count()"}
    return ok and left <= n

`;
// before the first def or script (and its annotations)
const addLow = (text) => (/^def squads_low\(/m.test(text) ? text : text.replace(/^(?:@\w+\(\)\n)*(?:def|script) /m, (m) => `${lowHelper(/^def squad_gone\(/m.test(text))}${m}`));

// ---- the rule -------------------------------------------------------------------------------------------------------------------------
const boss = (text, ref) => /(^|_)(mini|m)?(boss|ultra)(_squad)?\d*(\[\d+\])?$/i.test(ref) || text.includes(`gone(${ref}, "${ref}", true,`);
const has = (item, set) => item.squads.some((s) => set.has(s));

// Where one row stands in a parsed script: { done } when the later squad is already placed without a full wait on the earlier group,
// { w, p, block } when a full kill wait stands between, else { why }.
export function locate(parsed, row) {
  const earlier = new Set(row.earlier);
  const found = [];
  for (const b of parsed.blocks) b.items.forEach((it, p) => { if (it.kind === "place" && it.squads.includes(row.later)) found.push({ block: b, p }); });
  if (!found.length) return { why: "placed by the script's own helper, loop or branch" };
  if (found.length > 1) return { why: "placed more than once" };
  const { block, p } = found[0];
  for (let i = p - 1; i >= 0; i--) {
    const it = block.items[i];
    if (it.kind === "eased" && has(it, earlier)) return { done: true, block, p };
    if (it.kind === "wait" && has(it, earlier)) return { w: i, p, block };
    if (it.kind === "place" && has(it, earlier)) return { done: true, block, p };
    if (it.kind === "barrier" || it.kind === "wait" || it.kind === "eased") return { why: "a step between the two groups" };
  }
  return { why: "the earlier group is waited on elsewhere" };
}

// Move the squads `moved` (all placed by the item at p, all waiting behind the wait at w). Returns a reason when the block is left as it is.
function move(text, block, w, p, moved, earlier, how, seconds) {
  const items = block.items.map((it) => ({ ...it }));
  const W = items[w];
  const P = items[p];
  const F = new Set(moved);
  if (moved.some((s) => boss(text, s)) || (how !== "together" && W.squads.some((s) => boss(text, s)))) return "a boss or the last fight";
  const E = W.squads;
  const rest = P.squads.filter((s) => !F.has(s));
  if (P.unit && P.squads.length !== moved.length) return "part of an array placed by one loop";
  // where the earlier group's own squads are placed (those the recordings show the later ones with)
  const e = items.findIndex((it, i) => i < p && it.kind === "place" && has(it, earlier));
  const placeF = P.unit ? { ...P, moved: true } : { kind: "place", squads: moved, changed: true };
  P.squads = rest;
  P.changed = true;
  if (!rest.length) items.splice(p, 1);
  // the first full kill wait after the old placement, with no step between
  const nextWait = () => {
    for (let i = rest.length ? p + 1 : p; i < items.length; i++) {
      if (items[i].kind === "wait") return i;
      if (items[i].kind === "barrier" || items[i].kind === "eased") break;
    }
    return -1;
  };
  const add = (i, squads) => { items[i] = { ...items[i], squads: [...new Set([...squads, ...items[i].squads])], changed: true }; };
  if (how === "together") {
    // right beside them, before any place or wait that follows their placement
    const at = e < 0 ? w : e + 1;
    if (items.slice(at, w).some((it) => it.kind === "barrier")) return "a step between the two groups";
    const n = nextWait();
    // its own wait, when it held nothing but what moved, goes to the wait on the earlier group
    if (!rest.length && n >= 0 && items[n].squads.every((s) => F.has(s))) {
      add(w, items[n].squads);
      items[w].squads = [...E, ...items[w].squads.filter((s) => !E.includes(s))];
      items.splice(n, 1);
    }
    items.splice(at, 0, placeF);
  } else {
    if (how === "trigger") {
      if (!items.slice(e < 0 ? w + 1 : e + 1, p).some((it) => it.kind === "gate" && it.lines.some((l) => l.includes(".is_triggered()")))) return "our script has no trigger between them";
      if (rest.length) items.splice(p, 0, placeF, { kind: "wait", squads: E, changed: true });
      else {
        items.splice(p, 0, placeF);
        const n = nextWait();
        if (n < 0) return "no later wait to hold the earlier group";
        add(n, E);
      }
      items.splice(w, 1);
    } else {
      // a second group by time counts from what this block already waited on the same earlier group
      const waited = items.slice(0, w).reduce((n, it) => (it.how === "time" && it.squads.join() === E.join() ? n + it.seconds : n), 0);
      if (rest.length) items.splice(p, 0, { kind: "wait", squads: E, changed: true });
      else {
        const n = nextWait();
        if (n < 0) return "no later wait to hold the earlier group";
        add(n, E);
      }
      const eased = { kind: "eased", how, seconds: seconds - waited, squads: E, changed: true, lines: W.pair ? [] : W.lines };
      items.splice(w, 1, ...(how === "time" && eased.seconds <= 0 ? [placeF] : [eased, placeF]));
    }
  }
  // a fight() the edit took apart is written from its items
  block.items = items;
  return "";
}

// One script's text with its rows applied, and what became of each row: "" (holds) or the reason it is not.
export function applyRows(text, list) {
  const parsed = parse(text);
  const why = new Map();
  const todo = new Set(list.filter((r) => !r.left));
  let low = false;
  let changed = false;
  while (todo.size) {
    const at = [];
    for (const r of todo) {
      const where = locate(parsed, r);
      if (where.done || where.why) {
        why.set(r, where.why ?? "");
        todo.delete(r);
      } else at.push({ r, ...where, index: parsed.blocks.indexOf(where.block) });
    }
    if (!at.length) break;
    at.sort((a, b) => a.index - b.index || a.p - b.p || ORDER.indexOf(a.r.how) - ORDER.indexOf(b.r.how) || a.r.seconds - b.r.seconds);
    const first = at[0];
    const batch = at.filter((a) => a.block === first.block && a.p === first.p && a.w === first.w && a.r.how === first.r.how && a.r.seconds === first.r.seconds && a.r.earlier.join() === first.r.earlier.join());
    const moved = [...new Set(batch.map((a) => a.r.later))];
    const reason = move(text, first.block, first.w, first.p, moved, new Set(first.r.earlier), first.r.how, first.r.seconds);
    for (const a of batch) {
      why.set(a.r, reason);
      todo.delete(a.r);
    }
    if (!reason) {
      changed = true;
      low ||= first.r.how === "few_left";
    }
  }
  let out = changed ? emit(parsed, text) : text;
  if (low) out = addLow(out);
  return { text: out, why };
}

// ---- Prison of Elders: the wait is in the phase script, the placements in the faction's -------------------------------------------------
function arena(dir, script, list, why) {
  const faction = `${dir}/${script}`;
  const phase = `${dir}/${readdirSync(dir).find((f) => f.endsWith("_mission2.esp"))}`;
  const handle = script.replace(/\.es$/, "");
  for (const r of list) {
    edit(faction, (text) => edit2(text, r));
  }
  function edit2(text, r) {
    const waves = [...text.matchAll(/^def (r\d+)_wave(\d)\(\):\n(?:    .*\n)*?    (place_\w+\(.*\))$/gm)].map((m) => ({ round: m[1], k: Number(m[2]), squads: refs(m[3].slice(m[3].indexOf("(") + 1, -1), arraysOf(text)) }));
    const later = waves.find((x) => x.squads.includes(r.later));
    const before = later && waves.find((x) => x.round === later.round && x.k === later.k - 1 && x.squads.some((s) => r.earlier.includes(s)));
    if (!before) return (why.set(r, "not the next wave of the same round"), text);
    const { round } = later;
    const [k, j] = [before.k, later.k];
    let reason = "";
    edit(phase, (p) => {
      const wait = `sleep_until(${handle}.${round}_wave${k}_down())\n`;
      const call = `${handle}.${round}_wave${j}()\n`;
      const to = p.indexOf(call);
      const from = p.lastIndexOf(wait, to);
      if (from < 0) return p; // already eased
      if (/_twist_done\(\)/.test(p.slice(from, to))) return ((reason = "a step between the two groups"), p);
      if (r.how !== "few_left" && r.how !== "time") return ((reason = "not a shape of the arena's rounds"), p);
      const eased = r.how === "few_left" ? `sleep_until(${handle}.${round}_wave${k}_low())\n` : `sleep_until_timeout(${handle}.${round}_wave${k}_down(), ${r.seconds})  # read from recordings of the original, one observation\n`;
      return p.slice(0, from) + eased + p.slice(from + wait.length);
    });
    why.set(r, reason);
    if (reason) return text;
    const down = new RegExp(`^(def ${round}_wave${j}_down\\(\\):\\n    return )squads_dead\\((.*)\\)$`, "m");
    const own = down.exec(text);
    const all = [...new Set([...before.squads, ...later.squads])];
    if (own && !refs(own[2], arraysOf(text)).includes(before.squads[0])) {
      const [a, g] = lists(all, arraysOf(text));
      text = text.replace(down, `$1squads_dead(${a}, ${g})`);
    }
    if (r.how === "few_left" && !text.includes(`def ${round}_wave${k}_low():`)) {
      const [a, g] = lists(before.squads, arraysOf(text));
      text = `${addLow(text).replace(/\n+$/, "")}\n\ndef ${round}_wave${k}_low():\n    return squads_low(${a}, ${g}, ${FEW})\n`;
    }
    return text;
  }
}

function edit(file, change) {
  const raw = readFileSync(file, "utf8");
  const crlf = raw.includes("\r\n");
  const out = change(raw.replace(/\r\n/g, "\n"));
  const text = crlf ? out.replace(/\n/g, "\r\n") : out;
  if (text !== raw) writeFileSync(file, text);
}

// the folder of a world's script: <world>/es/<set>/ (its classes) or <world>/es/<set>/<set>/ (its bundles)
export function scriptDir(out, world, script) {
  for (const set of [world, ...["_l32", "_l34", "_l35"].map((l) => world + l)]) {
    for (const dir of [`${out}/${world}/es/${set}/${set}`, `${out}/${world}/es/${set}`]) if (existsSync(`${dir}/${script}`)) return dir;
  }
  return null;
}

// Applies every row to the scripts under `out`; returns Map row -> "" or why the row does not hold.
export function applyWaves(out = process.env.D1_STRIKE_GEN_OUT ?? SCRIPTS, list = rows()) {
  const why = new Map();
  const byFile = new Map();
  for (const r of list) {
    if (r.left || !existsSync(`${out}/${r.world}/es`)) continue;
    const key = `${r.world}\t${r.script}`;
    if (!byFile.has(key)) byFile.set(key, []);
    byFile.get(key).push(r);
  }
  for (const [key, group] of byFile) {
    const [world, script] = key.split("\t");
    const dir = scriptDir(out, world, script);
    if (!dir) {
      group.forEach((r) => why.set(r, "no such script"));
      continue;
    }
    if (world === "arena_champion") arena(dir, script, group, why);
    else {
      edit(`${dir}/${script}`, (text) => {
        const done = applyRows(text, group);
        for (const [r, reason] of done.why) why.set(r, reason);
        return done.text;
      });
    }
  }
  return why;
}
