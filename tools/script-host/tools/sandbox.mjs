#!/usr/bin/env node
// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The mission sandbox (README.md, "Mission sandbox"): a world's mission scripts against a simulated client, on a
// page served to this computer only, or headless. Offline, synthetic: not in-game.
//
//   node tools/script-host/tools/sandbox.mjs [--world W] [--port N] [--maps DIR]
//   node tools/script-host/tools/sandbox.mjs --world W --auto --json [--from N] [--limit SECONDS]
//
// D1_BUNDLES_DIR: the private content export (without it, stand-in rows). D1_SANDBOX_MAPS or --maps: the folder of
// <world>.map.json files (default <home>/.d1-sandbox/maps).

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { listRows, SimClient } from "../src/sandbox_client.mjs";
import { Sidecar } from "../src/sidecar.mjs";
import { bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "../../..");
const SCRIPTS = join(REPO, "ps4/scripts/56578");
const FIXTURES = join(REPO, "ps4/fixtures/56578");
const PAGE = { "/": ["index.html", "text/html"], "/page.js": ["page.js", "text/javascript"], "/page.css": ["page.css", "text/css"] };
const MAX_BODY = 4096;
const MAX_ADVANCE = 600;
// The host empties these outside D1_AH_SCRIPTS_ROWS_ACTIVITIES (full-game.env says so).
const ROWS_ONLY = ["SQUAD_GENERATION", "HOP_ONS", "OBJECT_STATES", "ABILITIES", "CARRIERS"].map((k) => `D1_AH_SCRIPTS_${k}`);

const table = (path) => (existsSync(path) ? readFileSync(path, "utf8") : "").split(/\r?\n/).filter((l) => l && !l.startsWith("#"));

// The script options our servers give the sidecar: full-game.env's [sidecar] and the D1_AH_SCRIPTS_* of [server].
export function serverOptions(text = readFileSync(join(REPO, "ps4/profiles/full-game.env"), "utf8")) {
  const out = {};
  let section = "";
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("[")) section = line.trim();
    const at = /^(D1_(?:AH_)?SCRIPTS_[A-Z0-9_]+)=(.*)$/.exec(line);
    if (!at || (section !== "[server]" && section !== "[sidecar]")) continue;
    if (at[2].includes("${") || /_DIR(_FOR)?$/.test(at[1])) continue;
    out[at[1]] = at[2];
  }
  return out;
}

// [{ index, world, name, activity, map }] of the worlds that have scripts.
export function listWorlds(maps) {
  const names = new Map();
  for (const line of table(join(FIXTURES, "worlds/activities.tsv"))) {
    const [index, , name, , world] = line.split("\t");
    if (!names.has(index)) names.set(index, name);
    if (!names.has(`w ${world}`)) names.set(`w ${world}`, { index: Number(index), name });
  }
  const bound = table(join(FIXTURES, "scripts/activities.txt")).map((line) => {
    const [index, activity, ...rest] = line.split(/\s+/);
    return { index: Number(index), activity, world: rest.find((c) => c.startsWith("world="))?.slice(6) ?? activity };
  });
  return readdirSync(SCRIPTS, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(SCRIPTS, e.name, "es")))
    .map((e) => e.name)
    .sort()
    .map((world) => {
      const first = bound.find((b) => b.world === world);
      const named = names.get(`w ${world}`);
      const index = first?.index ?? named?.index ?? null;
      return {
        index,
        world,
        name: names.get(String(index)) ?? named?.name ?? world,
        activity: first?.activity ?? world,
        map: existsSync(join(maps, `${world}.map.json`)),
      };
    });
}

export const mapsDir = (flag, env = process.env) => resolve(flag ?? env.D1_SANDBOX_MAPS ?? join(homedir(), ".d1-sandbox/maps"));

// A started SimClient of one world, set up as the sidecar sets up a live one.
export async function openWorld({ world, index, phase, maps, seed = 1, ...options }) {
  const entry = listWorlds(maps).find((w) => w.world === world);
  if (!entry) throw new Error(`no scripts for world ${world}`);
  const activityIndex = index ?? entry.index;
  const line = table(join(FIXTURES, "scripts/activities.txt")).map((l) => l.split(/\s+/)).find((l) => Number(l[0]) === activityIndex);
  const activity = line && (line.find((c) => c.startsWith("world="))?.slice(6) ?? line[1]) === world ? line[1] : entry.activity;

  const knobs = serverOptions();
  const rows = (knobs.D1_AH_SCRIPTS_ROWS_ACTIVITIES ?? "").split(",");
  if (knobs.D1_AH_SCRIPTS_ROWS_ACTIVITIES && !rows.includes(String(activityIndex))) for (const k of ROWS_ONLY) knobs[k] = "";
  // The session's modules read these from the environment itself.
  Object.assign(process.env, knobs);

  const out = [];
  const env = { ...process.env, D1_SCRIPTS_DIR: join(SCRIPTS, world), D1_SCRIPTS_DIR_FOR: "" };
  const sidecar = new Sidecar({ write: (m) => out.push(m), env, logLua: false });
  await sidecar.line(JSON.stringify({ type: "hello", activity, seed }));
  const session = sidecar.session;
  if (!session) throw new Error(out.find((m) => m.type === "error")?.text ?? "the session did not start");

  const mapPath = join(maps, `${world}.map.json`);
  const map = existsSync(mapPath) ? JSON.parse(readFileSync(mapPath, "utf8")) : undefined;
  const bundlesPath = bundlesPathFor(activity, env);
  const slices = bundlesPath ? readBundlesFile(bundlesPath).slices : undefined;
  const client = new SimClient(session, { ...options, map, slices });
  client.world = world;
  client.standIn = session.standIn;
  client.compileErrors = session.loaded().compile_errors;
  client.start(phase);
  return client;
}

// ---- The page -------------------------------------------------------------------------------------------------

export function createSandboxServer({ maps = mapsDir(), open = openWorld, world } = {}) {
  let client;
  let opening = Promise.resolve();
  let playing = false;
  let speed = 1;
  let opened;
  const streams = new Set();
  const send = (event) => {
    const line = `data: ${JSON.stringify(event)}\n\n`;
    for (const res of streams) res.write(line);
  };
  const state = () => ({ type: "state", world: client?.world ?? null, standIn: client?.standIn ?? false, playing, speed, ...(client ? client.snapshot() : { t: 0 }) });
  const fail = (error) => {
    playing = false;
    send({ type: "log", t: client?.t ?? 0, text: `the simulation stopped: ${error.message}` });
  };
  const openNow = (request) => {
    opening = opening.catch(() => {}).then(async () => {
      playing = false;
      client?.close();
      client = undefined;
      client = await open({ ...request, maps, onEvent: (e) => e.type !== "state" && send(e) });
      opened = request;
      send(state());
    });
    return opening;
  };
  let beat = 0;
  const timer = setInterval(() => {
    if (!playing || !client) return;
    try {
      for (let i = 0; i < speed && !client.outcome; i++) client.tick();
      if (client.outcome) playing = false;
      if (++beat % 5 === 0 || !playing) send(state());
    } catch (error) {
      fail(error);
    }
  }, 100);
  timer.unref();

  async function act(command) {
    if (command.do === "restart") {
      if (!opened) throw new Error("nothing is open");
      const { auto, fight, party } = client ?? {};
      await openNow({ ...opened, auto, fight, party });
      return;
    }
    if (command.do === "play" || command.do === "pause") playing = command.do === "play";
    else if (command.do === "speed") {
      if (![1, 4, 16].includes(command.x)) throw new Error("speed wants 1, 4 or 16");
      speed = command.x;
    } else {
      if (!client) throw new Error("nothing is open");
      if (command.do === "advance") {
        const seconds = Math.min(MAX_ADVANCE, Number(command.seconds));
        if (!(seconds > 0)) throw new Error("advance wants seconds");
        for (let i = 0; i < seconds * client.hz; i++) client.tick();
      } else client.act(command);
    }
    send(state());
  }

  const server = createServer(async (req, res) => {
    const reply = (status, body, type = "application/json") => {
      res.writeHead(status, {
        "Cache-Control": "no-store",
        "Content-Security-Policy": "default-src 'self'; frame-ancestors 'none'",
        "Content-Type": `${type}; charset=utf-8`,
        "X-Content-Type-Options": "nosniff",
      });
      res.end(body);
    };
    const json = (status, value) => reply(status, JSON.stringify(value));
    // Only this computer's own page: a foreign Host is DNS rebinding, a foreign Origin another site's script.
    const port = server.address().port;
    const hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
    if (!hosts.includes(req.headers.host) || (req.headers.origin !== undefined && !hosts.some((h) => req.headers.origin === `http://${h}`))) {
      return json(403, { error: "refused" });
    }
    try {
      const { pathname } = new URL(req.url, "http://127.0.0.1");
      if (req.method === "GET") {
        if (Object.hasOwn(PAGE, pathname)) return reply(200, readFileSync(join(HERE, "../sandbox", PAGE[pathname][0])), PAGE[pathname][1]);
        if (pathname === "/favicon.ico") return reply(204, "");
        if (pathname === "/api/worlds") return json(200, listWorlds(maps).map(({ index, world: w, name, map }) => ({ index, world: w, name, map })));
        if (pathname === "/api/map") {
          const path = client && join(maps, `${client.world}.map.json`);
          return path && existsSync(path) ? reply(200, readFileSync(path)) : reply(204, "");
        }
        if (pathname === "/api/rows") {
          return json(200, client ? listRows(client.session).map(({ row, bundle, ...entry }) => entry) : []);
        }
        if (pathname === "/api/events") {
          res.writeHead(200, { "Cache-Control": "no-store", "Content-Type": "text/event-stream" });
          streams.add(res);
          req.on("close", () => streams.delete(res));
          res.write(`data: ${JSON.stringify(state())}\n\n`);
          return undefined;
        }
      } else if (req.method === "POST" && (pathname === "/api/open" || pathname === "/api/do")) {
        if (!/^application\/json\b/.test(req.headers["content-type"] ?? "")) return json(415, { error: "want application/json" });
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > MAX_BODY) {
            res.setHeader("Connection", "close");
            return json(413, { error: "too large" });
          }
          chunks.push(chunk);
        }
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (pathname === "/api/open") {
          const integer = (v) => (Number.isInteger(v) && v >= 0 ? v : undefined);
          await openNow({ world: String(body.world), index: integer(body.index), phase: integer(body.phase) });
        } else await act(body);
        return json(200, { ok: true });
      }
      return json(404, { error: "not found" });
    } catch (error) {
      return json(400, { error: error.message });
    }
  });
  server.on("close", () => {
    clearInterval(timer);
    client?.close();
    for (const res of streams) res.end();
  });
  server.ready = world ? openNow({ world }) : Promise.resolve();
  return server;
}

// ---- Command line ---------------------------------------------------------------------------------------------

export async function headless({ world, maps, from, limit = 1800 }) {
  const client = await openWorld({ world, maps, phase: from, auto: true });
  try {
    const outcome = client.run(limit);
    const counts = {};
    for (const f of client.findings) counts[f.finding] = (counts[f.finding] ?? 0) + 1;
    return {
      findings: client.findings,
      summary: {
        summary: world, outcome, seconds: Math.round(client.t), step: `${client.phase + 1}/${client.session.activity.phases.length}`,
        findings: counts, map: Boolean(client.map), ...(client.standIn ? { content: "stand-in rows" } : {}),
        ...(client.compileErrors.length ? { compileErrors: client.compileErrors.length } : {}),
      },
    };
  } finally {
    client.close();
  }
}

async function main(argv) {
  const opt = (name) => {
    const at = argv.indexOf(name);
    return at < 0 ? undefined : argv[at + 1];
  };
  const world = opt("--world");
  const maps = mapsDir(opt("--maps"));
  if (argv.includes("--auto")) {
    if (!world) throw new Error("--auto wants --world");
    const from = opt("--from") === undefined ? undefined : Number(opt("--from"));
    const { findings, summary } = await headless({ world, maps, from, limit: Number(opt("--limit") ?? 1800) });
    if (argv.includes("--json")) {
      for (const line of [...findings, summary]) console.log(JSON.stringify(line));
    } else {
      console.log(`${world}: ${summary.outcome} after ${summary.seconds} s of simulation, step ${summary.step}`);
      for (const f of findings) console.log(`  [${f.t} s] ${f.finding}: ${f.text}`);
    }
    return;
  }
  const server = createSandboxServer({ maps, world });
  server.listen(Number(opt("--port") ?? 8791), "127.0.0.1", () => console.log(`mission sandbox: http://127.0.0.1:${server.address().port}/`));
  await server.ready;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main(process.argv.slice(2));
}
