// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Lua BullShcript's own compiler emits for the project's 56578 mission scripts
// (ps4/scripts/56578/<world>/, our own .es/.esp/.esu), one .lua per declaration plus
// an index.json, each output checked with BullShcript's compileLua.
//
//   node tools/bs-to-lua.mjs <world dir> --out <dir> [--keep-going]
//   node tools/bs-to-lua.mjs --all --out <dir> [--keep-going]
//
// The world is loaded the way the sidecar loads it (ScriptSet.fromDir). Generated Lua
// is output only: write it outside the repository and never commit it.

import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { ScriptSet } from "../src/scripts.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const SCRIPTS_56578 = resolve(HERE, "../../../ps4/scripts/56578");

function safeName(name) {
  return name.replace(/[^A-Za-z0-9_.-]/g, "_");
}

// Compile `files` ([{path, text}]) and return {decls, diagnostics, globals}; decls carry
// the Lua, its source file, line map and compileLua result. `bs` is loadBullshcript()'s value.
export function bsToLua(bs, set) {
  const api = bs.api;
  const diagnostics = set.compiled.diagnostics.map((d) => ({
    line: d.line,
    message: d.message.startsWith(`${d.path}:${d.line}: `) ? d.message.slice(`${d.path}:${d.line}: `.length) : d.message,
    path: d.path,
    severity: d.severity,
    text: `${d.path}:${d.line}: ${d.severity}: ${d.message.startsWith(`${d.path}:${d.line}: `) ? d.message.slice(`${d.path}:${d.line}: `.length) : d.message}`,
  }));
  const used = new Map();
  const decls = [];
  for (const d of set.compiled.decls) {
    if (!d.lua) continue;
    let stem = safeName(d.name);
    const n = used.get(stem) ?? 0;
    used.set(stem, n + 1);
    if (n > 0) stem = `${stem}.${n}`;
    const entry = {
      decl: d.name,
      diagnostics: diagnostics.filter((x) => x.path === d.path),
      file: `${stem}.lua`,
      globals: [],
      kind: d.kind,
      lineMap: d.lineMap,
      lua: d.lua,
      luaLines: d.lua.split("\n").length,
      luaOk: true,
      luaError: undefined,
      source: d.path,
    };
    try {
      const chunk = api.compileLuaChunk(d.lua, { chunkName: d.chunkName });
      entry.globals = [...api.globalReads(chunk).keys()].sort();
    } catch (error) {
      entry.luaOk = false;
      entry.luaError = String(error?.message ?? error);
    }
    decls.push(entry);
  }
  return { decls, diagnostics };
}

// Writes the .lua files and index.json under `outDir`; returns the result with counts.
export function writeWorld(result, outDir, world) {
  rmSync(outDir, { force: true, recursive: true });
  mkdirSync(outDir, { recursive: true });
  for (const d of result.decls) {
    writeFileSync(join(outDir, d.file), d.lua.endsWith("\n") ? d.lua : `${d.lua}\n`);
  }
  const index = {
    diagnostics: result.diagnostics,
    files: result.decls.map(({ lua, ...rest }) => rest),
    world,
  };
  writeFileSync(join(outDir, "index.json"), `${JSON.stringify(index, null, 2)}\n`);
}

export function summarise(world, result) {
  return {
    decls: result.decls.length,
    failures:
      result.decls.filter((d) => !d.luaOk).length +
      result.diagnostics.filter((d) => d.severity === "error").length,
    luaLines: result.decls.reduce((sum, d) => sum + d.luaLines, 0),
    world,
  };
}

export function worldDirs(root = SCRIPTS_56578) {
  return readdirSync(root)
    .filter((name) => statSync(join(root, name)).isDirectory())
    .sort();
}

function parseArgs(argv) {
  const opts = { all: false, keepGoing: false, natives: false, out: undefined, world: undefined };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--all") opts.all = true;
    else if (a === "--keep-going") opts.keepGoing = true;
    else if (a === "--natives") opts.natives = true;
    else if (a === "--out") opts.out = argv[++i];
    else if (!a.startsWith("--") && !opts.world) opts.world = a;
    else throw new Error(`unknown argument ${a}`);
  }
  if (!opts.out || (!opts.all && !opts.world)) {
    throw new Error("usage: bs-to-lua.mjs <world dir> | --all  --out <dir> [--keep-going] [--natives]");
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const bs = await loadBullshcript();
  const worlds = opts.all
    ? worldDirs().map((name) => join(SCRIPTS_56578, name))
    : [resolve(opts.world)];
  const rows = [];
  const natives = new Map();
  const nativeTypes = new Map();
  let failed = false;
  for (const dir of worlds) {
    const world = basename(dir);
    const result = bsToLua(bs, ScriptSet.fromDir(bs.api, dir));
    const outDir = opts.all ? join(resolve(opts.out), world) : resolve(opts.out);
    writeWorld(result, outDir, world);
    const row = summarise(world, result);
    rows.push(row);
    for (const d of result.diagnostics) console.error(d.text);
    for (const d of result.decls.filter((x) => !x.luaOk)) {
      console.error(`${d.source}: compileLua ${d.decl}: ${d.luaError}`);
    }
    for (const d of result.decls) {
      for (const g of d.globals) natives.set(g, (natives.get(g) ?? 0) + 1);
      for (const m of d.lua.matchAll(/"(native\.[\w.]+)"/g)) nativeTypes.set(m[1], (nativeTypes.get(m[1]) ?? 0) + 1);
    }
    if (row.failures > 0) {
      failed = true;
      if (!opts.keepGoing) break;
    }
  }
  console.log("world\tdecls\tlua_lines\tfailures");
  for (const r of rows) console.log(`${r.world}\t${r.decls}\t${r.luaLines}\t${r.failures}`);
  if (opts.natives) {
    console.log("\nglobals read (files reading it):");
    for (const [g, n] of [...natives].sort()) console.log(`${g}\t${n}`);
    console.log("\nnative classes and enums fetched (files fetching it):");
    for (const [g, n] of [...nativeTypes].sort()) console.log(`${g}\t${n}`);
  }
  if (failed && !opts.keepGoing) process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(2);
  });
}
