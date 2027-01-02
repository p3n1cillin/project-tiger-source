// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// The later versions of two strikes, offline, do what their earlier versions do: in The Shadow Thief (strike_oyster as strike_vampire) a
// party aboard the ketch is not held by the fights on the ground, and in Sepiks Perfected (strike_starfish) the door to the ship stands
// shut and opens, as in The Devils' Lair.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const noBuild = findBullshcript() ? false : "no built BullShcript checkout";

const open = async (world, phase, bundle) => {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world, process.env));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const session = await ActivitySession.create({ activity: world, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: phase, scripts });
  const rows = bundles.bundles.flatMap((b) => b.rows.map((r) => ({ ...r, bundle: b.bundle >>> 0 })));
  const bodies = new Map();
  const made = new Set();
  const door = [];
  const phases = [];
  const take = (out) => {
    for (const m of out) {
      if (m.type === "phase") phases.push(m.index);
      for (const c of m.type === "rows" ? m.changes : []) {
        const any = rows.find((r) => r.bundle === c.item.bundle >>> 0 && r.typeIndex === c.item.typeIndex && r.typeId === c.item.typeId);
        if (any?.typeId === 4) { made.add(any.name); if (any.name.endsWith("o_cosmo_strike01_door01")) door.push(c.state); }
        const row = c.kind === "squad" && c.item.bundle >>> 0 === bundle && rows.find((r) => r.bundle === bundle && r.typeIndex === c.item.typeIndex);
        if (row) bodies.set(row.name, c.state.bodies ?? 0);
      }
    }
  };
  const tell = (type, name, more) => {
    const r = rows.find((x) => x.name === name && x.bundle === bundle) ?? rows.find((x) => x.name.endsWith(name));
    take(session.handle({ type, bundle: r.bundle, type_index: r.typeIndex, ...more }));
  };
  const wait = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) take(session.handle({ now: session.ticks + 1, type: "tick" })); };
  const stand = (n) => tell("squad_alive", n, { count: bodies.get(n) });
  const kill = (n) => {
    stand(n);
    wait(2);
    tell("squad_tally", n, { tally: [bodies.get(n)] });
    tell("squad_alive", n, { count: 0 });
    bodies.set(n, 0);
    wait(6);
  };
  const here = () => [...bodies].filter(([, n]) => n > 0).map(([name]) => name);
  const fall = (member, squad) => { // a named member falls: his squad reported, then his death edge
    kill(squad);
    const o = session.runtime.objects.find((x) => x.path?.endsWith(member));
    take(session.handle({ bundle: o.row.bundle, flag7: true, flag8: false, type: "actor_bound", type_index: o.row.typeIndex }));
    wait(8);
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  wait(20);
  return { door, fall, here, kill, made, phases, stand, tell, wait };
};

const skip = (world) => noBuild || (bundlesPathFor(world, process.env) ? false : "no content export (set D1_BUNDLES_DIR)");

describe("The Shadow Thief, later version: the way up to the ketch", { skip: skip("strike_oyster") }, () => {
  const cavern = async () => {
    const s = await open("strike_oyster", 1, 0xcc212d95);
    s.tell("trigger", "pt_to_moonthrone");
    s.tell("trigger", "pt_start");
    s.wait(5);
    return s;
  };

  it("the teleporter stands while the first squads do", async () => {
    const s = await cavern();
    assert.ok(s.here().includes("sq_captain"));
    for (const n of ["destination", "destination_1", "destination_2", "gravlift", "phantom", "illum"]) assert.ok(s.made.has(`o_teleporter_${n}`), n);
  });

  it("a party aboard goes on with the ground fight standing, and Taniks does not come behind it", async () => {
    const s = await cavern();
    for (const n of s.here()) s.stand(n);
    s.tell("trigger", "pt_ketch");
    s.wait(10);
    assert.ok(s.phases.includes(2), `the eye's phase starts: ${s.phases}`);
    assert.ok(!s.here().includes("sq_boss"));
  });

  it("the ground fight still holds a party that has not gone up", async () => {
    const s = await cavern();
    for (const n of s.here()) s.stand(n);
    s.wait(60);
    assert.ok(!s.phases.includes(2));
  });
});

describe("The Shadow Thief: Taniks in his first room", { skip: skip("strike_vampire") }, () => {
  it("he comes out once the cavern is quiet, without a trip to the ketch and back", async () => {
    const s = await open("strike_vampire", 1, 0xb4046ff3);
    s.tell("trigger", "pt_to_moonthrone");
    s.tell("trigger", "pt_start");
    s.wait(5);
    for (const n of s.here()) s.kill(n);
    s.tell("trigger", "pt_player_advanced");
    s.wait(5);
    for (const n of s.here()) s.kill(n);
    s.wait(5);
    assert.ok(s.here().includes("sq_boss"), "Taniks at the teleporter's foot");
  });
});

describe("Sepiks Perfected: the door from the blast furnace to the ship", { skip: skip("strike_starfish") }, () => {
  it("is shut while the Fallen stand, then opens, and is not taken away", async () => {
    const s = await open("strike_starfish", 4, 0xe7a4c0c5);
    const at = () => s.door.at(-1);
    assert.equal(at().device?.position, 0, "shut");
    assert.ok(s.here().includes("sq_tank") && s.here().includes("sq_fallen_left01"), "the walker is out with the first Fallen");
    s.stand("sq_tank");
    const others = () => s.here().filter((x) => x !== "sq_tank");
    for (let i = 0; i < 6 && others().length; i++) for (const n of others()) s.kill(n);
    assert.equal(at().device.position, 0, "still shut");
    s.kill("sq_tank");
    s.wait(10);
    assert.equal(at().device.position, 1, "open");
    assert.ok(s.door.every((d) => d.present), "never taken away");
  });
});
