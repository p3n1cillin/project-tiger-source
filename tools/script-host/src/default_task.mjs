// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// OPT-IN (D1_SCRIPTS_DEFAULT_TASK=1): a default top-level task for a placed squad whose script gave it none.
//
// The 56578 client moves a squad to firing areas only when its squad row carries both the objective reference and a top-level task
// index with that task's influencer; it never picks a task itself. A script says which with set_task(). Most of our scripts call
// set_objective() and never set_task(), so their squads leave the host with task -1 and stand at their spawn. With the knob on, a
// squad change that places bodies (bodies > 0 after none) on a squad that has an objective and no task is given one. THIS IS OURS, a
// stand-in for whatever the original script chose, never the original's choice. A script's own set_task always wins (a change that
// already carries a task is never touched). Rules, in order:
//   name     the squad's row name (last dotted part, trailing [i] dropped, a leading sq_ removed; failing that, trailing digits and
//            then a trailing _<letter> stripped one step at a time: _a1 -> _a -> none, 01 -> none) hashes (FNV-1) to a task name of
//            its objective.
//   nearest  needs positions for the squad's spawn points and for the firing areas of each task's options; picks the task whose areas
//            are nearest the squad's spawn centroid, skipping tasks whose areas cannot hold the squad (sum of max_live < bodies where
//            every option has a limit). The content export carries no positions today, so the host gives no geometry and this rule
//            never fires; it is here so it can once a source for positions exists. No coordinates are invented.
//   first    the objective's lowest-index task with at least one option that names a firing area. An export that has no option data at
//            all (older exports) cannot say, so its task 0 is taken and the log line says so. Not used in NO_FIRST_WORLDS (below):
//            there a squad only this rule would settle is left as its script placed it, with neither a task nor a default objective.
// A squad with no objective at all is left alone, unless D1_SCRIPTS_DEFAULT_OBJECTIVE is on (src/default_objective.mjs): then a placed
// squad whose script gave it no objective is given one first and, whether or not D1_SCRIPTS_DEFAULT_TASK is on, the rules above run on
// it (the objective knob implies the task for the squads it gave an objective to; a squad whose script gave the objective still gets a
// task only with the task knob). Nothing changes when both knobs are off: apply() is not even constructed.

import { pickObjective } from "./default_objective.mjs";

// Worlds whose one objective spans several rooms, where rule "first" gives every squad the same room's task and players saw the result.
// The Dark Within: the dome bundle has one objective for the basement and the upper dome, so the wizard and her group got the basement
// squads' task. Testers on Our servers saw them in the earlier dark room, and groups arriving one at a time: the first group of seven
// filled in 0.1-0.6 s in five sessions without the default task, and in 2.2-6.8 s in three with it (14-16 December 2026). Other
// changes went live between the two sets, so this fits the default task as the cause but is not a controlled comparison.
// Shrine of Oryx: one objective for the whole Upper Citadel; the hall, ledge and temple groups all got the same task, and testers met the baron
// in the first room. The Ruling House: the first servitor got its objective's first task and testers met it a room back (16 December 2026; the
// cause is read from the rows and the reports, not from a controlled comparison).
export const NO_FIRST_WORLDS = new Set(["act_cosmo_m1_dome_a", "act_moon_m6_reactor", "mission_pact"]);

const nameOfRow = (row) => String(row.name ?? "");

// The squad's own name as a script member would be written: the last dotted part of the row name, [i] dropped, sq_ removed.
export function squadStem(rowName) {
  let s = String(rowName);
  s = s.slice(s.lastIndexOf(".") + 1);
  s = s.replace(/\[\d+\]$/, "");
  return s.replace(/^sq_/, "");
}

// The stem, then progressively shorter names: trailing digits off, else a trailing _<letter> off, until nothing is left.
export function stemCandidates(stem) {
  const out = [];
  let s = stem;
  while (s.length > 0 && !out.includes(s)) {
    out.push(s);
    if (/\d$/.test(s)) s = s.replace(/\d+$/, "");
    else if (/_[A-Za-z]$/.test(s)) s = s.slice(0, -2);
    else if (s.endsWith("_")) s = s.slice(0, -1);
    else break;
  }
  return out;
}

export const defaultTaskEnv = (env = process.env) => (env.D1_SCRIPTS_DEFAULT_TASK ?? "").trim() === "1";

const hex = (n) => `0x${(n >>> 0).toString(16).toUpperCase().padStart(8, "0")}`;
const hasArea = (task) => (task.options ?? []).some((o) => o.firing_area !== undefined && o.firing_area !== null);
const sqDist = (a, b) => a.reduce((sum, v, i) => sum + (v - (b[i] ?? 0)) ** 2, 0);

export function pickNameTask(tasks, rowName, fnv1) {
  const byHash = new Map();
  tasks.forEach((t, i) => {
    if (!byHash.has(t.name >>> 0)) byHash.set(t.name >>> 0, i);
  });
  for (const cand of stemCandidates(squadStem(rowName))) {
    const i = byHash.get(fnv1(cand) >>> 0);
    if (i !== undefined) return { index: i, label: cand };
  }
  return undefined;
}

// geometry: { squadCentroid(row) -> number[] | undefined, areaCentre(ref) -> number[] | undefined }
export function pickNearestTask(tasks, row, bodies, geometry) {
  const from = geometry?.squadCentroid?.(row);
  if (!from) return undefined;
  let best;
  tasks.forEach((task, index) => {
    const options = (task.options ?? []).filter((o) => o.firing_area);
    if (options.length === 0) return;
    if (bodies > 0 && options.every((o) => o.max_live >= 0)) {
      const room = options.reduce((sum, o) => sum + o.max_live, 0);
      if (room < bodies) return;
    }
    for (const o of options) {
      const at = geometry.areaCentre?.(o.firing_area);
      if (!at) continue;
      const d = sqDist(from, at);
      if (best === undefined || d < best.d) best = { d, index };
    }
  });
  return best && { index: best.index };
}

export function pickFirstTask(tasks) {
  const at = tasks.findIndex(hasArea);
  if (at >= 0) return { index: at };
  if (tasks.length > 0 && tasks.every((t) => t.options === undefined)) return { index: 0, noOptionData: true };
  return undefined;
}

export class DefaultTask {
  // options: { bundles, types, fnv1, log(text), geometry?, objectiveMode?: "1" | "base", tasks?: false }
  // objectiveMode set: squads with no objective get one (src/default_objective.mjs). tasks false: only a squad given an objective here gets a task.
  // first false: rule "first" is not used (NO_FIRST_WORLDS); a squad it would have settled keeps exactly what its script gave it.
  constructor({ bundles, types, fnv1, log, geometry, objectiveMode, tasks = true, first = true }) {
    this.first = first;
    this.types = types;
    this.objectiveMode = objectiveMode;
    this.tasksForAll = tasks;
    this.objectivesByBundle = new Map(); // bundle -> objective rows that have tasks
    this.fnv1 = fnv1;
    this.log = log ?? (() => undefined);
    this.geometry = geometry;
    this.rows = new Map();
    for (const tag of bundles) {
      for (const row of tag.rows) {
        if (row.typeId === types.Squad || row.typeId === types.Objective) {
          this.rows.set(`${row.typeId}:${tag.bundle >>> 0}:${row.typeIndex}`, row);
          if (row.typeId === types.Objective && (row.tasks ?? []).length > 0) {
            const at = this.objectivesByBundle.get(tag.bundle >>> 0) ?? [];
            at.push(row);
            this.objectivesByBundle.set(tag.bundle >>> 0, at);
          }
        }
      }
    }
    this.squads = new Map(); // key -> { bodies, wave, given: {task, taskInfluencer} | null, counted }
    this.stats = new Map(); // key -> { name, placements, how, task }: how it last got its task
  }

  stat(key, name) {
    let s = this.stats.get(key);
    if (!s) {
      s = { how: undefined, name, placements: 0, task: undefined };
      this.stats.set(key, s);
    }
    return s;
  }

  // A squad's rows were cleared (hard wipe or phase reset): every squad starts over.
  reset() {
    this.squads.clear();
  }

  // The change to forward: the same object when nothing applies, else a copy carrying the task.
  apply(change) {
    if (change?.kind !== "squad" || !change.state) return change;
    const { item, state } = change;
    const key = `${item.bundle >>> 0}:${item.typeIndex}`;
    const row = this.rows.get(`${this.types.Squad}:${key}`);
    if (!row) return change;
    let mem = this.squads.get(key);
    if (!mem) this.squads.set(key, (mem = { bodies: 0, decided: false, given: undefined, givenObjective: undefined, objDecided: false, wave: undefined }));
    const bodies = state.bodies ?? 0;
    const placing = bodies > 0 && (mem.bodies <= 0 || state.wave !== mem.wave);
    mem.bodies = bodies;
    mem.wave = state.wave;
    if (bodies <= 0) {
      mem.decided = false;
      mem.given = undefined;
      mem.givenObjective = undefined;
      mem.objDecided = false;
      return change;
    }
    const stat = this.stat(key, nameOfRow(row));
    if (placing) {
      stat.placements += 1;
      mem.decided = false;
      mem.given = undefined;
      mem.givenObjective = undefined;
      mem.objDecided = false;
    }
    if (typeof state.task === "number" && state.task >= 0) {
      if (!mem.decided) {
        mem.decided = true;
        stat.how = "script";
        stat.task = state.task;
      }
      return change; // the script's own set_task wins
    }
    let objective = state.objective;
    if (objective && mem.givenObjective) {
      // The script named an objective after we gave one: its own wins, and the task is chosen again on it.
      mem.givenObjective = undefined;
      mem.decided = false;
      mem.given = undefined;
    }
    if (objective && !mem.objDecided) {
      mem.objDecided = true;
      stat.objective = "script";
    }
    if (!objective && this.objectiveMode) {
      if (!mem.objDecided) {
        mem.objDecided = true;
        mem.givenObjective = this.chooseObjective(row, item.bundle, stat);
      }
      objective = mem.givenObjective?.objective;
    }
    if (!objective) {
      if (!mem.decided) stat.how = stat.how === undefined ? "no-objective" : stat.how;
      return change;
    }
    if (!this.tasksForAll && !mem.givenObjective) return change;
    if (!mem.decided) {
      mem.decided = true;
      mem.given = mem.givenObjective?.task !== undefined
        ? this.chosen(row, objective, mem.givenObjective.task, mem.givenObjective.label, stat)
        : this.choose(row, objective, bodies, stat);
      // Without rule "first" an objective of ours with no task is not sent either: the squad stays as its script placed it.
      if (!mem.given && !this.first) mem.givenObjective = undefined;
    }
    if (!mem.given && !mem.givenObjective) return change;
    const next = { ...state };
    if (mem.givenObjective) next.objective = mem.givenObjective.objective;
    if (mem.given) {
      next.task = mem.given.task;
      next.taskInfluencer = mem.given.taskInfluencer;
    }
    return { ...change, state: next };
  }

  // The objective for a squad that has none (mode "1" or "base"); logged once per placement.
  chooseObjective(row, bundle, stat) {
    const pick = pickObjective({
      fnv1: this.fnv1,
      mode: this.objectiveMode,
      objectives: this.objectivesByBundle.get(bundle >>> 0) ?? [],
      rowName: row.name,
    });
    if (!pick.objective) {
      stat.objective = `open-${pick.open}`;
      this.log(`default-objective: ${row.name} left open (${pick.open})`);
      return undefined;
    }
    stat.objective = pick.rule;
    this.log(`default-objective: ${row.name} -> ${pick.objective.name} (${pick.rule})`);
    return {
      label: pick.label,
      objective: { bundle: bundle >>> 0, typeId: this.types.Objective, typeIndex: pick.objective.typeIndex },
      task: pick.task,
    };
  }

  // A task the objective rule already named (rule 0): no further choice, the same log line the name rule writes.
  chosen(row, objective, index, label, stat) {
    const obj = this.rows.get(`${this.types.Objective}:${objective.bundle >>> 0}:${objective.typeIndex}`);
    const task = obj.tasks[index];
    stat.how = "name";
    stat.task = index;
    this.log(`default-task: ${row.name} -> task ${index} "${label}" (name)`);
    return { task: index, taskInfluencer: task.influencer };
  }

  choose(row, objective, bodies, stat) {
    const obj = this.rows.get(`${this.types.Objective}:${objective.bundle >>> 0}:${objective.typeIndex}`);
    const tasks = obj?.tasks ?? [];
    if (tasks.length === 0) {
      stat.how = "none";
      return undefined;
    }
    let hit;
    let rule;
    let label;
    if ((hit = pickNameTask(tasks, row.name, this.fnv1))) {
      rule = "name";
      label = hit.label;
    } else if ((hit = pickNearestTask(tasks, row, bodies, this.geometry))) {
      rule = "nearest";
    } else if (!this.first) {
      this.log(`default-task: ${row.name} left as placed (rule first is off in this world)`);
    } else if ((hit = pickFirstTask(tasks))) {
      rule = hit.noOptionData ? "first, export has no option data" : "first";
    }
    if (!hit) {
      stat.how = "none";
      return undefined;
    }
    const task = tasks[hit.index];
    stat.how = rule.split(",")[0];
    stat.task = hit.index;
    this.log(`default-task: ${row.name} -> task ${hit.index} "${label ?? hex(task.name)}" (${rule})`);
    return { task: hit.index, taskInfluencer: task.influencer };
  }

  // Per-run summary for tools/task-report.mjs: one count per distinct squad placed, by how it got its task.
  summary() {
    const out = { name: 0, first: 0, nearest: 0, none: 0, noObjective: [], objective: {}, placed: 0, placements: 0, script: 0 };
    for (const s of this.stats.values()) {
      out.placed += 1;
      out.placements += s.placements;
      // By how the squad last got its objective: script, a default rule, or open-several / open-none (D1_SCRIPTS_DEFAULT_OBJECTIVE).
      if (s.objective) out.objective[s.objective] = (out.objective[s.objective] ?? 0) + 1;
      if (s.how === "no-objective") out.noObjective.push(s.name);
      else if (s.how in out) out[s.how] += 1;
      else out.none += 1;
    }
    return out;
  }
}
