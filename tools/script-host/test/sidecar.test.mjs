// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The sidecar as the host runs it: a child process speaking JSON lines,
// over the synthetic scripts written to a temporary folder.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript } from "../src/bullshcript.mjs";
import { Sidecar } from "../src/sidecar.mjs";
import { writeSyntheticDir } from "./synthetic.mjs";

const skip = findBullshcript() ? false : "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)";
const SIDECAR = join(dirname(fileURLToPath(import.meta.url)), "../src/sidecar.mjs");

describe("sidecar process", { skip }, () => {
  let dir;
  before(() => {
    dir = writeSyntheticDir();
  });
  after(() => dir?.cleanup());

  const run = (lines, env = {}) => {
    const input = `${lines.map((l) => (typeof l === "string" ? l : JSON.stringify(l))).join("\n")}\n`;
    const r = spawnSync(process.execPath, [SIDECAR], {
      encoding: "utf8",
      env: { ...process.env, D1_SCRIPT_HOST_LOG: "quiet", ...env },
      input,
    });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim().split("\n").map((l) => JSON.parse(l));
  };

  it("D1_SCRIPTS_MOD runs a mod's scripts for its world, and the normal ones when it is missing or broken", () => {
    const mod = mkdtempSync(join(tmpdir(), "d1-mod-"));
    try {
      const es = join(mod, "missions", "test_cine", "es");
      mkdirSync(join(mod, "missions", "test_cine"), { recursive: true });
      cpSync(join(dir.dir, "es"), es, { recursive: true });
      const hello = (folder) =>
        run([{ activity: "test_cine", build: "56578", proto: 1, type: "hello" }, { type: "end" }], {
          D1_SCRIPTS_DIR: dir.dir, D1_SCRIPTS_DIR_FOR: "", D1_SCRIPTS_MOD: folder, D1_SCRIPT_HOST_LOG: "",
        });
      const said = (out) => {
        assert.ok(out.some((m) => m.type === "loaded"), JSON.stringify(out));
        return out.filter((m) => m.type === "log" && m.text.startsWith("D1_SCRIPTS_MOD")).map((m) => m.text).join();
      };
      writeFileSync(join(mod, "mod.json"), JSON.stringify({ missions: [{ world: "test_cine" }] }));
      assert.match(said(hello(mod)), /runs the mod's scripts/);
      assert.match(said(hello(join(mod, "nowhere"))), /not used, .*mod\.json is missing/);
      writeFileSync(join(es, "broken.es"), "class (((\n");
      assert.match(said(hello(mod)), /not used, .*broken\.es/);
      writeFileSync(join(mod, "mod.json"), JSON.stringify({ missions: [{ world: "another" }] }));
      assert.equal(said(hello(mod)), "");
      writeFileSync(join(mod, "mod.json"), JSON.stringify({ missions: [{ world: "test_cine_base", activities: ["test_cine"] }] }));
      cpSync(join(dir.dir, "es"), join(mod, "missions", "test_cine_base", "es"), { recursive: true });
      assert.match(said(hello(mod)), /test_cine runs the mod's scripts in .*test_cine_base/);
    } finally {
      rmSync(mod, { recursive: true, force: true });
    }
  });

  it("answers hello, start and ticks in order, and says bye", () => {
    const ticks = Array.from({ length: 12 }, (_, i) => ({ now: i + 1, type: "tick" }));
    const out = run([
      { activity: "test_cine", build: "56578", proto: 1, scripts_dir: dir.dir, type: "hello" },
      { type: "start" },
      { key: "1", type: "player_spawned" },
      ...ticks,
      { type: "end" },
    ]);
    const types = out.map((m) => m.type);
    assert.equal(types[0], "loaded");
    assert.equal(types[1], "ready");
    assert.equal(types.at(-1), "bye");
    assert.equal(types.filter((t) => t === "tick_done").length, 12);
    assert.ok(!types.includes("log"), "Lua notes stay off the wire unless asked");
    const rows = out.filter((m) => m.type === "rows").flatMap((m) => m.changes);
    assert.ok(rows.some((c) => c.kind === "cinematic"));
    // every rows message comes before the tick_done of its tick
    const lastRows = types.lastIndexOf("rows");
    assert.ok(types.indexOf("tick_done", lastRows) > lastRows);
  });

  it("D1_AH_SCRIPTS_ASSIST reaches the session and its lines go out without log: lua", () => {
    const ticks = Array.from({ length: 30 }, (_, i) => ({ now: i + 1, type: "tick" }));
    const lines = (env) =>
      run(
        [
          { activity: "test_cine", build: "56578", proto: 1, scripts_dir: dir.dir, type: "hello" },
          { type: "start" },
          { key: "1", type: "player_spawned" },
          ...ticks,
          { type: "end" },
        ],
        env
      ).filter((m) => m.type === "log" && /ASSIST/.test(m.text));
    const off = lines({ D1_AH_SCRIPTS_ASSIST: "" });
    assert.equal(off.length, 0);
    const on = lines({ D1_AH_SCRIPTS_ASSIST: "1" });
    assert.ok(on.length >= 1, "the cutscene wait is released");
    assert.ok(on[0].text.startsWith("⚠ ASSIST (lab, synthetic): "), on[0].text);
  });

  it("a sandbox answer goes out without log: lua", () => {
    const out = run([
      { activity: "test_cine", build: "56578", proto: 1, scripts_dir: dir.dir, type: "hello" },
      { type: "start" },
      { args: ["list"], type: "sandbox" },
      { type: "end" },
    ]);
    assert.ok(out.some((m) => m.type === "log" && m.text.startsWith("sandbox: phases")), JSON.stringify(out));
  });

  it("sends Lua notes when hello asks", () => {
    const out = run([
      { activity: "test_cine", log: "lua", scripts_dir: dir.dir, type: "hello" },
      { type: "start" },
      { type: "end" },
    ]);
    assert.ok(out.some((m) => m.type === "log"));
  });

  it("refuses a wrong build or protocol, and messages before hello", () => {
    const out = run([
      { type: "tick" },
      { activity: "test_cine", build: "41375", scripts_dir: dir.dir, type: "hello" },
      { activity: "test_cine", proto: 99, scripts_dir: dir.dir, type: "hello" },
      { activity: "nope", scripts_dir: dir.dir, type: "hello" },
      "not json",
      { type: "end" },
    ]);
    const errors = out.filter((m) => m.type === "error").map((m) => m.text);
    assert.match(errors[0], /tick before hello/);
    assert.match(errors[1], /build 41375 not supported/);
    assert.match(errors[2], /protocol 99 not supported/);
    assert.match(errors[3], /no script starts activity nope/);
    assert.match(errors[4], /not JSON/);
  });

  it("makes a hello that throws fatal, and a later failure not", async () => {
    const out = [];
    const sidecar = new Sidecar({ logLua: false, write: (m) => out.push(m) });
    await sidecar.line(
      JSON.stringify({ activity: "test_stub", bundles_path: join(dir.dir, "no-such-export.json"), scripts_dir: dir.dir, type: "hello" }),
    );
    const hello = out.find((m) => m.type === "error");
    assert.ok(hello, "the unreadable export is reported");
    assert.equal(hello.fatal, true, "a hello failure is fatal");
    assert.equal(out.some((m) => m.type === "loaded"), false);
    out.length = 0;
    await sidecar.line(JSON.stringify({ activity: "test_stub", scripts_dir: dir.dir, type: "hello" }));
    await sidecar.line(JSON.stringify({ type: "trigger", name: 12 }));
    for (const m of out.filter((x) => x.type === "error")) {
      assert.equal(m.fatal, false, "after hello, errors are not fatal");
    }
  });

  it("drives a session in-process through the same line handler", async () => {
    const out = [];
    const sidecar = new Sidecar({ logLua: false, write: (m) => out.push(m) });
    await sidecar.line(JSON.stringify({ activity: "test_stub", scripts_dir: dir.dir, type: "hello" }));
    await sidecar.line(JSON.stringify({ type: "start" }));
    assert.equal(out[0].type, "loaded");
    assert.equal(out[0].stub, true);
    assert.equal(out[0].drives_lifetime, false, "a start-only stub leaves the lifetime to the host");
    assert.equal(await sidecar.line(JSON.stringify({ type: "end" })), false);
  });

  it("`sandbox reload` goes on with the changed scripts, and with the old ones when the change is broken", async () => {
    const own = writeSyntheticDir();
    try {
      const out = [];
      const sidecar = new Sidecar({ logLua: false, write: (m) => out.push(m) });
      const line = (msg) => sidecar.line(JSON.stringify(msg));
      const squads = () => out.filter((m) => m.type === "rows").flatMap((m) => m.changes).filter((c) => c.kind === "squad");
      const said = () => out.filter((m) => m.type === "log").map((m) => m.text).join("\n");
      await line({ activity: "test_cine", scripts_dir: own.dir, type: "hello" });
      await line({ type: "start" });
      await line({ players: [{ key: "7", ready: true, team: 0 }], type: "players" });
      await line({ key: "7", type: "player_spawned" });
      await line({ args: ["phase", "1"], type: "sandbox" });
      await line({ args: ["place", "sq_guard"], type: "sandbox" });
      const before = squads().at(-1).state;
      assert.equal(before.bodies, 2);

      const script = join(own.dir, "es/testland/test_cine/test_cine_mission2.esp");
      const text = readFileSync(script, "utf8");
      writeFileSync(script, text.replace("grunt: 2", "grunt: 3").replace("    cut_b.play()\n    sleep_until(cut_b.done())\n", ""));
      out.length = 0;
      await line({ args: ["reload"], type: "sandbox" });
      for (let now = 1; now < 90; now += 1) await line({ now, type: "tick" });
      assert.deepEqual(out.filter((m) => m.type === "error"), []);
      assert.match(said(), /scripts reloaded, phase 1 \(test_phase_b\) started/);
      assert.equal(out.some((m) => ["loaded", "ready", "error"].includes(m.type)), false, "the host's run goes on");
      assert.equal(out.flatMap((m) => m.changes ?? []).some((c) => c.kind === "lifetime" && c.wire.phase === 1), false);
      assert.equal(squads()[0].state.bodies, 0, "what the old script placed goes");
      assert.equal(squads().at(-1).state.bodies, 3);
      assert.notEqual(squads().at(-1).state.wave, before.wave, "the client sees a new group");

      const running = sidecar.session;
      writeFileSync(script, "script main(:\n");
      out.length = 0;
      await line({ args: ["reload"], type: "sandbox" });
      assert.match(said(), /reload refused/);
      assert.equal(sidecar.session, running);
      assert.equal(out.some((m) => m.type === "error"), false, "nothing that stops the host");
      await line({ args: ["reload", "9"], type: "sandbox" });
      assert.equal(sidecar.session, running);
    } finally {
      own.cleanup();
    }
  });

  it("passes on what a script prints and keeps the other script notes back", () => {
    const out = [];
    const sidecar = new Sidecar({ logLua: false, write: (m) => out.push(m.text) });
    for (const text of ["lua print w: waiting for sq_a", "lua thread main start"]) sidecar.send({ text, type: "log" });
    assert.deepEqual(out, ["lua print w: waiting for sq_a"]);
  });
});
