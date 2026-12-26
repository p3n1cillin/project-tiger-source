#!/usr/bin/env node
// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The mission sandbox without its page, with JSON for other tools. Offline, synthetic: not in-game.
//
//   sandbox-cli.mjs check --world W | --all [--json] [--no-wipe] [--jobs 2] [--out FILE]
//   sandbox-cli.mjs play --world W [--from N] [--limit SECONDS] [--json]
//   sandbox-cli.mjs back <activity-host.log> [--at SECONDS] [--run N] [--json]
//
// Common: --maps DIR (as for sandbox.mjs). D1_BUNDLES_DIR: your own content export; without it check reads only the
// script text, and names in a log stay row keys.

import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { hung, parseLog, stateAt } from "../src/sandbox_back.mjs";
import { checkWorld, KINDS, NOT_CHECKED, scriptLines } from "../src/sandbox_check.mjs";
import { dataDir, headless, listWorlds, mapsDir, openWorld } from "./sandbox.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const SCRIPTS = resolve(HERE, "../../../ps4/scripts/56578");
export const CLI = fileURLToPath(import.meta.url);

export async function check({ world, maps = mapsDir(), wipe = true }) {
  const { api } = await loadBullshcript();
  return checkWorld({ world, scripts: join(SCRIPTS, world), api, open: openWorld, maps, wipe });
}

// How many worlds at once: never none, which would check nothing.
export const jobsOf = (jobs) => Math.max(1, Math.trunc(jobs) || 2);

// Every world, each in a process of its own (a world's script options are read from the environment).
export async function checkAll({ maps = mapsDir(), wipe = true, jobs = 2, say = () => {} }) {
  const worlds = listWorlds(maps).map((w) => w.world);
  const results = new Array(worlds.length);
  let next = 0;
  const one = async () => {
    for (let i = next++; i < worlds.length; i = next++) {
      const args = [CLI, "check", "--world", worlds[i], "--maps", maps, "--json", ...(wipe ? [] : ["--no-wipe"])];
      results[i] = await new Promise((done) => execFile(process.execPath, args, { maxBuffer: 1 << 26, timeout: 10 * 60 * 1000 }, (error, out, err) => {
        try {
          done(JSON.parse(out));
        } catch {
          done({ world: worlds[i], problems: [], skipped: [], error: String(err || error?.message || "no answer").trim().split("\n").at(-1) });
        }
      }));
      say(`${i + 1}/${worlds.length} ${worlds[i]}`);
    }
  };
  await Promise.all(Array.from({ length: jobsOf(jobs) }, one));
  const counts = {};
  for (const p of results.flatMap((r) => r.problems)) {
    const id = `${p.kind} ${p.sure}${p.likely ? " (probably on purpose)" : ""}`;
    counts[id] = (counts[id] ?? 0) + 1;
  }
  return { worlds: results, counts, notChecked: NOT_CHECKED };
}

export async function back({ text, at, run, maps = mapsDir() }) {
  const runs = parseLog(text);
  const chosen = runs[run ?? runs.length - 1];
  if (!chosen) throw new Error(runs.length ? `the log has runs 0 to ${runs.length - 1}` : "no scripted mission in this log (D1_AH_SCRIPTS off?)");
  let rows = new Map();
  let lines;
  try {
    const client = await openWorld({ world: chosen.world, maps });
    rows = new Map([...client.rows].map(([key, r]) => [key, { name: r.name, at: client.place(key) }]));
    client.close();
    lines = scriptLines(join(SCRIPTS, chosen.world), chosen.world);
  } catch {
    // a world we have no scripts for: keys stay keys
  }
  const named = (key) => ({ key, ...(rows.get(key) ?? {}) });
  const events = chosen.events.map((e) => (e.key ? { ...e, ...named(e.key) } : e));
  const out = {
    runs: runs.map((r, i) => ({ run: i, activity: r.activity, world: r.world, seconds: r.seconds })),
    run: runs.indexOf(chosen), world: chosen.world, seconds: chosen.seconds, events,
    hung: hung(chosen, lines),
  };
  if (at !== undefined) out.state = stateAt({ ...chosen, events }, at);
  return out;
}

const option = (argv, name) => {
  const i = argv.indexOf(name);
  return i < 0 ? undefined : argv[i + 1];
};

// 0: nothing to look at. 1: problems listed. 2: a world, or every world, was not checked. "Probably on purpose" does
// not count.
export const exitCode = (worlds) => (worlds.length === 0 || worlds.some((w) => w.error) ? 2 : worlds.some((w) => w.problems.some((p) => !p.likely)) ? 1 : 0);

const where = (p) => (p.file ? `${p.file}:${p.line}` : "(no line)");

async function main([command, ...argv]) {
  const json = argv.includes("--json");
  const world = option(argv, "--world");
  const maps = mapsDir(option(argv, "--maps"));
  const print = (value) => console.log(JSON.stringify(value));
  if (command === "check") {
    const wipe = !argv.includes("--no-wipe");
    if (!world && !argv.includes("--all")) throw new Error("check wants --world W or --all");
    const result = world ? await check({ world, maps, wipe })
      : await checkAll({ maps, wipe, jobs: Number(option(argv, "--jobs") ?? 2), say: (l) => console.error(l) });
    if (!world) {
      // The page's list over all missions reads this file.
      const out = resolve(option(argv, "--out") ?? join(dataDir(), "problems.json"));
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, JSON.stringify(result));
    }
    const list = result.worlds ?? [result];
    process.exitCode = exitCode(list);
    if (json) return print(result);
    const line = (r, p) => console.log(`${r.world}  ${p.sure}  ${p.kind}  ${where(p)}  ${p.text}`);
    for (const r of list) {
      if (r.error) console.log(`${r.world}: not checked: ${r.error}`);
      for (const p of r.problems) if (!p.likely) line(r, p);
      for (const s of r.skipped) console.log(`${r.world}: ${s}`);
    }
    const onPurpose = list.flatMap((r) => r.problems.filter((p) => p.likely).map((p) => [r, p]));
    if (onPurpose.length > 0) console.log(`# probably on purpose (${onPurpose.length}):`);
    for (const [r, p] of onPurpose) line(r, p);
    for (const [kind, n] of Object.entries(result.counts ?? {}).sort()) console.log(`${n}\t${kind}`);
    for (const [kind, what] of world ? [] : Object.entries(KINDS)) console.log(`# ${kind}: ${what}`);
    for (const n of NOT_CHECKED) console.log(`# not checked: ${n}`);
    return undefined;
  }
  if (command === "play") {
    if (!world) throw new Error("play wants --world");
    const from = option(argv, "--from") === undefined ? undefined : Number(option(argv, "--from"));
    const result = await headless({ world, maps, from, limit: Number(option(argv, "--limit") ?? 1800) });
    if (json) return print(result);
    console.log(`${world}: ${result.summary.outcome} after ${result.summary.seconds} s of simulation, step ${result.summary.step}`);
    for (const f of result.findings) console.log(`  [${f.t} s] ${f.finding}: ${f.text}`);
    return undefined;
  }
  if (command === "back") {
    const file = argv.find((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--at") && !["--run", "--maps"].includes(argv[i - 1]));
    if (!file) throw new Error("back wants an activity-host.log");
    const at = option(argv, "--at") === undefined ? undefined : Number(option(argv, "--at"));
    const run = option(argv, "--run") === undefined ? undefined : Number(option(argv, "--run"));
    const result = await back({ text: readFileSync(file, "utf8"), at, run, maps });
    if (json) return print(result);
    console.log(`${result.world}: run ${result.run} of ${result.runs.length}, ${result.seconds} s`);
    if (result.state) console.log(JSON.stringify(result.state, null, 1));
    else for (const e of result.events) console.log(`  [${e.t} s] ${e.kind} ${e.name ?? e.key ?? e.text ?? ""}${e.count === undefined ? "" : ` ${e.count}`}`);
    const h = result.hung;
    if (h) {
      console.log(`longest quiet: ${h.seconds} s from ${h.from} s in ${h.step}; enemies alive: ${h.alive.join(", ") || "none"}`);
      for (const w of h.waits) console.log(`  the step's script waits at ${where(w)}: ${w.code}`);
    }
    return undefined;
  }
  throw new Error("want check, play or back");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main(process.argv.slice(2)).catch((error) => {
    console.error(`sandbox: ${error.message}`);
    process.exitCode = 2;
  });
}
