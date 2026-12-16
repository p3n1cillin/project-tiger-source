// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Arming player triggers in generated scripts. Every generator's script writer (strike-gen/lib.mjs `write`, ttk-a/lib.mjs
// `write`, and the batch writers that rewrite a file after it) runs `armScript`; the objective class templates
// (`objectiveClass`, ttk-a/common.mjs) carry the same arm in announce(). Worlds with no generator in this folder (the portal
// worlds) are brought in line with `node arm.mjs <scripts folder>`, which applies the same pass in place. The static scan in
// test/arm_tree.test.mjs fails when any committed script bypasses it.
//
// What the restored 56578 scripts do (read in place from the private restored set; the counts below were taken by hand
// from it and cannot be reproduced from this repository):
//   1. An objective that waits on a trigger arms it as it goes active: trigger_bubble_objective and trigger_volume_objective
//      (utility_scripts) end objective_begin() with `_player_trigger.reset()`, and dialog_trigger does the same.
//   2. A beat that waits on a trigger of its own arms it just before the wait (e.g. the mission_touchdown nodes and kickoffs,
//      enc_plains_m01, act_moon_m5_strength's gate). Most encounter waits in the originals carry no arm at all; arming them is
//      our choice, made because the host writes the trigger row armed only on reset().
//   3. A second fire is asked for by arming again after the first (enc_blast_dlc01, enc_strength_m3): only where the script
//      wants another fire. Waiting again on a trigger that already fired is not re-armed.
// The host writes the trigger row armed on reset() (incident_natives.armTrigger) and the client fires it once per arm, so a
// wait on a trigger nobody armed never sees the party arrive. `armTriggerWaits` puts `<trigger>.reset()` on the line before the
// first `sleep_until(...)` / `sleep_until_timeout(...)` that reads a trigger the file declares, once per trigger per file.
//
// A trigger read only inside a polled `def` (`def arrived(): return pt_bottom.is_triggered()`, waited on as
// `sleep_until(enc.arrived())`) cannot be armed there: a reset() in the def would re-arm on every poll. `armPolledWaits` /
// `armWorld` arm it at the wait instead: `<path>.<trigger>.reset()` on the line before the first wait that calls the def,
// once per trigger per waiting file. The def can sit in another file of the world, so this pass sees the world's script set
// (the file a path segment names is found by its declaration: `encounter_handle enc_x` is enc_x.es, `<class> <name>` is
// <class>.esu), and the writers run it once a world is written. A trigger the def's file already resets (a blocking def
// that arms it itself, or an objective class that arms it in announce()) and one the waiting file already arms are left
// alone, and a polled def nothing waits on (mars_m06 pt_lights) gets no arm.
//
// Known gaps: a trigger waited on in two threads of one file is armed only at its first textual wait; a polled def that
// reaches its trigger through another def is not followed.

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const ARM_RE = /^(\s*)sleep_until(?:_timeout)?\(/;

export function armTriggerWaits(text) {
  const declared = new Set([...text.matchAll(/^player_trigger[ \t]+(\w+)/gm)].map((m) => m[1]));
  if (declared.size === 0) return text;
  // a script that already arms one keeps its own call
  const armed = new Set([...text.matchAll(/^\s*(\w+)\.reset\(\)/gm)].map((m) => m[1]));
  const out = [];
  for (const line of text.split("\n")) {
    const m = ARM_RE.exec(line);
    if (m) {
      for (const [, name] of line.matchAll(/\b(\w+)\.is_triggered\(\)/g)) {
        if (declared.has(name) && !armed.has(name)) {
          out.push(`${m[1]}${name}.reset()`);
          armed.add(name);
        }
      }
    }
    out.push(line);
  }
  return out.join("\n");
}

// An objective class that binds `_player_trigger` arms it as announce() ends (rule 1): the line goes after the
// `_player_objective.set_active()` that closes announce().
export function armObjectiveClass(text) {
  if (!/^player_trigger[ \t]+_player_trigger\b/m.test(text) || !/^def announce\(\):/m.test(text)) return text;
  const lines = text.split("\n");
  const at = lines.findIndex((l) => /^def announce\(\):/.test(l));
  let end = lines.findIndex((l, i) => i > at && /^\S/.test(l));
  if (end < 0) end = lines.length;
  if (lines.slice(at, end).some((l) => /^\s+_player_trigger\.reset\(\)/.test(l))) return text;
  let set = -1;
  for (let i = at; i < end; i++) if (/^\s+_player_objective\.set_active\(\)/.test(lines[i])) set = i;
  if (set < 0) return text;
  lines.splice(set + 1, 0, lines[set].replace(/_player_objective\.set_active\(\)/, "_player_trigger.reset()"));
  return lines.join("\n");
}

// The player triggers a polled def reads that `text` declares and never resets.
function polledTriggers(text, def) {
  const m = new RegExp(`^def ${def}\\(\\):[^\\n]*\\n`, "m").exec(text);
  if (!m) return [];
  const lines = text.slice(m.index + m[0].length).split("\n");
  const end = lines.findIndex((l) => /^[^\s#]/.test(l));
  const body = (end < 0 ? lines : lines.slice(0, end)).join("\n");
  const out = [];
  for (const [, name] of body.matchAll(/\b(\w+)\.is_triggered\(\)/g)) {
    if (out.includes(name) || !new RegExp(`^player_trigger[ \\t]+${name}\\b`, "m").test(text)) continue;
    if (new RegExp(`(^|[^\\w.])${name}\\.reset\\(\\)`, "m").test(text)) continue;
    out.push(name);
  }
  return out;
}

// The text of the script a dotted path (`enc.sub`) names from `text`, following one declaration per segment.
function resolvePath(text, segs, files) {
  let cur = text;
  for (const seg of segs) {
    // `name` or `name[i]`: an element of a `static_array<class, n> name` is an instance of the class
    const name = seg.replace(/\[.*$/, "");
    const m = new RegExp(`^(?:static_array<)?(\\w+)(?:,[ \\t]*\\d+>)?[ \\t]+${name}[ \\t]*$`, "m").exec(cur);
    if (!m) return null;
    const next = files.get(m[1] === "encounter_handle" ? name : m[1]);
    if (next === undefined) return null;
    cur = next;
  }
  return cur;
}

// `files`: script name (file name without its extension) -> text, the world's script set. Arms the triggers behind the
// polled defs that `text` waits on.
export function armPolledWaits(text, files) {
  const armed = new Set([...text.matchAll(/^\s*([\w.\[\]]+)\.reset\(\)/gm)].map((m) => m[1]));
  const out = [];
  for (const line of text.split("\n")) {
    const w = ARM_RE.exec(line);
    if (w) {
      for (const [, prefix = "", def] of line.matchAll(/(?<![\w.\]])((?:\w+(?:\[[^\]]*\])?\.)*)(\w+)\(\)/g)) {
        const segs = prefix.split(".").filter(Boolean);
        const target = segs.length ? resolvePath(text, segs, files) : text;
        if (target === null) continue;
        for (const name of polledTriggers(target, def)) {
          const path = prefix + name;
          if (armed.has(path)) continue;
          out.push(`${w[1]}${path}.reset()`);
          armed.add(path);
        }
      }
    }
    out.push(line);
  }
  return out.join("\n");
}

export const armScript = (text) => armTriggerWaits(armObjectiveClass(text));

export const isScriptFile = (file) => /\.(es|esp|esu)$/.test(file);

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (isScriptFile(e.name)) yield p;
  }
}

// The world pass: every script under one world's folder, with the world's script set to resolve polled defs in other files.
// Writes the files it changes and returns their paths.
export function armWorld(dir) {
  const paths = [...walk(dir)];
  const files = new Map();
  for (const file of paths) {
    const name = basename(file).replace(/\.[^.]+$/, "");
    if (!files.has(name)) files.set(name, readFileSync(file, "utf8"));
  }
  const changed = [];
  for (const file of paths) {
    const text = readFileSync(file, "utf8");
    const next = armPolledWaits(text, files);
    if (next !== text) {
      writeFileSync(file, next);
      changed.push(file);
    }
  }
  return changed;
}

// A scripts folder holds worlds (<world>/es/...); a world folder is its own world.
export function* worldDirs(dir) {
  const subs = readdirSync(dir, { withFileTypes: true });
  if (subs.some((e) => e.isDirectory() && e.name === "es")) yield dir;
  else for (const e of subs) if (e.isDirectory()) yield join(dir, e.name);
}

// node arm.mjs <scripts folder>: the pass in place, over every .es/.esp/.esu under it, then the world pass over each world;
// prints the files changed.
if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2]) {
  for (const file of walk(process.argv[2])) {
    const text = readFileSync(file, "utf8");
    const next = armScript(text);
    if (next !== text) {
      writeFileSync(file, next);
      console.log(file);
    }
  }
  for (const world of worldDirs(process.argv[2])) for (const file of armWorld(world)) console.log(file);
}
