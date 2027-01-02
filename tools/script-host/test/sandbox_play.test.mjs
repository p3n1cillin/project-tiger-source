// SPDX-FileCopyrightText: Copyright 2027 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// "Play in the game": the draft as the mod This PC plays, the launcher's start, and the running game's commands.

import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { findBullshcript } from "../src/bullshcript.mjs";
import { addItem, setBlock } from "../sandbox/draft_ops.js";
import { readWorld, saveDraft, takeApart } from "../src/sandbox_mission.mjs";
import { played } from "../src/sandbox_play.mjs";
import { modScripts } from "../src/scripts.mjs";
import { SCRIPTS } from "../tools/sandbox-cli.mjs";
import { activitiesOf, createSandboxServer } from "../tools/sandbox.mjs";

const WORLD = "strike_pandora";
const wait = async (until) => {
  for (let i = 0; i < 60; i++) {
    if (until()) return;
    await new Promise((done) => setTimeout(done, 100));
  }
  assert.fail(String(until));
};

test("a draft is started in the game, goes to its step, and each change follows", { skip: findBullshcript() ? false : "no built BullShcript checkout" }, async () => {
  const data = mkdtempSync(join(tmpdir(), "d1-play-"));
  const state = join(data, "state");
  const control = join(data, "ah-control.txt");
  mkdirSync(state);
  const server = createSandboxServer({ maps: join(data, "none"), data, state, control, setup: { status: () => ({ state: "ready" }), log: () => {} } });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const post = async (path, body) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { status: res.status, ...(await res.json()) };
  };
  const commands = () => (existsSync(control) ? readFileSync(control, "utf8") : "");
  let at; // the running game's step; its state file is touched as the real one's is
  const write = (index) => writeFileSync(join(state, "w.json"), JSON.stringify({ v: 1, t: Date.now(), world: WORLD, phase: { index, name: phases[index] }, waits: [], squads: [], objects: [], triggers: [], monitors: [], objectives: [], players: [] }));
  const info = readWorld(join(SCRIPTS, WORLD), WORLD);
  const beat = setInterval(() => at !== undefined && write(at), 200);
  const game = (index) => write(at = index);
  const draft = takeApart(info, "mine");
  const phases = draft.phases.map((p) => p.phase);
  try {
    saveDraft(data, draft);
    const first = await post("/api/play", { draft: "mine", phase: phases[2] });
    assert.deepEqual([first.status, first.running, first.started], [200, false, true]);
    assert.equal(readFileSync(join(data, "start-mission"), "utf8"), `${activitiesOf(WORLD).start}\n`);
    assert.equal(played(data), "mine");
    for (const name of activitiesOf(WORLD).names) assert.equal(modScripts(name, { D1_SCRIPTS_MOD: join(data, "play") }).name, "mine");
    assert.equal(modScripts("strike_vampire", { D1_SCRIPTS_MOD: join(data, "play") }), undefined);

    assert.equal(JSON.parse(readFileSync(join(data, "play", "mod.json"), "utf8")).phase, 2, "where the start begins");
    game(2);
    const changed = addItem(draft, draft.phases[2].steps[0].id, { wait: { mode: "all", conds: [{ type: "seconds", seconds: 3 }] } });
    const saved = await post("/api/draft", { draft: changed });
    assert.match(saved.game, /takes it over/);
    await wait(() => commands() === "sandbox reload 2\n");

    const [unit, { blocks }] = [...info.units].find(([, u]) => u.blocks.size > 0);
    const broken = setBlock(changed, unit, [...blocks.keys()][0], ["    ((("]);
    assert.match((await post("/api/draft", { draft: broken })).game, /goes on with the draft as it was/);
    const refused = await post("/api/play", { draft: "mine" });
    assert.equal(refused.status, 400);
    assert.match(refused.error, /not played: .*\.es:\d+/);
    assert.equal((await post("/api/unplay", { world: WORLD })).status, 200);
    assert.equal(commands(), "sandbox reload 2\nsandbox reload 2\n");
    assert.equal(played(data), undefined);
    assert.equal(modScripts(WORLD, { D1_SCRIPTS_MOD: join(data, "play") }), undefined);
  } finally {
    clearInterval(beat);
    server.close();
    rmSync(data, { recursive: true, force: true });
  }
});
