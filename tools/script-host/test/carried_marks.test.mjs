// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Every world, played by the offline synthetic client (tools/mission-player.mjs). Whatever a carrier or a squad's members drop goes out
// with the carried mark (3, or 2 once let go) on its first bodies, also where an order to the squad went out ahead of them; and what
// nothing drops has the mark it would have without that case. Needs BullShcript and the private content export (D1_BUNDLES_DIR) and
// skips without them (the made-up mission needs BullShcript only). The client is not the game and does not reach every drop
// (NOT_REACHED). Nothing here says a mission works in game.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { Carriers } from "../src/carriers.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { drive } from "../tools/mission-player.mjs";
import { worldsIn } from "../tools/replay-generated.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
// The synthetic client gets to no drop in these: their waits want more of a game than it is.
const NOT_REACHED = ["act_moon_m1_launchtubes", "raid_epiphany"];
const drops = (world) => readdirSync(join(SCRIPTS, world), { recursive: true })
  .some((f) => /\.es[a-z]?$/.test(f) && readFileSync(join(SCRIPTS, world, f), "utf8").includes(".drop_squad("));
const KNOBS = ["CARRIERS", "SQUAD_GENERATION", "NAMED_SQUADS", "SQUAD_LEAVES", "MEMBER_STATES", "ABILITIES", "HOP_ONS", "OBJECT_STATES"].map((k) => `D1_AH_SCRIPTS_${k}`);
const skipFor = (world) => !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)"
  : !existsSync(bundlesPathFor(world, process.env) ?? "") ? `D1_BUNDLES_DIR is not set to the content export folder holding ${world}.json` : false;

// One replay. `bare`: dropped squads whose first bodies came unmarked. `others`: the marks of every squad and member nothing dropped.
// `early`: whether an order ever went out ahead of a carrier's bodies.
async function replay(bs, world, bundles, scripts, profile, off) {
  const unfilled = Carriers.prototype.unfilled;
  let early = false;
  Carriers.prototype.unfilled = function (held, state) {
    const is = !off && unfilled.call(this, held, state);
    early ||= is;
    return is;
  };
  try {
    const session = await ActivitySession.create({ activity: world, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts });
    const names = new Map(bundles.bundles.flatMap((b) => b.rows.filter((r) => r.typeId === 1).map((r) => [`${b.bundle >>> 0}:${r.typeIndex}`, r.name])));
    const key = (item) => `${item.bundle >>> 0}:${item.typeIndex}`;
    const asked = new Set();
    const dropped = new Set();
    const waiting = new Set();
    const bare = new Set();
    const marks = [];
    let came = 0;
    const handle = session.handle.bind(session);
    session.handle = (msg) => {
      const out = handle(msg);
      for (const { changes } of out.filter((m) => m.type === "rows")) {
        // (a carrier's drop is on its row, a squad's members' on the squad's)
        for (const { item, kind, state } of changes) {
          if (!state.drop) continue;
          const drop = `${kind}/${key(item)}/${state.incarnation ?? 1}/${state.drop.id}`;
          if (asked.has(drop)) continue;
          asked.add(drop);
          for (const squad of state.drop.squads) {
            waiting.add(key(squad));
            dropped.add(key(squad));
          }
        }
        for (const { item, kind, state } of changes) {
          if (kind !== "squad" && kind !== "actor") continue;
          const squad = kind === "squad" ? key(item) : session.namedMembers.squadOf.get(key(item));
          marks.push({ squad, row: `${kind} ${key(item)} ${names.get(squad)}`, mode: state.spawnMode });
          const stands = state.bodies > 0 || state.named || state.roster?.some((n) => n > 0);
          if (kind !== "squad" || !stands || !waiting.delete(squad)) continue;
          came++;
          if (state.spawnMode === undefined) bare.add(names.get(squad));
        }
      }
      return out;
    };
    drive(session, profile, 1500, bundles);
    const others = marks.filter((m) => !dropped.has(m.squad)).map((m) => `${m.row} ${m.mode}`);
    return { bare: [...bare], came, early, others };
  } finally {
    Carriers.prototype.unfilled = unfilled;
  }
}

// A made-up mission: what is dropped and removed in one step is left without a mark for the next to place it.
const FILES = [
  { path: "bs/activities/common/story_common.bs", text: `@activity_bundle("story_common")
class c_encounter__story_common : c_encounter:
    lifetime lifetime
    timer lifetime_timer
` },
  { path: "es/testland/test_marks/test_marks.es", text: `@activity_bundle("test_marks")
@activity("test_marks")
@start_slice("test_hall", "test_phase")
@phase("test_phase", "test_hall")
test_marks_mission1 test_phase

@startup()
script ss_test_marks():
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.pregame)
` },
  { path: "es/testland/test_marks/test_marks_mission1.esp", text: `@member_counts({0x00000001: 1})
squad sq_ship
squad_member sq_ship__pilot
@member_counts({0x00000002: 3})
squad sq_crew

script init():
    pass

script complete():
    pass

script main():
    sq_ship.place()
    sleep(1)
    sq_crew.set_task("0x6F994D3E")
    sq_ship__pilot.drop_squad(sq_crew)
    sq_crew.remove()
` },
];

describe("what a carrier drops comes with its mark", () => {
  const was = KNOBS.map((k) => process.env[k]);
  for (const k of KNOBS) process.env[k] = "1";
  after(() => KNOBS.forEach((k, i) => (was[i] === undefined ? delete process.env[k] : (process.env[k] = was[i]))));

  it("a squad removed as it is dropped keeps no mark", { skip: findBullshcript() ? false : "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" }, async () => {
    const bs = await loadBullshcript();
    const scripts = new ScriptSet(bs.api, FILES);
    const make = (bundles) => ActivitySession.create({ activity: "test_marks", bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), scripts });
    const session = await make((await make()).bundles);
    assert.deepEqual([...scripts.errorsByPath], []);
    session.handle({ type: "start" });
    let dropped = false;
    for (let now = 1; now <= 3 * session.tickHz; now++) {
      dropped ||= session.handle({ now, type: "tick" }).some((m) => m.changes?.some((c) => c.state.drop));
    }
    assert.ok(dropped);
    assert.deepEqual([...session.carriers.modes], []);
  });

  // (a patrol_* world is no activity of its own: it runs beside a public area's)
  for (const world of worldsIn(SCRIPTS).filter((w) => !w.startsWith("patrol_"))) {
    it(world, { skip: skipFor(world) }, async () => {
      const bs = await loadBullshcript();
      const bundles = readBundlesFile(bundlesPathFor(world, process.env));
      const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
      // (a public area has no mission phase, so no wipe to replay)
      for (const profile of world.startsWith("ambient_") ? ["fast"] : ["fast", "wipe"]) {
        const on = await replay(bs, world, bundles, scripts, profile, false);
        assert.deepEqual(on.bare, [], profile);
        // Where no order went out ahead, a replay without the case is this one over again.
        if (on.early) assert.deepEqual(on.others, (await replay(bs, world, bundles, scripts, profile, true)).others, profile);
        if (profile === "fast" && drops(world) && !NOT_REACHED.includes(world)) assert.ok(on.came > 0, "no drop reached");
      }
    });
  }
});
