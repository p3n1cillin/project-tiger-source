// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Every row a recording of the original orders to a position other than 0 is ordered by the script of the same world, unless
// recorded_data.mjs says why not. The first half reads the scripts (no content export needed). The second replays each world
// recorded.mjs writes into and sees the order come out, which a row the script cannot bind would not; it needs the private
// content export (D1_BUNDLES_DIR) and a BullShcript checkout and skips without them. Offline: nothing here is seen in game.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { LEFT_OUT, RECORDED, SITES } from "../tools/strike-gen/recorded_data.mjs";
import { fnv1 } from "../tools/strike-gen/h.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const VERB = /([A-Za-z_][\w.]*(?:\[\w+\])?)\.(?:set_device_position|snap_device_position|set_position|open|scan)\s*\(\s*([^)]*)\)/g;
const bare = (name) => name.split(".").at(-1).replace(/\[\w+\]$/, "");

const filesOf = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  (e.isDirectory() ? filesOf(join(dir, e.name)) : [join(dir, e.name)]));

// the names a world's scripts order, each with the bundle of the file that does (undefined: a class or a mission file) and,
// for a phase's mission file, the phase it is
function ordered(world) {
  const out = [];
  const phaseOf = new Map(filesOf(join(SCRIPTS, world, "es")).filter((f) => f.endsWith(".es"))
    .flatMap((f) => [...readFileSync(f, "utf8").matchAll(/^(\w+_mission\d+) (\w+)\r?$/gm)].map((m) => [`${m[1]}.esp`, m[2]])));
  for (const file of filesOf(join(SCRIPTS, world, "es"))) {
    const code = readFileSync(file, "utf8").replace(/\r/g, "").split("\n").map((l) => l.split("#")[0]).join("\n");
    const declared = /^@activity_bundle\(\s*(0x[0-9a-fA-F]+|"[^"]+")/m.exec(code)?.[1];
    const bundle = declared === undefined ? undefined : declared.startsWith("0x") ? Number(declared) >>> 0 : fnv1(declared.slice(1, -1));
    const names = new Set();
    const full = new Set();
    for (const [, ref, arg] of code.matchAll(VERB)) if (!/^0(\.0)?$/.test(arg.trim())) { names.add(bare(ref)); full.add(ref); }
    // `for door in d_door:` / `for x in [a, b]:` over an ordered variable orders what is listed
    for (const [, each, list] of code.matchAll(/\bfor\s+(\w+)\s+in\s+(\[[^\]]*\]|\w+)\s*:/g)) {
      if (names.has(each)) for (const n of list.match(/[A-Za-z_]\w*/g) ?? []) names.add(n);
    }
    // a helper given several rows at once: open_gate(a, b) or open_doors([a, b])
    if (names.size) {
      for (const [, list] of code.matchAll(/(?:\[|\()([^()[\]\n]*,[^()[\]\n]*)(?:\]|\))/g)) for (const n of list.match(/[A-Za-z_]\w*/g) ?? []) names.add(n);
    }
    const phase = phaseOf.get(basename(file));
    for (const n of names) out.push([bundle, n, phase, [...full].filter((r) => bare(r) === n)]);
  }
  return { have: out, phases: new Set(phaseOf.values()) };
}

const reason = (world, name) =>
  LEFT_OUT.worlds[world] ??
  Object.entries(LEFT_OUT.rows).find(([, list]) => list.split(" ").includes(`${world}:${name}`))?.[0] ??
  LEFT_OUT.names.find(([re]) => re.test(name))?.[1];

describe("recorded opening orders", () => {
  for (const [world, bundles] of Object.entries(RECORDED)) {
    it(`${world} orders them, or says why not`, () => {
      assert.ok(existsSync(join(SCRIPTS, world, "es")), `${world} has no scripts`);
      const { have, phases } = ordered(world);
      const missing = [];
      for (const [hex, names] of Object.entries(bundles)) {
        for (const name of names.split(" ")) {
          if (reason(world, name)) continue;
          // `phase.row` of a phase of the world is ordered by that phase's file, or by its full name: two phases' o_door are two rows
          const [prefix] = name.split(".");
          const own = name.includes(".") && phases.has(prefix);
          if (!have.some(([b, n, phase, refs]) => n === bare(name) && (b === undefined || b === Number(hex))
            && (!own || phase === prefix || refs.some((r) => r.startsWith(`${prefix}.`))))) missing.push(`${hex} ${name}`);
        }
      }
      assert.deepEqual(missing, []);
    });
  }

  it("writes only recorded rows it has no reason to leave out", () => {
    for (const [world, , bundle, names] of SITES) {
      const recorded = RECORDED[world]?.[`0x${bundle.toString(16).padStart(8, "0")}`]?.split(" ") ?? [];
      for (const name of names.split(" ")) {
        assert.ok(recorded.includes(name), `${world}: ${name} is not a recorded row`);
        assert.equal(reason(world, name), undefined, `${world}: ${name}`);
      }
    }
  });
});

// the rows (bundle:name) a replay orders to position 1, lab assist releasing the player-only waits, and its script errors
async function replayed(world) {
  process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1";
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world, process.env));
  const names = new Map(bundles.bundles.flatMap((b) => b.rows.map((r) => [`${b.bundle >>> 0}:${r.typeId}:${r.typeIndex}`, r.name])));
  const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const session = await ActivitySession.create({
    activity: world,
    assist: { kinds: new Set(["squad", "trigger", "interactable", "cinematic", "ready"]), seconds: 20 },
    bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts: synth.scripts,
  });
  const opened = new Set(), seen = new Set(), errors = new Set();
  let ended = false;
  const take = (list) => {
    for (const m of list) {
      ended ||= m.type === "ended";
      if (m.type === "log") {
        // an object row (type 4) has no device change: its order shows in the log
        const logged = /(\S+) t\d+#(\d+) device position (?!0 )[\d.]+ /.exec(m.text);
        if (logged) { opened.add(logged[1]); seen.add(`${logged[1]}#${logged[2]}`); }
        if (/thread \S+ failed|is not a row/.test(m.text)) errors.add(m.text);
      }
      if (m.type !== "rows") continue;
      for (const c of m.changes.filter((x) => x.kind === "device" && x.state.position > 0)) {
        opened.add(names.get(`${c.item.bundle >>> 0}:${c.item.typeId}:${c.item.typeIndex}`));
      }
    }
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  // a patrol never ends; its orders are given as it starts
  const seconds = world.startsWith("ambient_") ? 60 : 7200;
  for (let tick = 1; tick <= seconds * session.tickHz && !ended; tick++) take(session.handle({ now: tick, type: "tick" }));
  return { opened, seen: [...seen], errors: [...errors] };
}

describe("recorded opening orders, replayed", () => {
  for (const world of new Set(SITES.map(([w]) => w))) {
    const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor(world, process.env) ? "no content export (set D1_BUNDLES_DIR)" : false;
    if (skip) console.log(`# recorded_orders ${world} replay skipped: ${skip}`);
    it(`${world} sends them`, { skip }, async () => {
      const { opened, seen, errors } = await replayed(world);
      const asked = SITES.filter(([w]) => w === world).flatMap(([, , , names]) => names.split(" "));
      // a row is named in the log as the script knows it: by its full name or by its member name
      assert.deepEqual(asked.filter((n) => !opened.has(n) && !opened.has(n.split(".").at(-1))), []);
      // two rows of one member name (the two ketch o_door) are two orders, told apart in the log by their row index
      const members = asked.map((n) => n.split(".").at(-1));
      for (const m of new Set(members.filter((n, i) => members.indexOf(n) !== i))) {
        const logged = seen.filter((s) => s.startsWith(`${m}#`)).length;
        if (logged) assert.ok(logged >= members.filter((n) => n === m).length, `${world}: one ${m} of several was sent`);
      }
      assert.deepEqual(errors, []);
    });
  }
});
