// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A group arrives when the original sent it, not always "after everything before it is down". waves.tsv holds, for pairs of groups our scripts
// held apart, how the later one came in recordings of the original: with the earlier one (together), when few of it were left (few_left), after a
// time with it still standing (time) or at a place (trigger, never followed). applyWaves() does one thing to a followed pair: it places the later
// group in front of the one full kill wait between the two (behind a new few-left or time limit on the earlier group where the row says so). No
// wait is removed or weakened, and a placement never crosses a trigger, door, objective, flag, dialogue or area wait. A row whose `left` column
// names a reason is not followed. waves.base.tsv keeps every followed block as it was before, so the test can redo the step. Ours: the 2 that
// are "few". Each generator calls applyWaves() after writing; running it again changes nothing (hand-written worlds too).
// test/waves_as_recorded.test.mjs walks every row.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { splitTop } from "./carry.mjs";

export const FEW = 2; // squads' members left (ours, from the recordings' "few")
const SCRIPTS = fileURLToPath(new URL("../../../../ps4/scripts/56578", import.meta.url));
const DATA = fileURLToPath(new URL("waves.tsv", import.meta.url));
const ORDER = ["together", "time", "few_left", "trigger"];
export const BASE = fileURLToPath(new URL("waves.base.tsv", import.meta.url));
const RECORDED = "read from recordings of the original";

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
// lines a placement may pass: they wait for nothing
const NOTE = /^(?:\w+(?:\.\w+)?\.reset\(\)|print\(.*\))$/;
const TRIGGER = /^sleep_until(?:_timeout)?\((?:[\w.]+\.(?:is_triggered|test_any_inside|test_all_inside|was_entered|entered|arrived)\(\)(?: or )?)+(?:, [\d.]+)?\)$/;

// One top-level statement (its comment lines before it, its own line and what is indented under it) -> items
function classify(lines, arrays) {
  const at = lines.findIndex((l) => !/^\s*#/.test(l) && l.trim());
  if (at < 0) return [{ kind: "note", squads: [], lines }];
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
    if (low) return [item("eased", refs(low[1], arrays) ?? [], { how: "few_left" })];
    const calls = [...body.matchAll(dead)];
    if (calls.length && !body.replace(dead, "").replace(/\band\b/g, "").trim()) {
      const squads = calls.map((c) => refs(c[1], arrays));
      // a time limit of our own is the marked one; any other limit on a wait is a step like the rest
      if (squads.every(Boolean)) {
        if (limit === undefined) return [item("wait", squads.flat())];
        if (lines[at].includes(RECORDED)) return [item("eased", squads.flat(), { how: "time", seconds: Number(limit) })];
      }
    }
  }
  return [item(TRIGGER.test(code) ? "trigger" : NOTE.test(code) ? "note" : "barrier")];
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
      } else out.push(`    sleep_until_timeout(${dead(it.squads)}, ${it.seconds})  # ${RECORDED}, one observation`);
    }
    out.push(...(b.tail ?? []));
  }
  return out.join("\n");
}

const lowHelper = `# Ours: the next group comes when ${FEW} or fewer of this one are left (see tools/strike-gen/waves.mjs). A squad counts once reported.
def squads_low(squads, groups, n):
    ok = true
    left = 0
    for sq in squads:
        if not squad_gone(sq):
            if not sq.was_reported_alive():
                ok = false
            left = left + sq.alive_count()
    for group in groups:
        for sq in group:
            if not squad_gone(sq):
                if not sq.was_reported_alive():
                    ok = false
                left = left + sq.alive_count()
    return ok and left <= n

`;
// before the first def or script (and its annotations)
const addLow = (text) => (/^def squads_low\(/m.test(text) ? text : text.replace(/^(?:@\w+\(\)\n)*(?:def|script) /m, (m) => `${lowHelper}${m}`));

// ---- the rule -------------------------------------------------------------------------------------------------------------------------
export const flags = (text) => ({
  boss: (ref) => /(^|_)(mini|m)?(boss|ultra)(_squad)?\d*(\[\d+\])?$/i.test(ref) || text.includes(`gone(${ref}, "${ref}", true,`),
  kit: /^def squad_gone\(/m.test(text),
});
const placements = (items, squad) => items.flatMap((it, i) => (it.kind === "place" && it.squads.includes(squad) ? [i] : []));

// Where one row stands in the items of the block that places its later squad: { done } when nothing but placements lies between the earlier
// group's last placement and it (or it already stands behind the row's limit), { w, p, last } when the one full kill wait on the earlier group
// does, else { why }.
export function locate(items, row) {
  const [p] = placements(items, row.later);
  const at = row.earlier.map((s) => placements(items, s));
  if (at.some((a) => !a.length)) return { why: "the earlier group is waited on elsewhere" };
  if (at.some((a) => a.length > 1)) return { why: "placed more than once" };
  const members = new Set(row.earlier);
  const has = (it) => it.squads.some((s) => members.has(s));
  const first = Math.min(...at.map((a) => a[0]));
  const last = Math.max(...at.map((a) => a[0]));
  if (last > p || (last === p && first !== p) || items.slice(first, last).some((it) => it.kind === "wait" && has(it))) return { why: "the earlier group is not placed at once" };
  const steps = items.slice(last + 1, p).map((it, i) => ({ it, i: last + 1 + i })).filter(({ it }) => it.kind !== "place" && it.kind !== "note");
  if (!steps.length) return { done: true };
  if (steps.some(({ it }) => it.kind === "trigger")) return { why: "a trigger stands between" };
  if (row.how === "trigger") return { why: "our script has no trigger between them" };
  const waits = steps.filter(({ it }) => it.kind === "wait");
  if (waits.length === 0 && row.how !== "together" && steps.every(({ it }) => it.kind === "eased")) return { done: true };
  if (waits.length !== 1 || !has(waits[0].it) || steps.at(-1) !== waits[0]) return { why: "a step between the two groups" };
  if (steps.length > 1 && (row.how === "together" || !steps.slice(0, -1).every(({ it }) => it.kind === "eased"))) return { why: "a step between the two groups" };
  return { w: waits[0].i, p, last };
}

// Places the squads `moved` (all placed by the item at p) in front of the kill wait at w. Returns the new items, or a reason.
function move(items, { w, p, last }, moved, how, seconds, { boss, kit }) {
  const W = items[w];
  const P = items[p];
  const F = new Set(moved);
  if (moved.some(boss) || (how !== "together" && W.squads.some(boss))) return { why: "a boss or the last fight" };
  if (moved.some((s) => W.squads.includes(s))) return { why: "its own wait stands between" };
  if (P.unit && P.squads.length !== moved.length) return { why: "part of an array placed by one loop" };
  if (how === "few_left" && !kit) return { why: "no wait instance to count what is left" };
  const insert = [];
  if (how !== "together") {
    const limits = items.slice(last + 1, w).filter((it) => it.kind === "eased");
    if (limits.some((it) => it.how !== how || it.squads.join() !== W.squads.join())) return { why: "the group's wait already has another limit" };
    // a second group by time counts from what the block already waited on the same earlier group
    const waited = limits.reduce((n, it) => n + (it.seconds ?? 0), 0);
    if (how === "few_left" ? !limits.length : seconds > waited) insert.push({ kind: "eased", how, ...(how === "time" ? { seconds: seconds - waited } : {}), squads: W.squads, changed: true });
  }
  // one squad's own lines (or a loop's) move as they are: they give it its task
  insert.push(P.unit ? P : { kind: "place", squads: moved, changed: true });
  const out = [...items];
  const rest = P.squads.filter((s) => !F.has(s));
  if (rest.length) out[p] = { ...P, squads: rest, changed: true };
  // a fight() that is taken apart is written from its items, its comment once
  if (W.pair) out[w] = { ...W, lines: [] };
  if (rest.length && P.pair && out[p + 1]?.pair === P.pair) out[p + 1] = { ...out[p + 1], lines: [] };
  if (!rest.length) out.splice(p, 1);
  out.splice(w, 0, ...insert);
  return { items: out };
}

// The rows of one block applied to its items: { items, why: Map row -> "" or why it does not hold, changed, low }.
export function applyItems(items, list, script) {
  const why = new Map();
  const todo = new Set(list);
  let changed = false;
  let low = false;
  while (todo.size) {
    const at = [];
    for (const r of todo) {
      const where = locate(items, r);
      if (where.done || where.why) {
        why.set(r, where.why ?? "");
        todo.delete(r);
      } else at.push({ r, ...where });
    }
    if (!at.length) break;
    at.sort((a, b) => a.w - b.w || ORDER.indexOf(a.r.how) - ORDER.indexOf(b.r.how) || a.r.seconds - b.r.seconds || a.p - b.p);
    const first = at[0];
    const key = (a) => [a.w, a.p, a.r.how, a.r.seconds, a.r.earlier.join()].join(" ");
    const batch = at.filter((a) => key(a) === key(first));
    const moved = [...new Set(batch.map((a) => a.r.later))];
    const done = move(items, first, moved, first.r.how, first.r.seconds, script);
    for (const a of batch) {
      why.set(a.r, done.why ?? "");
      todo.delete(a.r);
    }
    if (done.items) {
      items = done.items;
      changed = true;
      low ||= first.r.how === "few_left";
    }
  }
  return { items, why, changed, low };
}

// ---- the blocks as they were (waves.base.tsv) ---------------------------------------------------------------------------------------
// What the rule reads of a block: placements (neighbours as one), waits and limits with their squads, and the other steps by kind.
export function normalize(items) {
  const out = [];
  for (const it of items) {
    if (it.kind === "note") continue;
    const prev = out.at(-1);
    if (it.kind === "place" && prev?.kind === "place") prev.squads = [...new Set([...prev.squads, ...it.squads])].sort();
    else out.push({ kind: it.kind, squads: [...it.squads].sort(), ...(it.how ? { how: it.how } : {}), ...(it.seconds ? { seconds: it.seconds } : {}) });
  }
  return out;
}
const KINDS = { place: "P", wait: "W", eased: "E", trigger: "T", barrier: "B", note: "N" };
export const encode = (items) => items.map((it) => [KINDS[it.kind], it.how ?? "", it.seconds ?? "", it.squads.join(","), it.unit ?? ""].join(":")).join(";");
export const decode = (text) => text.split(";").map((t) => {
  const [k, how, seconds, squads, unit] = t.split(":");
  return { kind: Object.keys(KINDS).find((n) => KINDS[n] === k), squads: squads ? squads.split(",") : [], ...(how ? { how } : {}), ...(seconds ? { seconds: Number(seconds) } : {}), ...(unit ? { unit } : {}) };
});

export function baseRows(file = BASE) {
  if (!existsSync(file)) return new Map();
  return new Map(readFileSync(file, "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("#")).map((l) => {
    const [world, script, head, items] = l.split("\t");
    return [`${world}\t${script}\t${head}`, items];
  }));
}
export function writeBase(map, file = BASE) {
  const head = `# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
# Each script block that waves.tsv's followed rows touch, as it was before waves.mjs: world, script, the block's first line, its steps
# (kind:how:seconds:squads:array loop; P place, W full wait, E limit, T trigger, B another step, N nothing). Written by waves.mjs.
`;
  writeFileSync(file, head + [...map].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${k}\t${v}\n`).join(""));
}

// One script's text with its rows applied: { text, why: Map row -> "" or why it does not hold, before: [[block head, items as they were]] }
// for the blocks it changed.
export function applyRows(text, list) {
  const parsed = parse(text);
  const script = flags(text);
  const why = new Map();
  const before = [];
  const byBlock = new Map();
  for (const r of list) {
    if (r.left) continue;
    const found = parsed.blocks.flatMap((b) => placements(b.items, r.later).map(() => b));
    if (found.length !== 1) {
      why.set(r, found.length ? "placed more than once" : "placed by the script's own helper, loop or branch");
      continue;
    }
    if (!byBlock.has(found[0])) byBlock.set(found[0], []);
    byBlock.get(found[0]).push(r);
  }
  let changed = false;
  let low = false;
  for (const [block, group] of byBlock) {
    const done = applyItems(block.items, group, script);
    for (const [r, reason] of done.why) why.set(r, reason);
    if (!done.changed) continue;
    before.push([block.head.at(-1), block.items]);
    block.items = done.items;
    changed = true;
    low ||= done.low;
  }
  let out = changed ? emit(parsed, text) : text;
  if (low) out = addLow(out);
  return { text: out, why, before };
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

// Applies every row to the scripts under `out`; returns Map row -> "" or why the row does not hold. A block it changes in the committed
// scripts has its earlier form written to waves.base.tsv.
export function applyWaves(out = process.env.D1_STRIKE_GEN_OUT ?? SCRIPTS, list = rows(), baseFile = out === SCRIPTS ? BASE : null) {
  const why = new Map();
  const byFile = new Map();
  for (const r of list) {
    if (r.left || !existsSync(`${out}/${r.world}/es`)) continue;
    const key = `${r.world}\t${r.script}`;
    if (!byFile.has(key)) byFile.set(key, []);
    byFile.get(key).push(r);
  }
  const base = baseFile ? baseRows(baseFile) : null;
  let stale = false;
  for (const [key, group] of byFile) {
    const [world, script] = key.split("\t");
    const dir = scriptDir(out, world, script);
    if (!dir) {
      group.forEach((r) => why.set(r, "no such script"));
      continue;
    }
    edit(`${dir}/${script}`, (text) => {
      const done = applyRows(text, group);
      for (const [r, reason] of done.why) why.set(r, reason);
      for (const [head, items] of done.before) {
        const id = `${key}\t${head}`;
        if (base && base.get(id) !== encode(items)) {
          base.set(id, encode(items));
          stale = true;
        }
      }
      return done.text;
    });
  }
  if (stale) writeBase(base, baseFile);
  return why;
}
