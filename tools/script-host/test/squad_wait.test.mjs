// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The shared wait on a squad (tools/strike-gen/carry.mjs): what the generated scripts' squads_dead() and fight() do with a squad the
// client reports and with one it never reports. A synthetic project (no game data) with the generator's own helper text, then the
// pinned rule's cases on it, offline: the clock here is the script host's tick, not a game's.
//
// The rule: a squad is fallen only when it was reported alive and its count has read 0 for 3 s (a count above 0 starts the 3 s again). A
// squad never reported alive (or reported only at 0) is carried on 60 s after ITS OWN placement, with one script line naming it, never
// earlier, never for a squad that is not placed, never twice; a new placement starts the 60 s again. A boss is never carried on and
// says what it waits for every 60 s. No clock completes anything but the wait on a squad.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet } from "../src/scripts.mjs";
import { ActivitySession } from "../src/session.mjs";
import { bundleKit, waitClass, waitedSquads } from "../tools/strike-gen/carry.mjs";
import { HELPERS, withKit } from "../tools/strike-gen/lib.mjs";
import { SYNTHETIC_FILES } from "./synthetic.mjs";

const skip = findBullshcript() ? false : "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)";
const WORLD = "test_world";
const phasePath = "es/testland/test_cine/test_cine_mission2.esp";
const squads = ["sq_a", "sq_b", "sq_boss", "sq_idle"];
const boss = new Set(["sq_boss"]);
const kit = bundleKit(WORLD, squads.map((ref) => ({ ref, row: { name: ref } })), (row) => boss.has(row.name));

function files(main) {
  return [
    ...SYNTHETIC_FILES.map((file) => (file.path !== phasePath ? file : {
      path: phasePath,
      text: `${kit.decls}
@member_counts({grunt: 2})
squad sq_a
@member_counts({grunt: 2})
squad sq_b
@member_counts({grunt: 1})
squad sq_boss
@member_counts({grunt: 1})
squad sq_idle

script init():
    pass

script complete():
    pass

${withKit(HELPERS, kit)}

script main():
${main.split("\n").map((l) => `    ${l}`).join("\n")}
`,
    })),
    { path: `es/utility_scripts/${WORLD}_squadwait.esu`, text: waitClass(WORLD) },
  ];
}

async function start(main) {
  const bs = await loadBullshcript();
  const scripts = new ScriptSet(bs.api, files(main));
  const s = await ActivitySession.create({ activity: "test_cine", bs, emit: () => undefined, incidents: new IncidentTable(), phaseIndex: 1, scripts });
  assert.deepEqual(s.loaded().compile_errors, []);
  const logs = [];
  const take = (out) => { for (const m of out) if (m.type === "log") logs.push({ t: s.ticks / s.tickHz, text: m.text }); };
  take(s.handle({ type: "start" }));
  take(s.handle({ key: "1", type: "player_spawned" }));
  const row = (name) => {
    const o = s.runtime.objects.find((x) => x.row?.typeId === s.types.Squad && x.path?.endsWith(name));
    assert.ok(o, `squad ${name}`);
    return o.row;
  };
  const advance = (seconds) => { for (let i = 0; i < seconds * s.tickHz; i++) take(s.handle({ now: s.ticks + 1, type: "tick" })); };
  const report = (name, count) => s.handle({ bundle: row(name).bundle, count, type: "squad_alive", type_index: row(name).typeIndex });
  const lines = (re) => logs.filter((l) => re.test(l.text));
  const now = () => s.ticks / s.tickHz;
  return { advance, lines, logs, now, report, s };
}

const carried = (name) => new RegExp(`${WORLD}: the client never reported ${name} alive within 60 s of placing it, carrying on$`);
const done = "T released";

describe("the shared wait on a squad (synthetic)", { skip }, () => {
  it("lists the squads a script waits on, an array by its elements", () => {
    const arrays = new Map([["wave", 2]]);
    assert.deepEqual(waitedSquads("sleep_until(squads_dead([sq_a], [wave]))\nfight([sq_b], [])", arrays), ["sq_a", "wave[0]", "wave[1]", "sq_b"]);
  });

  it("carries a squad the client never reported on 60 s after its own placement, never earlier, once", async () => {
    const t = await start(`sq_a.place()\ncarry_mark(sq_a)\nsleep_until(squads_dead([sq_a], []))\nprint("${done}")\nsleep(200)\nsleep_until(squads_dead([sq_a], []))`);
    t.advance(50);
    assert.equal(t.lines(carried("sq_a")).length, 0);
    assert.equal(t.lines(/T released/).length, 0, "not at 50 s");
    t.advance(15);
    assert.equal(t.lines(carried("sq_a")).length, 1);
    assert.equal(t.lines(/T released/).length, 1);
    assert.ok(t.lines(carried("sq_a"))[0].t >= 60, `${t.lines(carried("sq_a"))[0].t}`);
    t.advance(300);
    assert.equal(t.lines(carried("sq_a")).length, 1, "the line is written once");
    assert.equal(t.lines(/waiting for sq_a to be reported alive/).length, 1, "the wait logs its start once");
  });

  it("carries a squad reported only at 0 the same way", async () => {
    const t = await start(`sq_a.place()\nsleep_until(squads_dead([sq_a], []))\nprint("${done}")`);
    t.advance(5);
    t.report("sq_a", 0);
    t.advance(40);
    assert.equal(t.lines(/T released/).length, 0, "a first 0 is neither a spawn nor a kill");
    t.advance(30);
    assert.equal(t.lines(carried("sq_a")).length, 1);
    assert.equal(t.lines(/T released/).length, 1);
  });

  it("never carries on a squad that is not placed, and no clock completes its wait", async () => {
    const t = await start(`sleep_until(squads_dead([sq_idle], []))\nprint("${done}")`);
    t.advance(400);
    assert.equal(t.lines(/T released/).length, 0);
    assert.equal(t.lines(/never reported sq_idle/).length, 0);
  });

  it("holds a squad reported alive for as long as it stands (no cap), then releases 3 s after its count reads 0", async () => {
    const t = await start(`sq_a.place()\ncarry_mark(sq_a)\nsleep_until(squads_dead([sq_a], []))\nprint("${done}")`);
    t.advance(3);
    t.report("sq_a", 2);
    t.advance(400);
    assert.equal(t.lines(/T released/).length, 0, "400 s of standing does not release it");
    assert.equal(t.lines(/never reported sq_a/).length, 0);
    assert.ok(t.lines(/sq_a was reported alive and has not fallen yet/).length >= 6, "a line every 60 s");
    t.report("sq_a", 0);
    t.advance(1);
    t.report("sq_a", 1); // a reading above 0 starts the hold again
    t.advance(4);
    assert.equal(t.lines(/T released/).length, 0);
    t.report("sq_a", 0);
    t.advance(2);
    assert.equal(t.lines(/T released/).length, 0, "2 s at 0 is not enough");
    t.advance(3);
    assert.equal(t.lines(/T released/).length, 1);
    assert.equal(t.lines(/sq_a fell \(reported alive, its count held at 0 for 3 s\)/).length, 1);
  });

  it("starts the 60 s again when the squad is placed again (a hard wipe and a new placement)", async () => {
    const t = await start(`sq_a.place()\ncarry_mark(sq_a)\nsleep(40)\ncarry_mark(sq_a)\nsq_a.place()\nsleep_until(squads_dead([sq_a], []))\nprint("${done}")`);
    t.advance(70);
    assert.equal(t.lines(/T released/).length, 0, "60 s after the first placement is not 60 s after the second");
    t.advance(35);
    assert.equal(t.lines(/T released/).length, 1);
    assert.ok(t.lines(carried("sq_a"))[0].t >= 100, `carried ${t.lines(carried("sq_a"))[0].t} s in, 60 s after the second placement`);
  });

  it("never carries on a boss: it says what it waits for every 60 s", async () => {
    const t = await start(`sq_boss.place()\ncarry_mark(sq_boss)\nsleep_until(squads_dead([sq_boss], []))\nprint("${done}")`);
    t.advance(400);
    assert.equal(t.lines(/T released/).length, 0);
    assert.equal(t.lines(/never reported sq_boss/).length, 0);
    assert.ok(t.lines(/sq_boss has not been reported alive yet \(a boss: no carry-on/).length >= 5);
    assert.equal(t.lines(/waiting for sq_boss.*a boss: no carry-on/).length, 1, "the start of the wait is logged");
    t.report("sq_boss", 1);
    t.advance(10);
    assert.equal(t.lines(/T released/).length, 0, "reported alive, standing");
    t.report("sq_boss", 0);
    t.advance(5);
    assert.equal(t.lines(/T released/).length, 1);
  });
});
