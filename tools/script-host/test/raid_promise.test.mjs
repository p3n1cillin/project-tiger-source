// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The project's own Wrath of the Machine script (ps4/scripts/56578/raid_promise):
// it compiles on its own, its bundle and region names are the ones the content's
// hashes are the FNV-1 of, and, against the private content export, it runs
// offline from phase 0 to activity_complete through the ten phases in order with
// the lab assist releasing the player-only waits. The compile test needs only
// BullShcript; the replay skips without D1_BUNDLES_DIR (the content export),
// saying so.
//
// The world's binder (bundle "raid_common") is not in the folder: the script
// host writes it in memory from the content's rows (synthesiseLifetimeBinders).
// Offline: no emulator, no client, no player. Nothing here says the raid works
// in game.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { Sidecar } from "../src/sidecar.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { minimalKillDetails } from "../src/kills_from_alive.mjs";
import { ScriptSet, scriptsDirFromEnv, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, raidPlaces, readBundlesFile } from "../src/session.mjs";
import { lines as sequenceLines } from "../tools/strike-gen/sequences.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const FOLDER = resolve(HERE, "../../../ps4/scripts/56578/raid_promise");

// The phase rows in the order the raid plays them (the order between the four
// chains is ours: the data does not give it).
const PHASES = [
  "foundry_phase",
  "nest_phase",
  "nest_boss_phase",
  "nest_exit_phase",
  "horizon_cinematic_phase",
  "horizon_phase",
  "horizon_trench_phase",
  "guard_caves_phase",
  "guard_phase",
  "guard_boss_phase",
];

// The bundles and the group ids the content gives them (FNV-1 of the name).
const BUNDLES = {
  raid_promise: 0x2abaeb83,
  raid_promise_foundry: 0x9248431d,
  raid_promise_nest_boss: 0x9d51e118,
  raid_promise_horizon: 0x89ee93a7,
  raid_promise_guard: 0xc51f1499,
  raid_promise_guard_boss: 0x3b251237,
  raid_common: 0x24c67333,
};

// The regions the phases name and the slice sets whose region hash they are.
const REGIONS = { z_foundry: 168, z_nest: 192, z_horizon: 184, z_guard: 176 };
// A phase to the encounter bundle it runs, where it has one.
const PHASE_BUNDLE = {
  foundry_phase: "raid_promise_foundry",
  nest_boss_phase: "raid_promise_nest_boss",
  horizon_cinematic_phase: "raid_promise_horizon",
  horizon_phase: "raid_promise_horizon",
  guard_phase: "raid_promise_guard",
  guard_boss_phase: "raid_promise_guard_boss",
};

process.env.D1_AH_SCRIPTS_SQUAD_GENERATION = "1"; // the row reports a raid always runs with
const ASSIST_SECONDS = 20;
const LIMIT_SECONDS = 7200; // ours: a generous replay budget in script seconds, not a game value

const skipCompile = findBullshcript() ? false : "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)";
const bundlesFile = bundlesPathFor("raid_promise");
const skipReplay = skipCompile
  ? skipCompile
  : !bundlesFile
    ? "D1_BUNDLES_DIR is not set to the content export folder holding raid_promise.json"
    : false;
if (skipReplay) {
  console.log(`# raid_promise replay skipped: ${skipReplay}`);
}

function sourceFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(path));
    else if (/\.(es|esp|esu|bs)$/.test(entry.name)) out.push(path);
  }
  return out;
}

describe("the Wrath of the Machine script folder", () => {
  it("carries the licence header in every script", () => {
    const files = sourceFiles(FOLDER);
    assert.ok(files.length >= 25, "the folder has its scripts"); // ours: a floor just under the folder's script count
    for (const path of files) {
      const head = readFileSync(path, "utf8").split("\n", 2);
      assert.match(head[0], /^# SPDX-FileCopyrightText: /, path);
      assert.equal(head[1], "# SPDX-License-Identifier: GPL-2.0-or-later", path);
    }
  });

  it("carries no binder file: the world group is written from the rows", () => {
    assert.deepEqual(
      sourceFiles(FOLDER).filter((p) => /\.bs$/.test(p) || /raid_common/.test(p)),
      []
    );
  });

  it("is what D1_SCRIPTS_DIR_FOR=raid_promise=<folder> names", () => {
    assert.equal(scriptsDirFromEnv({ D1_SCRIPTS_DIR_FOR: `raid_promise=${FOLDER}` }, "raid_promise"), FOLDER);
    assert.ok(existsSync(join(FOLDER, "es/raid_promise/raid_promise.es")));
  });

  it("compiles with no errors and starts activity raid_promise with ten phases in order", { skip: skipCompile }, async () => {
    const bs = await loadBullshcript();
    const scripts = ScriptSet.fromDir(bs.api, FOLDER);
    const activity = scripts.activity("raid_promise");
    assert.ok(activity, "a script starts raid_promise");
    assert.deepEqual(activity.phases.map((p) => p.name), PHASES);
    assert.equal(activity.missions.length, 10);
    const errors = [...scripts.errorsByPath].flatMap(([path, list]) => list.map((e) => `${path}:${e}`));
    assert.deepEqual(errors, []);
    for (const [name, group] of Object.entries(BUNDLES)) {
      assert.equal(bs.api.fnv1(name) >>> 0, group, `${name} is fnv1 of its bundle's group id`);
    }
  });
});

describe("the Wrath of the Machine replay on the content export", { skip: skipReplay }, () => {
  it("names regions and bundles the content has", async () => {
    const bs = await loadBullshcript();
    const content = readBundlesFile(bundlesFile);
    const scripts = ScriptSet.fromDir(bs.api, FOLDER);
    const phases = scripts.activity("raid_promise").phases;
    const sliceOf = (region) => {
      const hash = typeof region === "string" && /^0x/i.test(region) ? Number(region) >>> 0 : bs.api.fnv1(region) >>> 0;
      return content.slices.find((s) => s.region_hash >>> 0 === hash);
    };
    for (const phase of phases) {
      const slice = sliceOf(phase.slice);
      assert.ok(slice, `${phase.name}: region ${phase.slice} is a slice set's region hash`);
      if (REGIONS[phase.slice] !== undefined) {
        assert.equal(slice.slice_set, REGIONS[phase.slice], `${phase.slice} is slice set ${REGIONS[phase.slice]}`);
      }
      const bundle = PHASE_BUNDLE[phase.name];
      if (bundle) {
        assert.ok(
          slice.bundles.some((b) => b >>> 0 === BUNDLES[bundle]),
          `${phase.name}: ${bundle} loads in slice set ${slice.slice_set}`
        );
      }
    }
  });

  it("runs from phase 0 to activity_complete through the ten phases in order, every assist logged", async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesFile);
    const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
    assert.deepEqual(synth.notes, ["synthesised a lifetime binder for bundle 0x24c67333"], "only the world's group needs one");
    const scripts = synth.scripts;
    const session = await ActivitySession.create({
      activity: "raid_promise",
      assist: { kinds: new Set(["squad", "trigger", "interactable", "cinematic", "ready", "destructible"]), seconds: ASSIST_SECONDS },
      bs,
      bundles,
      emit: () => undefined,
      incidents: IncidentTable.load(),
      phaseIndex: 0,
      scripts,
    });
    const loaded = session.loaded();
    assert.equal(loaded.stand_in, false, "on the content's own rows");
    assert.deepEqual(loaded.compile_errors, []);

    const messages = [];
    const take = (out) => messages.push(...out);
    take(session.handle({ type: "start" }));
    take(session.handle({ key: "0", type: "player_spawned" }));
    const ready = messages.find((m) => m.type === "ready");
    assert.deepEqual(ready.unresolved, [], "every member binds to a row of the content");

    const yard = bundles.bundles.find(b => b.bundle === BUNDLES.raid_promise_foundry);
    const vosik = yard.rows.find(r => r.name === "sq_machine__boss");
    const den = bundles.bundles.find(b => b.bundle === BUNDLES.raid_promise_nest_boss);
    const denBoss = den.rows.find(r => r.name === "sq_machine__boss");
    const denSquad = den.rows.find(r => r.name === "sq_machine");
    let denStart;
    const arena = bundles.bundles.find(b => b.bundle === BUNDLES.raid_promise_guard_boss);
    const aksis = arena.rows.find(r => r.name === "boss.sq_boss");
    let bossStart;
    const rig = bundles.bundles.find(b => b.bundle === BUNDLES.raid_promise_horizon);
    const part = rig.rows.find(r => r.name === "o_carry_object_a_hard");
    let partsUp;
    let completeAt;
    const phaseAt = [];
    let deliveries = 0;
    for (let tick = 1; tick <= LIMIT_SECONDS * session.tickHz; tick++) {
      const out = session.handle({ now: tick, type: "tick" });
      take(out);
      if (out.some(m => m.changes?.some(c => c.item.bundle === rig.bundle && c.kind === "object" &&
          c.item.typeIndex === part.typeIndex && c.state.present))) partsUp ??= tick;
      if (partsUp !== undefined && [1, 3].includes((tick - partsUp) / session.tickHz)) {
        for (const row of rig.rows.filter(r => r.name.startsWith("o_carry_object_"))) {
          take(session.handle({ type:"object_held", bundle:rig.bundle, type_index:row.typeIndex,
            held:tick - partsUp === session.tickHz, key:"0" }));
        }
      }
      if (tick - partsUp === 3 * session.tickHz) {
        for (const row of rig.rows.filter(r => r.name.startsWith("om_p2_carry_object_check_"))) {
          take(session.handle({ type: "safe_zone", bundle: rig.bundle, type_index: row.typeIndex, inside: 1 }));
        }
      }
      if (phaseAt.length <= 1 && tick % (2 * session.tickHz) === 0) {
        for (const name_hash of [0x06fbb745, 0x7f697195, 0x5a92abae]) take(session.handle({ type: "incident", name_hash }));
        if (tick >= 35 * session.tickHz) take(session.handle({
          type: "actor_health", bundle: yard.bundle, type_index: vosik.typeIndex, fraction: 0.12,
        }));
      }
      // Explicit synthetic client input for the shield gate. The generic
      // replay assistant cannot infer a thrown charge or an actor shield edge.
      if (out.some(m => m.changes?.some(c => c.kind === "squad" && c.item.bundle === den.bundle &&
          c.item.typeIndex === denSquad.typeIndex && (c.state.named || c.state.bodies > 0)))) denStart ??= tick;
      if (denStart !== undefined && phaseAt.at(-1)?.[0] === "nest_boss_phase") {
        const elapsed = tick - denStart;
        const denReport = (type, row, fields) => take(session.handle({
          type, bundle: den.bundle, type_index: row.typeIndex, ...fields
        }));
        if (elapsed === session.tickHz) {
          denReport("squad_alive", denSquad, {count:1});
          denReport("actor_shield", denBoss, {fraction:1});
          take(session.handle({type:"incident",name_hash:0x7f697195}));
        }
        if (elapsed === 2 * session.tickHz) denReport("actor_shield", denBoss, {fraction:0});
        if (elapsed === 10 * session.tickHz) {
          denReport("actor_health", denBoss, {fraction:0});
          denReport("squad_alive", denSquad, {count:0});
        }
      }
      // Supply a boss placement and kill to the assisted lifecycle test.
      // The report-only tests below exercise the shield and stun windows.
      if (out.some(m => m.changes?.some(c => c.kind === "squad" && c.item.bundle === arena.bundle &&
          c.item.typeIndex === aksis.typeIndex && (c.state.named || c.state.bodies > 0)))) bossStart ??= tick;
      const bossTime = (tick - bossStart) / session.tickHz;
      if (bossTime === 1 || bossTime === 10) {
        take(session.handle({type:"squad_alive", bundle:arena.bundle, type_index:aksis.typeIndex, count:bossTime === 1 ? 1 : 0}));
      }
      for (const m of out) if (m.type === "phase") phaseAt.push([m.name, session.runtime.now]);
      if (completeAt === undefined && out.some((m) => m.type === "activity_complete")) {
        completeAt = session.runtime.now;
      }
      if (out.some((m) => m.type === "ended")) break;
    }
    if (process.env.D1_REPLAY_TIMES) {
      console.log(`# raid_promise phases at ${JSON.stringify(phaseAt)} complete at ${completeAt}`);
      for (const m of messages.filter((x) => x.type === "log" && /ASSIST|blocked|nothing it depends/.test(x.text))) console.log(`# ${m.text}`);
    }

    assert.deepEqual(
      messages.filter((m) => m.type === "phase").map((m) => m.name),
      PHASES,
      "the ten phases, once each, in order"
    );
    assert.ok(denStart !== undefined, "Den boss appeared");
    assert.ok(completeAt !== undefined, "activity_complete");
    assert.ok(completeAt <= LIMIT_SECONDS, `activity_complete within ${LIMIT_SECONDS} script seconds (at ${completeAt})`);
    assert.ok(messages.some((m) => m.type === "ended"), "the lifetime ends the game");
    const said = messages.filter((m) => m.type === "announce").map((m) => (m.name_hash >>> 0).toString(16).toUpperCase());
    // This replay defeats Aksis before the first density warning.
    assert.deepEqual([...new Set(said)].slice(0, 7), ["62BD5A04", "51D0A849", "7D2CBE0E", "C1A7E71C", "BB5E484A", "ACEFB569", "B517178B"], "the raid's lines, in order");
    // its score (tools/strike-gen/sequences.tsv): the sections in the order of the raid, none twice
    const sections = messages.filter((m) => m.type === "rows").flatMap((m) => m.changes).filter((c) => c.kind === "music").map((c) => c.state.sections);
    const score = sequenceLines().filter((l) => l.world === "raid_promise" && l.op.startsWith("mask:")).map((l) => Number(l.op.slice(5)));
    assert.ok(sections.length > 10, `${sections.length} sections`);
    assert.deepEqual(sections, [...new Set(score)]);

    const logs = messages.filter((m) => m.type === "log").map((m) => m.text);
    assert.deepEqual(logs.filter((t) => /thread \S+ failed|is not a row/.test(t) && !/lua feed is not a row/.test(t)), [], "no script thread failed and no member but the feed, which only speaks, is an inert handle");
    const assists = session.assistList();
    assert.ok(assists.length > 0, "the lab assist released the player-only waits");
    assert.equal(
      logs.filter((t) => t.includes("ASSIST (lab, synthetic)")).length,
      assists.length,
      "every assist is logged"
    );
  });
});

describe("Perfection Complex client reports", { skip: skipReplay }, () => {
  it("counts fresh local companions only for solo Aksis interactions", async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesFile);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
    const bot = "0200000000000bcb";
    for (const localFarmTeam of [false,true]) {
      const session = await ActivitySession.create({
        activity:"raid_promise", bs, bundles, scripts, localFarmTeam,
        phaseIndex:PHASES.indexOf("guard_boss_phase"), incidents:IncidentTable.load(), emit:()=>undefined,
      });
      const send = msg => session.handle(msg);
      send({type:"start"});
      send({type:"player_spawned",key:"0"});
      send({type:"players",players:[{key:"0"}]});
      for (let now=1; now<=10; now++) send({type:"tick",now});
      const observe = (sample,keys)=>send({type:"wrath_companions",sample,keys});
      observe(1,["foreign"]);
      assert.deepEqual(session.who.interruptKeys(),["0"]);
      observe(2,[bot,bot]);
      observe(1,[]);
      assert.deepEqual(session.who.keys(),["0"]);
      assert.deepEqual(session.who.interruptKeys(),localFarmTeam?["0",bot]:["0"]);
      send({type:"players",players:[{key:"0"},{key:"1"}]});
      assert.deepEqual(session.who.interruptKeys(),["0","1"]);
      observe(3,[bot]);
      send({type:"players",players:[{key:"0"}]});
      assert.deepEqual(session.who.interruptKeys(),["0"],"mixed roster sample expired");
      observe(3,[bot]);
      assert.deepEqual(session.who.interruptKeys(),["0"],"replayed mixed sample rejected");
      observe(4,[bot]);
      assert.deepEqual(session.who.interruptKeys(),localFarmTeam?["0",bot]:["0"]);
      send({type:"players",players:[{key:"0",ready:true}]});
      assert.deepEqual(session.who.interruptKeys(),localFarmTeam?["0",bot]:["0"],"same solo player retained");
      send({type:"players",players:[{key:"1"}]});
      assert.deepEqual(session.who.interruptKeys(),["1"],"different solo player needs fresh poses");
      observe(5,[bot]);
      send({type:"player_left",key:"1"});
      assert.deepEqual(session.who.interruptKeys(),[],"departed Guardian cannot interrupt");
      observe(6,[bot]);
      send({type:"player_joined",key:"1"});
      assert.deepEqual(session.who.interruptKeys(),["1"],"rejoin cannot inherit old poses");
      observe(7,[bot]);
      send({type:"players",players:[]});
      send({type:"players",players:[{key:"0"}]});
      assert.deepEqual(session.who.interruptKeys(),["0"]);
      observe(8,[bot]);
      assert.deepEqual(session.who.interruptKeys(),localFarmTeam?["0",bot]:["0"]);
      for (let now=11;now<=10+2*session.tickHz;now++) send({type:"tick",now});
      assert.deepEqual(session.who.interruptKeys(),["0"]);
    }
  });
  for (const [activityHash, heroic] of [[undefined, false], [0x0f8af752, false], [0x52bb19d0, true],
    [0x19a3bc56, true], [0xc80c4bbf, true]])
  it(`requires fresh shields and limits density shelter for ${activityHash ?? "legacy"}`, async t => {
    for (const key of ["D1_AH_SCRIPTS_HOP_ONS", "D1_AH_SCRIPTS_OBJECT_STATES", "D1_AH_SCRIPTS_ABILITIES"]) {
      const old = process.env[key];
      t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old; });
      process.env[key] = "1";
    }
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesFile);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
    const places = raidPlaces(bundlesFile) ?? Object.fromEntries([0,1,2].map(i => [`boss.o_boost_object[${i}]`, [10*i, 20, 30]]));
    const session = await ActivitySession.create({
      interactionPlaces: places,
      activity: "raid_promise", activityHash, bs, bundles, scripts, phaseIndex: PHASES.indexOf("guard_boss_phase"),
      emit: () => undefined, incidents: IncidentTable.load(),
    });
    const bundle = bundles.bundles.find(b => b.bundle >>> 0 === BUNDLES.raid_promise_guard_boss);
    const events = [];
    const send = msg => events.push(...session.handle(msg));
    const report = (name, type, args) => {
      const row = bundle.rows.find(r => r.name === name);
      assert.ok(row, name);
      send({ bundle: bundle.bundle, type_index: row.typeIndex, type, ...args });
    };
    let tick = 0;
    function advance(seconds) {
      for (let n = 0; n < seconds * session.tickHz; n++) send({ now: ++tick, type: "tick" });
    }
    send({ type: "start" });
    send({ type: "player_spawned", key: "0" });
    send({type:"players", players:Array.from({length:6}, (_, i) => ({key:String(i)}))});
    advance(10);
    const changed = name => {
      const row = bundle.rows.find(r => r.name === name);
      return events.some(e => e.type === "rows" && e.changes.some(c =>
        (c.item.bundle >>> 0) === bundle.bundle && c.item.typeIndex === row.typeIndex && c.kind === "squad" && (c.state.bodies > 0 || c.state.named === true)));
    };
    const wave = n => changed(`promise_servitor[${n}].sq_servitor_arc`);
    const cross = n => report(`boss.safe_zone[${n}].pt_balcony`, "trigger", { key: "0" });
    const clear = n => {
      for (const count of [1, 0]) {
        for (const element of ["arc", "solar", "void"]) {
          report(`promise_servitor[${n}].sq_servitor_${element}`, "squad_alive", { count });
        }
        advance(4);
      }
    };
    assert.ok(wave(0), "first wave placed");
    assert.equal(session.hardWipeArmed,true);
    clear(0);
    if (activityHash === undefined) {
      advance(55);
      assert.equal(session.who.actorWindows.size, 0, "wait for a real shield drop first");
      for (let i = 0; i < 8 && !session.who.actorWindows.size; i++) advance(1);
      assert.ok(session.who.actorWindows.size, "missing shield report cannot strand the team");
    } else {
      for (const fraction of [1,0]) report("boss.sq_boss__boss","actor_shield",{fraction});
      advance(2);
    }
    assert.ok(session.who.actorWindows.size, "stun window before wipe");
    const current = () => [...session.who.actorWindows.values()][0];
    const roster = (...keys) => send({type:"players",players:keys.map(key=>({key}))});
    const actorHash = bundle.rows.find(r=>r.name==="boss.sq_boss__boss").nameHash;
    const attempt = key => send({type:"interaction",key,names:[actorHash]});
    assert.deepEqual([...current().allowed],["0","1","2"]);
    const plate = bundle.rows.find(r=>r.name?.startsWith("boss.o_boost_object[") &&
      bs.api.itemKey(bundle.bundle,r.typeIndex)===current().plate);
    send({type:"player_left",key:"2"});
    send({type:"interaction",key:"2",names:[plate.nameHash]});
    attempt("2");
    assert.ok(!current().plateUser && !current().user,"no late plate or stun from a departed player");
    send({type:"interaction",key:"1",names:[plate.nameHash]});
    assert.equal(current().plateUser,"1");
    send({type:"player_died",key:"0"});
    roster("0","1","3","4","5");
    advance(1);
    assert.deepEqual([...current().allowed],["1","3","4"]);
    assert.equal(current().plateUser,"1","existing plate press survives roster repair");
    send({type:"player_respawned",key:"0"});
    roster("0","1","2","3","4","5");
    advance(1);
    for (const key of ["0","2","5"]) attempt(key);
    assert.equal(current().user,"","revival and rejoin cannot steal a replacement's slot");
    attempt("4");
    assert.equal(current().user,"4","replacement can interrupt");
    events.length = 0;
    send({type:"hard_wipe"});
    send({type:"player_spawned",key:"0"});
    advance(10);
    assert.equal(session.who.actorWindows.size,0, "old stun window expired");
    assert.ok(wave(0) && !wave(1), "wipe replays first servitors");
    assert.ok(changed("boss.sq_boss"), "Aksis replaced after wipe");
    for (const count of [1,0]) report("sq_left_infantry[0]","squad_alive",{count});
    report("sq_right_infantry[0]","squad_alive",{count:1});
    for (const element of ["arc","solar","void"])
      report(`cannon_captain[0].sq_captain_${element}`,"squad_alive",{count:1});
    report("boss.sq_boss", "squad_alive", { count: 1 });
    // Temporary zeros and an early crossing cannot arm the next wave.
    for (const count of [1, 0, 1]) {
      for (const element of ["arc", "solar", "void"]) {
        report(`promise_servitor[0].sq_servitor_${element}`, "squad_alive", { count });
      }
      advance(1);
    }
    for (const element of ["arc","solar","void"])
      report(`cannon_captain[0].sq_captain_${element}`,"squad_alive",{count:0});
    cross(1);
    advance(4);
    assert.ok(!wave(1), "a short drop in visibility is not a defeat");
    clear(0);
    const states = (kind, name) => events.flatMap(e => e.changes ?? []).filter(c =>
      c.kind === kind && c.item.bundle === bundle.bundle &&
      c.item.typeIndex === bundle.rows.find(r => r.name === name).typeIndex).map(c => c.state);
    const shield = () => {
      for (const fraction of [1, 0]) report("boss.sq_boss__boss", "actor_shield", { fraction });
    };
    assert.ok(states("hopOn", heroic ? "boss.ho_boss_shield_hardmode" : "boss.ho_boss_shield").some(s => s.once));
    report("boss.sq_boss__boss", "actor_shield", { fraction: 0 });
    advance(32);
    assert.ok(!wave(1), "a zero without a previous positive shield cannot open damage");
    const users = () => states("objectFilter", "of_boost_filter").at(-1).predicates.map(p => p.item.player);
    const actor = bundle.rows.find(r => r.name === "boss.sq_boss__boss");
    const use = (key, names = [actor.nameHash]) => send({type:"interaction", key, names});
    assert.deepEqual(users(), ["0","1","2"]);
    use("0");
    shield();
    advance(2);
    const active = () => Array.from(session.who.actorWindows.values())[0]?.user;
    const jumps = () => states("actor", "boss.sq_boss__boss").flatMap(s => s.commandScript?.atoms ?? [])
      .filter(a => a.atom === "ability");
    const pointIndex = name => bundle.rows.find(r => r.name === name).typeIndex;
    const checkJump = (jump, points) => {
      assert.equal(jump.name, bs.api.fnv1("teleport") >>> 0);
      assert.equal(jump.argument, bs.api.fnv1("command_script") >>> 0);
      assert.deepEqual(jump.point, {bundle:bundle.bundle, typeId:45, typeIndex:pointIndex(points)});
    };
    assert.equal(jumps().length, 1);
    assert.equal(active(), "");
    use("5");
    use("1", [actor.importIdent]); // shared by several unrelated bosses
    use("1", []);
    assert.equal(active(), "", "unempowered and anonymous uses are ignored");
    const plates = bundle.rows.filter(r => r.name?.startsWith("boss.o_boost_object["));
    const open = () => plates.filter(r => states("object", r.name).at(-1)?.present);
    const boost = () => Array.from(session.who.actorWindows.values())[0]?.plateUser;
    for (const key of ["1","3","2"]) {
      assert.equal(open().length, 1);
      const landing = [0,2,1,2][jumps().at(-1).marker];
      assert.notEqual(open()[0].name, `boss.o_boost_object[${landing}]`, "challenge plate outside the landing lane");
      const plate = [open()[0].nameHash];
      const other = plates.find(p => p.nameHash !== plate[0]);
      const helper = users().find(k => k !== key);
      use(helper, [other.nameHash]);
      use(helper, [other.nameHash, ...plate]);
      use(users().includes("5") ? "0" : "5", plate);
      use(helper, []);
      assert.equal(boost(), "");
      const at = places[open()[0].name];
      send({type:"interaction", key:helper, names:[], at:[at[0]+2,at[1],at[2]]});
      assert.equal(boost(), "");
      if (key === "1") send({type:"interaction", key:helper, names:[], at});
      if (key === "3") use(key, plate);
      assert.equal(boost(), key === "1" ? helper : key === "3" ? key : "");
      assert.deepEqual(events.filter(e => e.type === "log" && /thread .* failed/.test(e.text)), []);
      assert.ok(users().includes(key));
      if (key === "2") {
        send({type:"active_bundles", bundles:[bundle.bundle]});
        use(key, [actor.importIdent]);
        send({type:"active_bundles", bundles:bundles.bundles.map(b => b.bundle)});
      } else use(key);
      assert.equal(active(), key);
      use(helper, plate);
      assert.equal(boost(), key === "1" ? helper : key === "3" ? key : "");
      advance(2);
      assert.equal(open().length, 0);
      if (key !== "2") {
        const next = key === "1" ? ["3","4","5"] : ["0","1","2"];
        assert.deepEqual(users(), next, "new trio can take positions before the teleport");
        use(next[0]);
        assert.ok(!active(), "preparing cannot stun the boss early");
      }
      advance(4);
    }
    advance(11);
    assert.equal(open().length, 0);
    assert.equal(events.filter(e => e.type === "log" && /paired plate and stun/.test(e.text)).length, 1);
    const lights = () => [0,1,2,3].filter(i => states("object", `boss.safe_zone[${i}].o_lights`).at(-1)?.present);
    assert.deepEqual(lights(), [0,1,2,3]);
    const sequence = jumps();
    assert.equal(sequence.length, 4, "three interrupts followed by retreat");
    for (const [i,jump] of sequence.slice(0,3).entries()) {
      checkJump(jump, "boss.ps_interrupt_points");
      assert.ok(Number.isInteger(jump.marker) && jump.marker >= 0 && jump.marker < 4);
      if (i) assert.notEqual(jump.marker, sequence[i-1].marker);
    }
    checkJump(sequence[3], "boss.ps_combat");
    assert.equal(sequence[3].marker, 1);
    cross(2);
    advance(3);
    assert.ok(!wave(1), "everyone gets the warning window");
    advance(9);
    assert.ok(wave(1));
    clear(1);
    advance(32);
    assert.ok(!wave(2), "previous break cannot open damage");
    // The original trio can disappear during the shield phase.
    const before = users();
    const reserves = ["0","1","2","3","4","5"].filter(k=>!before.includes(k));
    roster(...reserves);
    shield();
    advance(2);
    assert.deepEqual(users(),reserves,"only the remaining players receive the effect");
    assert.deepEqual([...current().allowed],reserves);
    roster(reserves[2]);
    advance(1);
    assert.deepEqual(users(),[reserves[2]],"no duplicate predicates for a solo survivor");
    assert.deepEqual([...current().allowed],[reserves[2]]);
    roster("0","1","2","3","4","5");
    advance(1);
    assert.equal(users()[0],reserves[2]);
    assert.equal(new Set(users()).size,3);
    assert.deepEqual([...current().allowed],users(),"visible filter agrees with accepted uses");
    advance(3);
    assert.equal(active(), undefined, "missed stun closes the interaction");
    assert.equal(open().length, 0, "missed stun removes the plate");
    assert.deepEqual(lights(), [0,1,3]);
    cross(2);
    cross(0);
    advance(12);
    assert.ok(wave(2));
    assert.deepEqual(lights(), []);
    const strikes = () => states("hopOn", "boss.ho_boss_wipe").filter(s => s.once);
    assert.equal(strikes().length, 2);
    const exclusions = states("objectFilter", "boss.of_boss_wipe")
      .filter(s => s.predicates.length > 1).map(s => s.predicates.at(-1))
      .filter(p => p.remove && p.inside).map(p => p.item.typeIndex);
    assert.deepEqual(exclusions, [2,0].map(i => bundle.rows.find(r =>
      r.name === `boss.safe_zone[${i}].tv_balcony`).typeIndex), "ignore early and spent pillars");
    clear(2);
    shield();
    advance(7);
    assert.deepEqual(lights(),[1,3]);
    cross(1);
    advance(12);
    assert.equal(strikes().length,3);
    for (const lane of ["left","right"]) {
      const stamps = states("squad","sq_"+lane+"_infantry[0]").map(s => s.placedAt).filter(v => v != null);
      assert.equal(stamps.at(-1) > stamps[0],lane === "left","only cleared Aksis infantry return: "+lane);
    }
    for (const prefix of ["promise_servitor[0].sq_servitor_","cannon_captain[0].sq_captain_"]) {
      for (const element of ["arc","solar","void"]) {
        const placements = states("squad",prefix+element).filter(s => s.bodies > 0 || s.named === true);
        assert.ok(placements.at(-1)?.placedAt > placements[0]?.placedAt,"fresh fourth wave "+prefix+element);
      }
    }
    shield();
    advance(7);
    assert.equal(open().length,0,"old Servitor deaths cannot open a new stun window");
    assert.deepEqual(lights(),[]);
    clear(0);
    advance(2);
    report("boss.sq_boss__boss", "actor_health", { fraction: 0.04 });
    advance(32);
    assert.equal(strikes().length, 3, "no pillar required at final stand");
    assert.equal(jumps().length, 10, "each missed or interrupted sequence returns once");
    checkJump(jumps().at(-1), "boss.ps_combat");
    assert.equal(jumps().at(-1).marker, 1);
    assert.ok(!events.some(e => e.type === "activity_complete"));
    report("boss.sq_boss", "squad_alive", { count: 0 });
    report("boss.sq_boss__boss", "actor_health", { fraction: 0 });
    advance(10);
    assert.equal(events.filter(e => e.type === "activity_complete").length, 1, "confirmed kill during final stand");
    assert.deepEqual(session.assistList(), []);
    assert.deepEqual(events.filter(e => e.type === "log" && /thread .* failed/.test(e.text)), []);
  });
});

describe("Foundry reports", { skip: skipReplay }, () => {
  for (const [activityHash,reverse] of [[0x0f8af752,false],[0x52bb19d0,true],[0x19a3bc56,false],[0xc80c4bbf,true]])
  it("preserves located Voltage in a mixed batch for "+activityHash, async t => {
    const old = process.env.D1_AH_SCRIPTS_DEVICE_ROWS;
    process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1";
    t.after(() => {
      if (old === undefined) delete process.env.D1_AH_SCRIPTS_DEVICE_ROWS;
      else process.env.D1_AH_SCRIPTS_DEVICE_ROWS = old;
    });
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesFile);
    const {scripts} = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api,FOLDER),bundles);
    const session = await ActivitySession.create({
      activity:"raid_promise",activityHash,bs,bundles,scripts,phaseIndex:0,
      emit:()=>undefined,incidents:IncidentTable.load(),
    });
    const events = [];
    const send = msg => events.push(...session.handle(msg));
    const roster = (...keys) => send({type:"players",players:keys.map(key=>({key,ready:true}))});
    const deposit = (key,source_object) => send({type:"incident",id:107,key,source_object});
    const meters = () => events.findLast(e=>e.type==="log" && e.text.includes("voltage meters"))?.text;
    let tick = 0;
    const advance = seconds => {for(let i=0;i<seconds*session.tickHz;i++) send({type:"tick",now:++tick});};
    send({type:"start"});
    roster("a","b","c","d");
    for (const key of ["a","b","c","d"]) send({type:"player_spawned",key});
    advance(5);
    for (let i=0;i<3;i++) deposit("a","station[1]");
    advance(2);
    assert.match(meters(),/voltage meters 3 0 0/);
    const batch = [["a",undefined],["d",undefined],["b","station[1]"],["c","station[1]"]];
    for (const [key,source] of reverse ? batch.reverse() : batch) deposit(key,source);
    advance(2);
    assert.match(meters(),/voltage meters 4 2 0/,"two unlocated deposits remain and excess known charge stays put");
    const group = bundles.bundles.find(b=>b.bundle>>>0===BUNDLES.raid_promise_foundry);
    const use = key => send({type:"interaction",key,names:[group.rows.find(r=>r.name==="station[1]").nameHash]});
    use("b");
    use("c");
    send({type:"player_died",key:"b"});
    send({type:"player_respawned",key:"b"});
    roster("a","b","d");
    roster("a","b","c","d");
    deposit("b","station[2]");
    deposit("c","station[2]");
    advance(2);
    assert.match(meters(),/voltage meters 4 2 2/,"previous life and previous connection cannot redirect a delivery");
    // No interaction places or import ID. A carrier may leave before the incident arrives.
    const zone = inside => send({type:"safe_zone",bundle:group.bundle,
      type_index:group.rows.find(r=>r.name==="om_station_two").typeIndex,inside});
    zone(1);
    advance(1);
    zone(0);
    advance(1);
    assert.match(meters(),/voltage meters 4 2 2/,"a crossing alone neither credits nor drains");
    deposit("a");
    advance(1);
    assert.match(meters(),/voltage meters 4 2 3/,"credit the last full-Voltage carrier zone");
    deposit("a");
    advance(1);
    assert.match(meters(),/voltage meters 4 3 3/,"consume the zone hint only once");
    zone(1);
    advance(1);
    zone(0);
    deposit("a","station[0]");
    advance(1);
    assert.match(meters(),/voltage meters 4 4 3/,"an explicit source wins over a carrier hint");
    session.runtime.reportKill(minimalKillDetails());
    advance(1);
    assert.match(meters(),/voltage meters 4 4 3/,"a kill is no delivery");
    const eater = group.rows.find(r=>r.name==="sq_shank_center").typeIndex;
    send({type:"squad_alive",bundle:group.bundle,type_index:eater,count:1});
    advance(45);
    assert.match(meters(),/voltage meters [0-3] 4 3/,"a Voltage Eater drinks from its own foundry");
    assert.deepEqual(session.assistList(),[]);
    assert.deepEqual(events.filter(e=>e.type==="log" && /thread .* failed/.test(e.text)),[]);
  });

  for (const cycles of [1, 2, 4])
  it(`retreats on damage after ${cycles} charge cycles, never on missed throws`, async t => {
    const old = process.env.D1_AH_SCRIPTS_DEVICE_ROWS;
    const objects = process.env.D1_AH_SCRIPTS_OBJECT_STATES;
    process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1";
    process.env.D1_AH_SCRIPTS_OBJECT_STATES = "1";
    t.after(() => {
      if (old === undefined) delete process.env.D1_AH_SCRIPTS_DEVICE_ROWS;
      else process.env.D1_AH_SCRIPTS_DEVICE_ROWS = old;
      if (objects === undefined) delete process.env.D1_AH_SCRIPTS_OBJECT_STATES;
      else process.env.D1_AH_SCRIPTS_OBJECT_STATES = objects;
    });
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesFile);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
    const places = raidPlaces(bundlesFile) ?? Object.fromEntries([0,1,2].map(i => [`station[${i}]`, [10*i, 20, 30]]));
    const session = await ActivitySession.create({
      activity: "raid_promise", interactionPlaces: places, bs, bundles, scripts, phaseIndex: 0,
      emit: () => undefined, incidents: IncidentTable.load(),
    });
    const group = bundles.bundles.find(b => b.bundle >>> 0 === BUNDLES.raid_promise_foundry);
    const index = name => group.rows.find(r => r.name === name).typeIndex;
    const events = [];
    const send = msg => events.push(...session.handle(msg));
    let tick = 0;
    function advance(seconds) {
      for (let n = 0; n < seconds * session.tickHz; n++) send({ now: ++tick, type: "tick" });
    }
    const opened = () => events.flatMap(e => e.changes ?? []).filter(c =>
      c.item.bundle === group.bundle && c.kind === "device" && c.state.position === 1
    ).map(c => c.item.typeIndex);
    send({ type: "start" });
    send({ type: "player_spawned", key: "0" });
    advance(5);
    const deliver = () => send({ type: "incident", name_hash: 0x06fbb745 });
    const charge = () => send({ type: "incident", name_hash: 0x7f697195 });
    const waves = () => {
      const placed = new Set(events.flatMap(e => e.changes ?? []).filter(c =>
        c.item.bundle === group.bundle && c.kind === "squad" && (c.state.bodies > 0 || c.state.named === true)
      ).map(c => c.item.typeIndex));
      return group.rows.filter(r => r.name?.startsWith("sq_grunts_") && placed.has(r.typeIndex)).length;
    };
    assert.equal(waves(), 0, "nobody before the first Voltage");
    assert.equal(session.hardWipeArmed, false, "Foundry deaths allow the client's normal respawn");
    const door = () => opened().includes(index("d_door"));
    const health = fraction => send({ type: "actor_health", bundle: group.bundle,
      type_index: index("sq_machine__boss"), fraction });
    health(1);
    if (cycles === 2) {
      const level = name => events.flatMap(e => e.changes ?? []).findLast(c => c.kind === "device" &&
        c.item.bundle === group.bundle && c.item.typeIndex === index(name))?.state.position;
      const located = source_object => send({ type: "incident", name_hash: 0x06fbb745, source_object });
      send({ type: "interaction", names: [], key: "0", at: places["station[2]"] });
      send({ type: "interaction", names: [], key: "1", at: places["station[0]"] });
      advance(0.5);
      assert.equal(level("d_station2"), 0, "position alone is not a deposit");
      send({ type: "incident", name_hash: 0x06fbb745, key: "1" });
      send({ type: "incident", name_hash: 0x06fbb745, key: "0" });
      advance(2);
      assert.equal(level("d_station0"), 0);
      assert.equal(level("d_station1"), 0.25);
      assert.equal(level("d_station2"), 0.25);
      const meters = () => events.findLast(e => e.type === "log" && e.text.includes("voltage meters"))?.text;
      assert.match(meters(), /voltage meters 0 1 1/);
      const beacon = group.rows.find(r => r.name === "station_zero_beacon[0]");
      send({ type: "interaction", names: [beacon.nameHash], key: "0" });
      send({ type: "incident", name_hash: 0x06fbb745, key: "0", source_object: "station[2]" });
      for (let i = 0; i < 3; i++) located("station[2]");
      advance(2);
      assert.equal(level("d_station2"), Math.fround(0.99), "full, and no charges before the others are");
      assert.equal(level("d_station0"), 0, "excess charge stays at the full generator");
      const station = group.rows.find(r => r.name === "station[1]");
      send({ type: "interaction", names: [station.nameHash], key: "0" });
      send({ type: "incident", name_hash: 0x06fbb745, key: "0", source_object: "station[0]" });
      advance(2);
      assert.equal(level("d_station0"), 0.25, "named interaction wins over estimated location");
      send({ type: "interaction", names: [station.nameHash], key: "0" });
      send({ type: "incident", name_hash: 0x06fbb745, key: "1", source_object: "station[0]" });
      advance(2);
      assert.equal(level("d_station1"), 0.5, "different player keeps their own delivery");
      send({ type: "incident", name_hash: 0x06fbb745, key: "0", source_object: "station[0]" });
      advance(2);
      assert.equal(level("d_station1"), 0.75, "expired interaction does not misroute a later delivery");
      send({ type: "interaction", names: [station.nameHash], key: "0" });
      for (const fraction of [1, 0]) send({ type: "actor_shield", fraction, bundle: group.bundle,
        type_index: index("sq_machine__boss") });
      assert.equal(session.shieldBreaks.size, 1);
      send({ type: "hard_wipe" });
      send({ type: "player_spawned", key: "0" });
      advance(5);
      assert.equal(session.shieldBreaks.size, 0, "a new attempt has no prior shield events");
      assert.equal(level("d_station0"), 0, "a wipe resets generator charge");
      for (let i = 0; i < 4; i++) deliver();
      advance(2);
      assert.equal(level("d_station0"), Math.fround(0.99));
      assert.equal(level("d_station1"), 0);
    }
    const beacons = group.rows.filter(r => /^station_.*_beacon/.test(r.name));
    assert.equal(beacons.length, 40);
    const activeBeacons = () => {
      const present = new Map();
      for (const e of events) for (const c of e.changes ?? []) {
        if (c.item.bundle === group.bundle && c.kind === "object") present.set(c.item.typeIndex, c.state.present);
      }
      return beacons.filter(r => present.get(r.typeIndex)).length;
    };
    for (let cycle = 0; cycle < cycles; cycle++) {
      assert.equal(activeBeacons(), 10, "one of the four sets at a time");
      for (let n = cycles === 2 && cycle === 0 ? 4 : 0; n < 12; n++) {
        deliver();
        advance(1);
      }
      assert.equal(waves(), Math.min(cycle + 2, 4) * 3, "reinforcement banks rotate");
      if (cycles === 4 && cycle === 0) {
        for (const count of [1,0]) send({type:"squad_alive",bundle:group.bundle,type_index:index("sq_grunts_left[1]"),count});
        send({type:"squad_alive",bundle:group.bundle,type_index:index("sq_grunts_right[1]"),count:1});
      }
      if (cycle === 3) for (const lane of ["left","right"]) {
        const stamps = events.flatMap(e => e.changes ?? []).filter(c => c.item.bundle === group.bundle &&
          c.kind === "squad" && c.item.typeIndex === index("sq_grunts_"+lane+"[1]"))
          .map(c => c.state.placedAt).filter(v => v != null);
        assert.equal(stamps.at(-1) > stamps[0],lane === "left","only cleared Foundry squads return: "+lane);
      }
      assert.ok(opened().includes(index("d_station2")), "last generator filled");
      assert.ok(!door());
      if (cycles === 2) {
        // Repeated zeros must not start the next window. No throw or shield incidents here.
        send({ type: "actor_shield", fraction: 0, bundle: group.bundle, type_index: index("sq_machine__boss") });
      } else {
        charge();
        charge();
        charge();
      }
      advance(cycles === 1 ? 53 : 40);
      assert.equal(activeBeacons(), 0, "beacons removed while dispensers are active");
      assert.ok(!door(), "three throws are not proof of a hit");
      const last = cycle === cycles - 1;
      if (cycles === 4) send({ type: "incident", name_hash: 0x5a92abae });
      if (cycles === 2) {
        for (const fraction of [1, 0, 0]) send({ type: "actor_shield", fraction, bundle: group.bundle,
          type_index: index("sq_machine__boss") });
      }
      advance(1);
      health(last ? 0.12 : 1 - (cycle + 1) * 0.20);
      if (last) {
        advance(22);
      } else {
        const discharged = () => events.findLast(e => e.type === "log" && e.text.includes("voltage meters"))
          ?.text.includes("voltage meters 0 0 0");
        for (let i = 0; i < 45 && !discharged(); i++) advance(1);
        assert.ok(discharged(), "meter reset follows the damage window");
        advance(1);
        assert.equal(activeBeacons(), 10, "Voltage lies there again with the empty meters");
        assert.ok(!door(), "healthy Vosik still guards the door");
      }
    }
    assert.ok(door(), "Vosik retreated and opened the way");
    assert.deepEqual(session.assistList(), []);
    assert.deepEqual(events.filter(e => e.type === "log" && /thread .* failed/.test(e.text)), []);
  });
});

describe("Splicer's Den reports", { skip: skipReplay }, () => {
  for (const [activityHash, heroic] of [[undefined, false], [0x0f8af752, false], [0x52bb19d0, true],
    [0x19a3bc56, true], [0xc80c4bbf, true]])
  it(`keeps the selected monitor shootable until destroyed for activity ${activityHash ?? "legacy"}`, async t => {
    for (const key of ["D1_AH_SCRIPTS_DEVICE_ROWS", "D1_AH_SCRIPTS_OBJECT_STATES", "D1_AH_SCRIPTS_HOP_ONS"]) {
      const old = process.env[key];
      t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old; });
      process.env[key] = "1";
    }
    const bundles = readBundlesFile(bundlesFile);
    const replies = [];
    const sidecar = new Sidecar({ write: msg => replies.push(msg), logLua: false });
    await sidecar.line(JSON.stringify({
      type: "hello", proto: 1, build: "56578", activity: "raid_promise", activity_hash: activityHash,
      scripts_dir: FOLDER, bundles_path: bundlesFile, phase_index: PHASES.indexOf("nest_boss_phase"),
    }));
    assert.deepEqual(replies.filter(r => r.type === "error"), []);
    const session = sidecar.session;
    assert.ok(session);
    const group = bundles.bundles.find(b => b.bundle >>> 0 === BUNDLES.raid_promise_nest_boss);
    const changes = [], commands = [];
    const send = msg => {
      for (const e of session.handle(msg)) {
        if (e.type === "log") assert.doesNotMatch(e.text, /thread .* failed/);
        for (const c of e.changes ?? []) if (c.item.bundle === group.bundle) {
          commands.push(c);
          if (c.kind === "object") changes.push(c);
        }
      }
    };
    let tick = 0;
    const advance = seconds => {
      for (let n = 0; n < seconds * session.tickHz; n++) send({ now: ++tick, type: "tick" });
    };
    send({ type: "start" });
    send({ type: "player_spawned", key: "0" });
    advance(4);
    const start = group.rows.find(r => r.name === "pm_start_fight");
    send({ type: "player_monitor", bundle: group.bundle, type_index: start.typeIndex, count: 1 });
    advance(12);
    const bank = round => ["left","center","right"].map(side => {
      const index = group.rows.find(r => r.name === `d_nest_grenade_${side}[${round}]`).typeIndex;
      return commands.findLast(c => c.kind === "device" && c.item.typeIndex === index)?.state.position ?? 0;
    });
    assert.deepEqual(bank(0), [1,1,1]);
    assert.deepEqual(bank(1), [0,0,0]);
    const monitors = new Set(group.rows.filter(r => r.name?.endsWith(".countdown_monitor_damageable_1")).map(r => r.typeIndex));
    assert.ok(!changes.some(c => monitors.has(c.item.typeIndex) && c.state.present));
    send({ type: "incident", name_hash: 0x7f697195 });
    advance(4);
    assert.deepEqual(bank(0), [0,0,0], "all dispensers close before the monitor");
    assert.equal(session.hardWipeArmed,true);
    assert.ok(changes.some(c => monitors.has(c.item.typeIndex) && c.state.present));
    changes.length = commands.length = 0;
    send({type:"hard_wipe"});
    send({type:"player_spawned",key:"0"});
    advance(5);
    assert.deepEqual(bank(0), [0,0,0], "old fight occupancy cleared");
    send({type:"player_monitor",bundle:group.bundle,type_index:start.typeIndex,count:1});
    advance(12);
    assert.deepEqual(bank(0), [1,1,1], "first bank reopens after wipe");
    send({type:"incident",name_hash:0x7f697195});
    advance(4);
    const shown = changes.filter(c => monitors.has(c.item.typeIndex) && c.state.present);
    assert.equal(shown.length, 1);
    const type_index = shown[0].item.typeIndex;
    const monitor = group.rows.find(r => r.typeIndex === type_index && r.typeId === 4);
    assert.equal(monitor.name.startsWith("promise_nest_boss_monitor_hard["), heroic, monitor.name);
    const blockers = group.rows.filter(r => r.name.startsWith("o_hardmode_blocker["));
    assert.equal(blockers.filter(r => changes.some(c => c.item.typeIndex === r.typeIndex && c.state.present)).length, heroic ? 4 : 0);
    const visible = () => changes.findLast(c => c.item.typeIndex === type_index).state.present;
    assert.ok(visible());
    send({ type: "object_alive", bundle: group.bundle, type_index, alive: true });
    advance(2);
    assert.ok(visible());
    send({ type: "object_alive", bundle: group.bundle, type_index, alive: false });
    advance(2);
    assert.ok(!visible());
    const idx = name => group.rows.find(r => r.name === name).typeIndex;
    const last = (kind, name) => commands.findLast(c => c.kind === kind && c.item.typeIndex === idx(name))?.state;
    const report = (type, name, fields) => send({ type, bundle: group.bundle, type_index: idx(name), ...fields });
    const rooms = () => [0,1,2,3].filter(i => last("object", "promise_safe_house[" + i + "].force_field")?.present);
    assert.deepEqual(rooms(), [], "destroying a monitor does not consume shelter");
    const order = name => last("squad", name)?.objective?.typeIndex;
    assert.deepEqual([order("sq_rush_adds[0]"), order("sq_center_adds[0]")], [idx("obj_melee"), idx("obj_add_waves")], "the rushers have the melee order");
    assert.ok(last("hopOn", heroic ? "ho_inner_shield_hardmode" : "ho_inner_shield")?.once);
    if (activityHash !== undefined) {
      advance(8);
      assert.deepEqual(bank(1), [1,1,1], "second volley");
      const firstAdds = last("squad","sq_left_adds[0]").placedAt;
      const survivors = last("squad","sq_right_adds[0]").placedAt;
      for (const count of [1,0]) report("squad_alive","sq_left_adds[0]",{count});
      report("squad_alive","sq_right_adds[0]",{count:1});
      for (const next of [2,0,1]) {
        const before = changes.length;
        send({type:"incident", name_hash:0x7f697195});
        advance(4);
        const screen = changes.slice(before).find(c => monitors.has(c.item.typeIndex) && c.state.present);
        assert.ok(screen,"fresh monitor");
        for (const alive of [true,false]) send({type:"object_alive",bundle:group.bundle,type_index:screen.item.typeIndex,alive});
        advance(9);
        assert.deepEqual(bank(next),[1,1,1]);
      }
      assert.ok(last("squad","sq_left_adds[0]").placedAt > firstAdds,"cleared Den squad returns");
      assert.equal(last("squad","sq_right_adds[0]").placedAt,survivors,"surviving Den squad stays");
      send({ type:"incident", name_hash:0x7f697195 });
      advance(14);
      const offered = rooms();
      assert.equal(offered.length, 2, "missed monitor opens two shelters");
      const field = i => "promise_safe_house[" + i + "].force_field";
      for (const alive of [true,false]) report("object_alive",field(offered[0]),{alive});
      advance(13);
      const excluded = last("objectFilter", "of_area_wipe")?.predicates.filter(p => p.kind === "volume");
      assert.equal(excluded?.length,1,"the lit but unused room is not protected");
      assert.ok(excluded[0].inside && excluded[0].remove);
      assert.equal(excluded[0].item.typeIndex,idx("promise_safe_house[" + offered[0] + "].tv_safe_house"));
      assert.ok(commands.some(c => c.kind === "hopOn" && c.item.typeIndex === idx("ho_wipe") && c.state.once));
      for (const fraction of [1,0]) report("actor_shield","sq_machine__boss",{fraction});
      advance(8);
      assert.deepEqual(rooms(), [], "shield break allows damage before shelter");
      advance(10);
      assert.equal(rooms().length,2);
      assert.ok(!rooms().includes(offered[0]),"spent shelter remains unavailable");
      report("squad_alive", "sq_machine", {count:1});
      report("squad_alive", "sq_machine", {count:0});
      report("actor_health","sq_machine__boss",{fraction:0});
      advance(6);
      assert.equal(last("device","d_door_nest_boss")?.position,1,"confirmed defeat ends the warning");
      assert.equal(last("object","room_wipe_light_object")?.present,false);
      assert.equal(session.who.clearedScreenPhase,"nest_boss_phase");
      assert.equal(session.hardWipeArmed,false,"Den reward area allows respawn");
    }
    assert.deepEqual(session.assistList(), []);
  });
});

describe("Siege Engine reports", { skip: skipReplay }, () => {
  for (const [activityHash,mode] of [[0x0f8af752,"legacy"],[0x0f8af752,"mixed"],[0x52bb19d0,"departure"],
                                   [0x19a3bc56,"rejoin"],[0xc80c4bbf,"natural"],[0x0f8af752,"silent"]])
  it("resolves the intro against the current fireteam on "+mode, async () => {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesFile);
    const {scripts} = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api,FOLDER),bundles);
    const session = await ActivitySession.create({
      activity:"raid_promise",activityHash,bs,bundles,scripts,
      phaseIndex:PHASES.indexOf("horizon_cinematic_phase"),emit:()=>undefined,incidents:IncidentTable.load(),
    });
    const events = [];
    const send = msg => events.push(...session.handle(msg));
    const roster = (...keys) => send({type:"players",players:keys.map(key=>({key,ready:true}))});
    let tick = 0;
    const advance = () => {for(let i=0;i<session.tickHz*5;i++)send({type:"tick",now:++tick});};
    const next = () => events.filter(e=>e.type==="phase" && e.name==="horizon_phase").length;
    send({type:"start"});
    roster("a","b","c");
    for (const key of ["a","b","c"]) send({type:"player_spawned",key});
    advance();
    const playing = () => events.flatMap(e=>e.changes??[]).find(c=>c.kind==="cinematic" && c.state.playing);
    assert.ok(!playing(),"not before somebody is at the barricade");
    const barricade = bundles.bundles.find(b=>b.bundle>>>0===BUNDLES.raid_promise_horizon).rows.find(r=>r.name==="pm_cinematic_start");
    send({type:"player_monitor",bundle:BUNDLES.raid_promise_horizon,type_index:barricade.typeIndex,count:1});
    advance();
    const film = playing();
    assert.ok(film);
    const vote = (key,type="cinematic_skipped") => send({type,key,bundle:film.item.bundle,type_index:film.item.typeIndex});
    vote("guest","cinematic_finished");
    vote("a","cinematic_finished");
    vote("a");
    advance();
    assert.equal(next(),0,"no advance on one viewer, duplicate or guest");
    if (mode==="rejoin") {
      roster("b","c");
      roster("c","a","b");
    }
    vote("b",mode==="natural"?"cinematic_finished":"cinematic_skipped");
    advance();
    assert.equal(next(),0,"third viewer still watching");
    if (mode==="silent") for (let i=0;i<4;i++) advance(); // 35 s after the first one saw it to the end
    else if (mode==="legacy") vote(undefined,"cinematic_finished");
    else if (mode==="departure") roster("a","b");
    else vote("c",mode==="natural"?"cinematic_finished":"cinematic_skipped");
    if (mode==="rejoin") {
      advance();
      assert.equal(next(),0,"old viewer decision expired on departure");
      vote("a");
    }
    advance();
    assert.equal(next(),1);
    assert.equal(session.hardWipeArmed,true);
    assert.deepEqual(session.assistList(),[]);
  });

  async function encounter(phase, group) {
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesFile);
    const {scripts} = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api,FOLDER),bundles);
    const session = await ActivitySession.create({
      activity:"raid_promise",activityHash:0x0f8af752,bs,bundles,scripts,
      phaseIndex:PHASES.indexOf(phase),emit:()=>undefined,incidents:IncidentTable.load(),
    });
    const bundle = bundles.bundles.find(b=>b.bundle>>>0===BUNDLES[group]);
    const events = [];
    const send = msg => events.push(...session.handle(msg));
    const index = name => bundle.rows.find(r=>r.name===name).typeIndex;
    const report = (name,type,args) => send({bundle:bundle.bundle,type_index:index(name),type,...args});
    let tick = 0;
    const advance = s => {for(let i=0;i<session.tickHz*s;i++)send({type:"tick",now:++tick});};
    const placed = name => events.flatMap(e=>e.changes??[]).filter(c=>c.kind==="squad" && c.item.bundle>>>0===bundle.bundle>>>0 &&
      c.item.typeIndex===index(name) && (c.state.bodies>0 || c.state.named===true)).map(c=>c.state.placedAt);
    send({type:"start"});
    send({type:"player_spawned",key:"0"});
    advance(10);
    return {report,advance,placed};
  }

  it("counts a spot the party ran past, and goes on by itself from one that never reports", async () => {
    const past = await encounter("horizon_phase","raid_promise_horizon");
    past.advance(200);
    assert.equal(past.placed("sq_p1_melee[0]").length,0,"nothing before the party sets out");
    past.report("pt_p1_player_progress[6]","trigger",{key:"0"});
    past.advance(8);
    assert.ok(past.placed("sq_p1_final_wave").length);
    const silent = await encounter("horizon_phase","raid_promise_horizon");
    silent.report("pt_p1_player_progress[0]","trigger",{key:"0"});
    silent.advance(115);
    assert.equal(silent.placed("sq_p1_melee[1]").length,0);
    silent.advance(10);
    assert.ok(silent.placed("sq_p1_melee[1]").length);
  });

  it("sends the next Captain while the Servitor of its colour stands, and waits for no Servitor that never came", async () => {
    const aksis = await encounter("guard_boss_phase","raid_promise_guard_boss");
    const captains = e => new Set(aksis.placed(`cannon_captain[0].sq_captain_${e}`)).size;
    for (const count of [1,0]) {
      for (const e of ["arc","solar"]) aksis.report(`cannon_captain[0].sq_captain_${e}`,"squad_alive",{count});
      if (count) for (const e of ["arc","solar"]) aksis.report(`promise_servitor[0].sq_servitor_${e}`,"squad_alive",{count});
      aksis.advance(4);
    }
    aksis.report("promise_servitor[0].sq_servitor_solar","squad_alive",{count:0});
    aksis.advance(35);
    assert.deepEqual(["arc","solar"].map(captains),[1,1],"not at once");
    aksis.advance(20);
    assert.deepEqual(["arc","solar"].map(captains),[2,1]);
    aksis.report("promise_servitor[0].sq_servitor_arc","squad_alive",{count:0});
    aksis.advance(5);
    aksis.advance(110); // the 60 s for a shield that never reports, the stun and the density
    assert.ok(new Set(aksis.placed("sq_left_infantry[1]")).size,"the round goes on without the void Servitor");
  });

  for (const [activityHash, heroic] of [[0x0f8af752, false], [0x52bb19d0, true], [0x19a3bc56, true], [0xc80c4bbf, true]])
  it(`requires three different repairs and a fresh crossing (${activityHash})`, async t => {
    const rows = process.env.D1_AH_SCRIPTS_OBJECT_STATES;
    process.env.D1_AH_SCRIPTS_OBJECT_STATES = "1";
    t.after(() => {
      if (rows === undefined) delete process.env.D1_AH_SCRIPTS_OBJECT_STATES;
      else process.env.D1_AH_SCRIPTS_OBJECT_STATES = rows;
    });
    const old = process.env.D1_AH_SCRIPTS_DEVICE_ROWS;
    process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1";
    t.after(() => {
      if (old === undefined) delete process.env.D1_AH_SCRIPTS_DEVICE_ROWS;
      else process.env.D1_AH_SCRIPTS_DEVICE_ROWS = old;
    });
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesFile);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
    const session = await ActivitySession.create({
      activity: "raid_promise", activityHash, bs, bundles, scripts, phaseIndex: PHASES.indexOf("horizon_phase"),
      emit: () => undefined, incidents: IncidentTable.load(),
    });
    const bundle = bundles.bundles.find(b => b.bundle >>> 0 === BUNDLES.raid_promise_horizon);
    const events = [];
    const send = msg => events.push(...session.handle(msg));
    const report = (name, type, args) => {
      const row = bundle.rows.find(r => r.name === name);
      assert.ok(row, name);
      send({ bundle: bundle.bundle, type_index: row.typeIndex, type, ...args });
    };
    let tick = 0;
    function advance(seconds) {
      for (let n = 0; n < seconds * session.tickHz; n++) send({ now: ++tick, type: "tick" });
    }
    send({ type: "start" });
    send({ type: "player_spawned", key: "0" });
    advance(10);
    const changes = () => events.flatMap(e => e.changes ?? []).filter(c => c.item.bundle === bundle.bundle);
    const repaired = () => changes().some(c => c.kind === "device" && c.state.position === 1);
    const cross = () => report("pt_encounter_complete", "trigger", { key: "0" });
    const hold = (part, held, key="0") => report("o_carry_object_" + part + "_hard", "object_held", {held, key});
    const zone = (part, inside) => report("om_p2_carry_object_check_" + part, "safe_zone", {inside});
    const deliver = part => {
      hold(part, true);
      zone(part, 1);
      advance(1);
      hold(part, false);
      advance(2);
      report("om_p2_carry_object_check_" + part, "safe_zone", { inside: 0 });
      advance(1);
    };
    assert.equal(session.hardWipeArmed,true);
    const tank = bundle.rows.find(r => r.name === "sq_tank_hard").typeIndex;
    const captain = bundle.rows.find(r => r.name === "sq_p2_captain_lg").typeIndex;
    const squadIndex = name => bundle.rows.find(r => r.name === name).typeIndex;
    const guard = squadIndex("sq_p2_drop_squad_war_rig_cpt");
    const escort = squadIndex("sq_p2_dreg_shrapnel_lg");
    const last = squadIndex("sq_p2_reinforcements[0]");
    const reachParts = () => {
      for (let i = 0; i < 7; i++) {
        report(`pt_p1_player_progress[${i}]`, "trigger", { key: "0" });
        advance(2);
      }
      const seen = new Set();
      for (let wave = 0; wave < 8; wave++) {
        const placed = new Set(changes().filter(c => c.kind === "squad" && (c.state.bodies > 0 || c.state.named === true))
          .map(c => c.item.typeIndex).filter(i => !seen.has(i)));
        for (const count of [1, 0]) {
          for (const i of placed) {
            seen.add(i);
            if ([tank, guard, escort, last].includes(i) && count === 0) continue;
            send({ type: "squad_alive", bundle: bundle.bundle, type_index: i, count });
          }
          advance(5);
        }
      }
      assert.ok(seen.has(guard) && seen.has(escort));
      assert.ok(!seen.has(last));
      report("om_p2_carry_object_progress_" + (activityHash % 2 + 1), "safe_zone", {inside: 1});
      advance(4);
      assert.ok(changes().some(c => c.kind === "squad" && c.item.typeIndex === last &&
        (c.state.bodies > 0 || c.state.named === true)));
      send({ type: "squad_alive", bundle: bundle.bundle, type_index: last, count: 1 });
      assert.equal(seen.has(tank), heroic);
      assert.equal(seen.has(captain), !heroic);
    };
    const parts = bundle.rows.filter(r => /^o_carry_object_/.test(r.name));
    const present = id => changes().findLast(c => c.kind === "object" &&
      c.item.typeIndex === parts.find(r => r.name === "o_carry_object_" + id + "_hard").typeIndex)?.state.present;
    reachParts();
    if (!heroic) {
      send({type:"squad_alive",bundle:bundle.bundle,type_index:guard,count:0});
      advance(118);
      assert.equal(repaired(),false,"the party still has time to deliver parts");
      advance(10);
      assert.ok(repaired(),"missing socket reports cannot stall the Engine");
      for (const id of "abc") assert.equal(present(id),false);
      assert.equal(session.hardWipeArmed,true,"the exit still requires a fresh crossing");
    }
    if (heroic) {
      deliver("b");
      assert.equal(present("b"), false);
      hold("a",true);
      zone("a",1);
      advance(1);
      assert.ok(session.who.held.size);
    }
    events.length = 0;
    send({type:"hard_wipe"});
    assert.equal(session.who.held.size,0);
    assert.equal(session.who.released.size,0);
    hold("a",true);
    assert.equal(session.who.held.size,0,"pre-wipe pickup cannot claim an absent part");
    hold("a",false);
    assert.equal(session.who.released.size,0,"late release before the new skiff");
    send({type:"player_spawned",key:"0"});
    advance(10);
    reachParts();
    for (const id of ["a","b","c"]) assert.ok(present(id), "fresh part "+id);
    hold("a",true);
    hold("a",false);
    advance(2);
    assert.ok(present("a"), "pre-wipe checkpoint occupancy is stale");
    const volume = bundle.rows.find(r => r.name === "tv_war_rig_cp");
    for (const id of ["a", "b", "c"]) {
      const filter = bundle.rows.find(r => r.name === "of_carry_object_" + id);
      const command = changes().findLast(c => c.kind === "objectFilter" && c.item.typeIndex === filter.typeIndex);
      assert.ok(command?.state.predicates.some(p => p.kind === "volume" && p.remove && !p.inside &&
        p.item.typeIndex === volume.typeIndex), "exclude the skiff drop from the repair area");
    }
    cross();
    zone("a", 1);
    hold("a", false);
    advance(1);
    assert.ok(present("a"), "zone overlap without a pickup is not a repair");
    hold("a", true);
    advance(2);
    assert.ok(present("a"), "still carrying a part on deck");
    zone("a", 0);
    hold("a", false);
    advance(2);
    hold("a", false);
    zone("a", 1);
    advance(1);
    assert.ok(present("a"), "an old handoff and duplicate release are ignored");
    hold("a", true);
    hold("a", false);
    hold("a", true, "1");
    advance(1);
    assert.ok(present("a"), "a teammate picked it back up");
    hold("a",false,"0");
    advance(2);
    assert.ok(present("a"),"old owner's late release cannot fit the new carrier's part");
    zone("a", 0);
    hold("a", false,"1");
    const roster = (...keys) => send({type:"players",players:keys.map(key=>({key}))});
    roster("0","1","2");
    const partState = id => changes().findLast(c => c.kind === "object" &&
      c.item.typeIndex === parts.find(r => r.name === "o_carry_object_" + id + "_hard").typeIndex).state;
    const alive = (id,alive) => report("o_carry_object_"+id+"_hard","object_alive",{alive});
    const inc = id => partState(id).incarnation;
    const original = inc("a");
    const spare = inc("b");
    alive("b",true);
    report("o_carry_object_b_hard","object_held",{held:true});
    alive("b",false);
    advance(5);
    assert.equal(inc("b"),spare,"an anonymous carrier may still have the part");
    report("o_carry_object_b_hard","object_held",{held:false});
    advance(2);
    assert.equal(inc("b"),spare,"do not reset a part during the handoff grace");
    alive("b",true);
    alive("b",false);
    advance(2);
    assert.equal(inc("b"),spare,"brief reappearance restarts the loss timer");
    advance(3);
    assert.ok(inc("b") > spare && present("b"),"unclaimed lost part recovered");
    alive("a",true);
    hold("a",true,"1");
    alive("a",false);
    advance(5);
    assert.equal(inc("a"),original,"a carried part need not be standing");
    send({type:"player_died",key:"1"});
    advance(1);
    hold("a",true,"2");
    advance(4);
    assert.equal(inc("a"),original,"handoff during loss grace");
    roster("0","1");
    hold("a",true,"2"); // A late duplicate cannot turn a departure into an anonymous holder.
    advance(1);
    alive("a",true);
    advance(4);
    assert.equal(inc("a"),original,"a visible drop stays available");
    zone("a",1);
    alive("a",false);
    advance(5);
    assert.ok(present("a") && inc("a") > original, "lost part returns after carrier leaves");
    const replacement = inc("a");
    hold("a",true);
    report("o_carry_object_a_hard","object_held",{held:false});
    advance(2);
    assert.ok(present("a"),"checkpoint occupancy of the lost copy cannot fit a replacement");
    zone("a",0);
    advance(5);
    assert.equal(inc("a"),replacement,"no repeated recovery without fresh evidence");
    const partKey = bs.api.itemKey(bundle.bundle,parts.find(r=>r.name==="o_carry_object_a_hard").typeIndex);
    hold("a",true,"2");
    assert.ok(!session.who.held.get(partKey),"departed player cannot claim the replacement");
    roster("0","1","2");
    hold("a",true,"2");
    assert.equal(session.who.held.get(partKey),"2","a rejoined player can carry the replacement");
    hold("a",false,"2");
    send({type:"player_respawned",key:"1"});
    alive("c",true);
    hold("c",true,"1");
    send({type:"player_died",key:"1"});
    alive("c",false);
    const prior = inc("c");
    advance(5);
    assert.ok(present("c") && inc("c") > prior,"dead carrier lost part");
    send({type:"player_respawned",key:"1"});
    roster("0");
    const relay = process.env.D1_WRATH_RELAY_EVENTS;
    if (relay) {
      // The offline pilot produces 10 Hz pickup and release events. Use the
      // actual script to decide which handoffs count as completed repairs.
      const feed = JSON.parse(readFileSync(relay,"utf8"));
      const owners = new Map(), handed = new Set(), fitted = new Set();
      let previous = 0;
      for (const [at,part,bot,held,inside] of feed) {
        assert.ok(Number.isInteger(at) && at >= previous && at <= 1800);
        assert.ok(Number.isInteger(part) && part >= 0 && part < 3);
        assert.ok(Number.isInteger(bot) && bot >= 1 && bot <= 5);
        assert.equal(typeof held,"boolean");
        assert.equal(typeof inside,"boolean");
        for (let n = Math.round(previous*session.tickHz/10); n < Math.round(at*session.tickHz/10); n++)
          send({now:++tick,type:"tick"});
        previous = at;
        const id = "abc"[part];
        assert.ok(present(id), "unfitted part available "+id);
        if (held) {
          assert.ok(!owners.has(id) && ![...owners.values()].includes(bot));
          owners.set(id,bot);
        } else {
          assert.equal(owners.get(id),bot);
          owners.delete(id);
          (inside ? fitted : handed).add(id);
        }
        zone(id,inside ? 1 : 0);
        hold(id,held,bot.toString(16).padStart(2,"0")+"00000000000bcb");
      }
      advance(2);
      assert.equal(owners.size,0);
      assert.equal(handed.size,3);
      assert.equal(fitted.size,3);
      for (const id of "abc") assert.equal(present(id),false,"script fitted "+id);
    } else {
      deliver("b");
      assert.equal(present("b"), false, JSON.stringify([session.runtime.now, [...session.who.released],
        events.filter(e => e.type === "log").slice(-5)]));
      deliver("b");
      deliver("a");
      assert.equal(repaired(), false);
      deliver("c");
    }
    assert.equal(repaired(), false, "the rig captain is still alive");
    send({ type: "squad_alive", bundle: bundle.bundle, type_index: guard, count: 0 });
    advance(6);
    assert.ok(repaired(), JSON.stringify(events.filter(e => e.type === "log").slice(-3)));
    const loot = bundles.bundles.find(b => b.rows.some(r => r.name === "horizon_phase.pm_spawn_loot"));
    const monitor = loot.rows.find(r => r.name === "horizon_phase.pm_spawn_loot");
    const enterLoot = () => send({ type: "player_monitor", bundle: loot.bundle, type_index: monitor.typeIndex, count: 1 });
    if (heroic) enterLoot();
    advance(5);
    const next = () => events.some(e => e.type === "phase" && e.name === "horizon_trench_phase");
    assert.equal(next(), false);
    assert.equal(session.hardWipeArmed,true,"repairs alone do not clear the Engine");
    cross();
    if (!heroic) {
      advance(5);
      assert.equal(next(),false);
      assert.equal(session.hardWipeArmed,false,"Engine crossing permits a safe trip to loot");
      enterLoot();
    }
    advance(10);
    assert.ok(next());
    assert.equal(session.who.clearedScreenPhase,"horizon_phase");
    assert.deepEqual(session.assistList(), []);
    assert.deepEqual(events.filter(e => e.type === "log" && /thread .* failed/.test(e.text)), []);
  });
});

describe("Perfection Complex containment", { skip: skipReplay }, () => {
  for (const [activityHash, heroic] of [[0x0f8af752,false],[0x52bb19d0,true],[0x19a3bc56,true],[0xc80c4bbf,true]])
  it(`requires two, three and seven distinct cores for ${activityHash}`, async t => {
    for (const key of ["D1_AH_SCRIPTS_OBJECT_STATES","D1_AH_SCRIPTS_DEVICE_ROWS"]) {
      const old = process.env[key];
      t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old; });
      process.env[key] = "1";
    }
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesFile);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
    const session = await ActivitySession.create({
      activity:"raid_promise", activityHash, bs, bundles, scripts, phaseIndex:PHASES.indexOf("guard_phase"),
      emit: () => undefined, incidents:IncidentTable.load(),
    });
    const group = name => bundles.bundles.find(b => b.bundle === BUNDLES["raid_promise"+name]);
    const [root, guard, boss] = ["","_guard","_guard_boss"].map(group);
    const changes = [], phases = [];
    const send = msg => {
      for (const e of session.handle(msg)) {
        if (e.type === "log") assert.doesNotMatch(e.text,/thread .* failed|not bound/);
        if (e.type === "phase") phases.push(e.name);
        changes.push(...(e.changes ?? []));
      }
    };
    const row = (b,name) => b.rows.find(r => r.name === name).typeIndex;
    const report = (b,name,type,fields) => send({bundle:b.bundle,type_index:row(b,name),type,...fields});
    const last = (b,name,kind="object") => {
      const index = row(b,name);
      return changes.findLast(c => c.kind === kind && c.item.bundle === b.bundle && c.item.typeIndex === index)?.state;
    };
    let tick = 0;
    function advance(seconds) {
      for (let n = 0; n < seconds * session.tickHz; n++) send({now:++tick,type:"tick"});
    }
    const clear = (b,names) => {
      for (const count of [1,0]) {
        for (const name of names) {
          assert.ok(last(b,name,"squad"),name);
          report(b,name,"squad_alive",{count});
        }
        advance(count ? 1 : 5);
      }
    };
    const vent = n => `exhaust_vent_controller.exhaust_vent[${n}].o_exhaust_vent`;
    const exposed = () => [0,1,2,3,4,5,6].filter(i => last(guard,vent(i))?.present);
    const elements = prefix => ["arc","solar","void"].map(e => prefix+e);
    const chest = () => !!last(root,"guard_phase.chest_rewards.o_chest")?.present;
    send({type:"start"});
    send({type:"player_spawned",key:"0"});
    advance(5);
    report(guard,"pt_intro","trigger",{key:"0"});
    advance(2);
    clear(guard,["sq_intro"]);
    assert.equal(session.hardWipeArmed,true);
    changes.length = 0;
    send({type:"hard_wipe"});
    send({type:"player_spawned",key:"0"});
    advance(5);
    assert.equal(chest(),false);
    assert.deepEqual(exposed(),[]);
    report(guard,"pt_intro","trigger",{key:"0"});
    advance(2);
    clear(guard,["sq_intro"]);
    assert.equal(!!last(root,"guard_phase.turret[0].o_generator")?.present, heroic);
    if (heroic) {
      clear(root,["guard_phase.turret[2].sq_turret"]);
      const powered = i => last(root,`guard_phase.turret[${i}].o_generator`)?.present;
      assert.equal(powered(2),false);
      assert.equal(powered(0),true);
      advance(16);
      assert.equal(powered(2),true);
      advance(6);
      assert.equal(powered(2),true,"prior defeat cannot shut down a new turret");
    }
    const placements = new Map();
    for (const round of [0,1,2]) {
      clear(guard,["left","mid","right"].flatMap(lane => [
        `sq_${lane}_infantry[${round}]`, ...(round === 1 ? [`sq_${lane}_dregs`] : [])]));
      assert.deepEqual(exposed(),[]);
      clear(boss,elements(`cannon_captain[${round}].sq_captain_`));
      const targets = exposed();
      assert.equal(targets.length,[2,3,7][round]);
      if (round === 2) report(root,"guard_phase.pt_boss_start","trigger",{key:"0"});
      const path = process.env.D1_WRATH_CONTAINMENT_EVENTS;
      if (path) {
        const events = JSON.parse(readFileSync(path,"utf8"))[round];
        const expected = round === 2 ? [2,0,1] : [round];
        const alive = new Set(), hits = new Set();
        let previous = 0;
        for (const [at,kind,index,element] of events) {
          assert.ok(Number.isInteger(at) && at >= previous && at < 1000);
          for (let n = Math.round(previous*session.tickHz/10); n < Math.round(at*session.tickHz/10); n++)
            send({now:++tick,type:"tick"});
          previous = at;
          const prefix = `promise_servitor[${index}].sq_servitor_`;
          if (kind === "spawn") {
            assert.equal(expected.shift(),index);
            // The offline brain models a minimum interval. A new wave
            // can only be observed after the script actually places it.
            const placed = () => elements(prefix).every(name => {
              const state = last(boss,name,"squad");
              return (state?.bodies > 0 || state?.named === true) &&
                state.placedAt != null && state.placedAt !== placements.get(name);
            });
            for (let wait = 0; !placed() && wait < 5*session.tickHz; wait++)
              send({now:++tick,type:"tick"});
            assert.ok(placed(), "waiting for "+prefix+" in round "+round);
            for (const name of elements(prefix)) {
              placements.set(name,last(boss,name,"squad").placedAt);
              alive.add(name);
              report(boss,name,"squad_alive",{count:1});
            }
          } else if (kind === "down") {
            assert.ok(alive.delete(prefix+element));
            report(boss,prefix+element,"squad_alive",{count:0});
          } else {
            assert.equal(kind,"hit");
            assert.ok(targets.includes(index) && !hits.has(index));
            assert.ok(last(guard,vent(index)).present);
            assert.equal(chest(),false);
            hits.add(index);
            report(guard,vent(index),"object_alive",{alive:false});
          }
        }
        assert.deepEqual(expected,[]);
        assert.equal(hits.size,targets.length);
        advance(6);
      } else {
        for (const set of round === 2 ? [2,0,1] : [round]) {
          const needed = round === 0 ? 2 : round === 2 && set === 1 ? 1 : 3;
          const wave = elements(`promise_servitor[${set}].sq_servitor_`);
          for (const name of wave) {
            const state = last(boss,name,"squad");
            assert.ok(state?.bodies > 0 || state?.named === true,name);
            assert.ok(state.placedAt != null && placements.get(name) !== state.placedAt, "fresh "+name);
            placements.set(name,state.placedAt);
          }
          clear(boss,wave.slice(0,needed));
        }
        const hit = i => report(guard,vent(i),"object_alive",{alive:false});
        for (const i of targets.slice(1)) hit(i);
        hit(targets[1]);
        advance(4);
        assert.equal(chest(),false);
        assert.ok(last(guard,vent(targets[0])).present);
        if (round < 2) assert.ok(!last(guard,`sq_shanks[${round*2}]`,"squad")?.bodies);
        if (!heroic && round === 2) {
          advance(61); // no last vent report
        } else {
          hit(targets[0]);
          advance(3);
        }
      }
      assert.deepEqual(exposed(),[]);
      if (round < 2) clear(guard,[`sq_shanks[${round*2}]`,`sq_shanks[${round*2+1}]`]);
    }
    assert.ok(chest());
    if (heroic) assert.equal(last(root,"guard_phase.turret[0].o_generator").present,false);
    assert.equal(session.hardWipeArmed,false,"Containment reward area allows respawn");
    assert.deepEqual(phases,["guard_phase","guard_phase"]);
    report(root,"guard_phase.pt_boss_start","trigger",{key:"0"});
    advance(5);
    assert.deepEqual(phases,["guard_phase","guard_phase","guard_boss_phase"]);
    assert.equal(session.hardWipeArmed,true,"Aksis re-arms after containment");
    assert.deepEqual(changes.filter(c=>c.kind==="hardWipeGlobals").map(c=>c.state.enabled).slice(-2),
      [false,true],"client leaves darkness before the next encounter");
    for (const name of elements("promise_servitor[0].sq_servitor_")) {
      const state = last(boss,name,"squad");
      assert.ok(state?.bodies > 0 || state?.named === true,"replacement for Aksis "+name);
      assert.ok(state.placedAt > placements.get(name),"Aksis needs new Servitors");
    }
    assert.deepEqual(session.assistList(),[]);
  });
});

describe("Wrath of the Machine monitor chain", { skip: skipReplay }, () => {
  for (const [phase,name] of [["nest_exit_phase","boss_room"],["nest_exit_phase","nest_exit"],
                              ["horizon_trench_phase","horizon"]]) {
    it("registers a single "+name+" screen use in "+phase, async t => {
      // The full-game profile publishes device changes to the client.
      const old = process.env.D1_AH_SCRIPTS_DEVICE_ROWS;
      process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1";
      t.after(() => {
        if (old === undefined) delete process.env.D1_AH_SCRIPTS_DEVICE_ROWS;
        else process.env.D1_AH_SCRIPTS_DEVICE_ROWS = old;
      });
      const bs = await loadBullshcript();
      const bundles = readBundlesFile(bundlesFile);
      const {scripts} = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api,FOLDER), bundles);
      const session = await ActivitySession.create({
        activity:"raid_promise",bs,bundles,scripts,phaseIndex:PHASES.indexOf(phase),
        emit:()=>undefined,incidents:IncidentTable.load(),
      });
      const root = bundles.bundles.find(b => b.rows.some(r => r.name==="o_binary_monitor"));
      const screen = root.rows.find(r=>r.name==="o_"+name+"_monitor");
      const device = root.rows.find(r=>r.name==="d_"+name+"_monitor");
      const events = [];
      const send = msg => events.push(...session.handle(msg));
      let tick=0;
      const advance = () => { for(let i=0;i<session.tickHz;i++) send({type:"tick",now:++tick}); };
      const use = (key,names=[screen.nameHash]) => send({type:"interaction",key,names});
      send({type:"start"});
      send({type:"player_spawned",key:"0"});
      advance();
      advance();
      assert.equal(session.who.raidPhase,phase);
      use("invalid");
      use("0",[screen.nameHash,root.rows.find(r=>r.name==="o_binary_monitor").nameHash]);
      advance();
      assert.equal(session.who.raidMonitors.size,0);
      session.interactionPlaces = {[screen.name]:[3,4,5]};
      send({type:"interaction",key:"0",at:[3,4,5],names:[]});
      assert.ok(session.who.raidMonitors.has(screen.name));
      use("0");
      advance();
      assert.deepEqual([...session.who.raidMonitors],[screen.name]);
      const lit = events.flatMap(m=>m.changes??[]).filter(c=>c.kind==="device" &&
        c.item.bundle===root.bundle && c.item.typeIndex===device.typeIndex && c.state.position===1);
      assert.equal(new Set(lit.map(c=>c.state.revision)).size,1);
      session.who.wiped();
      assert.ok(session.who.raidMonitors.has(screen.name));
    });
  }
  for(const scenario of ["complete","timeout","open timeout","missing","fireteam","departure","rejoin"]) {
    it("gates the Aksis cache and finishes on "+scenario, async () => {
      const bundles = readBundlesFile(bundlesFile);
      const wire = [];
      const sidecar = new Sidecar({write:message=>wire.push(message),logLua:false});
      await sidecar.line(JSON.stringify({
        type:"hello",proto:1,build:"56578",activity:"raid_promise",scripts_dir:FOLDER,bundles_path:bundlesFile,
        phase_index:PHASES.indexOf("guard_boss_phase"),wrath_cache:scenario==="complete"?undefined:true,
      }));
      const session = sidecar.session;
      assert.ok(session);
      session.interactionPlaces = {o_guard_monitor:[10,2,4],o_meta_chest:[24,3,4]};
      const arena = bundles.bundles.find(b=>b.bundle===BUNDLES.raid_promise_guard_boss);
      const row = name=>arena.rows.find(r=>r.name===name);
      let tick=0;
      const events=[];
      const send=msg=>events.push(...session.handle(msg));
      const advance=seconds=>{for(let i=0;i<session.tickHz*seconds;i++)send({type:"tick",now:++tick});};
      const use=name=>send({type:"interaction",names:[row(name).nameHash],key:"0"});
      const seen=name=>events.flatMap(e=>e.changes??[]).some(c=>c.item.bundle===arena.bundle &&
        c.kind==="object" && c.item.typeIndex===row(name).typeIndex && c.state.present);
      const done=()=>events.filter(m=>m.type==="activity_complete").length;
      send({type:"start"});
      send({type:"player_spawned",key:"0"});
      advance(6);
      // Seed the preceding phases only. The final encounter consumes client reports.
      for(const n of ["boss_room","nest_exit","horizon","binary"])
        if(scenario!=="missing" || n!=="binary")session.who.raidMonitors.add("o_"+n+"_monitor");
      use("o_guard_monitor");
      use("o_meta_chest");
      assert.ok(!session.who.raidMonitors.has("o_guard_monitor"));
      const report=count=>send({type:"squad_alive",bundle:arena.bundle,type_index:row("boss.sq_boss").typeIndex,count});
      if (scenario === "missing") {
        // The boss dies in final stand before a positive squad report.
        const health = fraction => send({type:"actor_health",bundle:arena.bundle,
          type_index:row("boss.sq_boss__boss").typeIndex,fraction});
        health(0.04);
        advance(3);
        health(0);
        report(0);
        advance(23);
        assert.equal(done(),0,"allow time for the normal defeat report");
        advance(15);
      } else {
        report(1);
        advance(2);
        report(0);
        advance(10);
      }
      assert.ok(seen("o_guard_monitor"));
      assert.equal(session.hardWipeArmed,false,"Aksis reward area allows respawn");
      assert.ok(seen("o_laser_web[0]"));
      assert.equal(events.filter(e=>e.type==="hard_wipe_armed").at(-1)?.armed,false,"host receives disarm");
      assert.equal(events.flatMap(e=>e.changes??[]).filter(c=>c.kind==="hardWipeGlobals").at(-1)?.state.enabled,
        false,"client receives disarm");
      assert.equal(seen("o_laser_web[3]"),scenario==="missing");
      assert.equal(seen("o_meta_chest"),false);
      assert.equal(done(),scenario==="missing"?1:0);
      if(scenario==="timeout") advance(92);
      if(scenario==="open timeout"){
        use("o_guard_monitor");
        advance(2);
        assert.ok(seen("o_meta_chest"));
        advance(90);
      }
      if(["complete","fireteam","departure","rejoin"].includes(scenario)){
        const team = scenario !== "complete";
        if(team) send({type:"players",players:["0","1","2"].map(key=>({key,ready:true}))});
        send({type:"interaction",names:[],key:"0",at:[14,2,4]});
        advance(1);
        assert.ok(!seen("o_meta_chest"));
        send({type:"interaction",names:[],key:"0",at:[10,2,4]});
        advance(1);
        assert.ok(seen("o_meta_chest"));
        assert.equal(done(),0);
        use("o_meta_chest");
        use("o_meta_chest");
        advance(2);
        assert.deepEqual([...session.who.raidCacheUsers],["0"]);
        if(team){
          assert.equal(done(),0);
          const open = key=>send({type:"interaction",key,at:[24,3,4],names:[]});
          open("other");
          if (scenario==="rejoin") {
            const roster = keys => send({type:"players",players:keys.map(key=>({key,ready:true}))});
            roster(["0","2"]);
            open("1");
            advance(1);
            assert.deepEqual([...session.who.raidCacheUsers],["0"],"absent character cannot claim");
            roster(["0","1","2"]);
            send({type:"player_spawned",key:"1"});
            send({type:"player_died",key:"1"});
            open("1");
            roster(["0","2"]);
            roster(["2","1","0"]);
            send({type:"player_spawned",key:"1"});
            advance(1);
            assert.equal(session.who.raidMonitors.size,5);
            assert.deepEqual([...session.who.raidCacheUsers],["0"],"death did not count as a claim");
          }
          open("1");
          advance(1);
          assert.deepEqual([...session.who.raidCacheUsers],["0","1"]);
          assert.equal(done(),0);
          if(scenario==="rejoin"){
            send({type:"players",players:["0","2"].map(key=>({key,ready:true}))});
            send({type:"players",players:["2","0","1"].map(key=>({key,ready:true}))});
            send({type:"player_spawned",key:"1"});
            open("1");
          }
          if(scenario==="departure") send({type:"players",players:["0","1"].map(key=>({key,ready:true}))});
          else open("2");
          advance(2);
        }
      }
      assert.equal(done(),1);
      if (scenario==="departure" || scenario==="open timeout") {
        const before = [...session.who.raidCacheUsers];
        const key = scenario==="departure" ? "2" : "0";
        if (scenario==="departure") {
          send({type:"players",players:["0","1","2"].map(key=>({key,ready:true}))});
          send({type:"player_spawned",key});
        }
        send({type:"interaction",key,names:[row("o_meta_chest").nameHash]});
        send({type:"interaction",key,names:[],at:[24,3,4]});
        advance(1);
        assert.deepEqual([...session.who.raidCacheUsers],before,"claim after activity completion");
        assert.equal(done(),1);
      }
      const claims = events.filter(e=>e.type==="wrath_cache").map(e=>e.player);
      for (const event of events) sidecar.send(event);
      assert.deepEqual(wire.filter(e=>e.type==="wrath_cache").map(e=>e.player),scenario==="complete"?[]:claims);
      assert.deepEqual(claims,scenario==="complete"?["0"]:["fireteam","rejoin"].includes(scenario)?["0","1","2"]:scenario==="departure"?["0","1"]:[]);
      assert.deepEqual(session.assistList(),[]);
      assert.deepEqual(events.filter(m=>m.type==="log" && /thread .* failed/.test(m.text)),[]);
    });
  }
});

describe("Server Farm reports", { skip: skipReplay }, () => {
  const layout = {
    world: "raid_promise", build: "56578", monitors: { left:[1,1,0], right:[50,40,0], center:[10,20,3] },
    cells: [24,19,19,24].flatMap((size,section) => Array.from({length:size}, (_,i) => ({
      section, column:Math.floor(i/6), row:i%6, at:[10*i,30*section,5],
      name:"guard_caves_phase.o_cylinder["+([0,24,43,62][section]+i)+"]",
    }))),
  };
  for (const solve of [false, true, "local"]) it(solve === "local" ? "limits guest holds to the original solo operator" :
    solve ? "starts only on simultaneous occupancy" :
    "opens both air locks and permits skipping the puzzle", async t => {
    const old = process.env.D1_AH_SCRIPTS_DEVICE_ROWS;
    process.env.D1_AH_SCRIPTS_DEVICE_ROWS = "1";
    t.after(() => {
      if (old === undefined) delete process.env.D1_AH_SCRIPTS_DEVICE_ROWS;
      else process.env.D1_AH_SCRIPTS_DEVICE_ROWS = old;
    });
    const bs = await loadBullshcript();
    const bundles = readBundlesFile(bundlesFile);
    const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, FOLDER), bundles);
    const session = await ActivitySession.create({
      activity: "raid_promise", bs, bundles, scripts, phaseIndex: PHASES.indexOf("guard_caves_phase"),
      farmLayout:layout, farmRandom:() => 0.5, localFarmTeam:solve === "local",
      emit: () => undefined, incidents: IncidentTable.load(),
    });
    const bundle = bundles.bundles.find(b => b.rows.some(r => r.name === "guard_caves_phase.pm_air_lock_1"));
    const events = [];
    const send = msg => events.push(...session.handle(msg));
    const report = (name, type, args) => {
      const row = bundle.rows.find(r => r.name === name);
      assert.ok(row, name);
      send({ bundle: bundle.bundle, type_index: row.typeIndex, type, ...args });
    };
    let tick = 0;
    function advance(seconds) {
      for (let n = 0; n < seconds * session.tickHz; n++) send({ now: ++tick, type: "tick" });
    }
    send({ type: "start" });
    send({ type: "player_spawned", key: "0" });
    advance(10);
    const changes = () => events.flatMap(e => e.changes ?? []).filter(c => c.item.bundle === bundle.bundle);
    const enter = (name, count) => report("guard_caves_phase." + name, "player_monitor", { count });
    const pad = (i, count) => enter(`pm_puzzle_start[${i}]`, count);
    // Delivery retries of the same revision are a single device command.
    const commands = name => new Set(changes().filter(c => c.kind === "device" && c.state.position === 1 &&
      c.item.typeIndex === bundle.rows.find(r => r.name === "guard_caves_phase." + name).typeIndex).map(c => c.state.revision)).size;
    const finished = () => events.some(e => e.type === "phase" && e.name === "guard_phase");
    assert.equal(commands("d_air_lock_1"), 0);
    assert.equal(commands("d_air_lock_2"), 0);
    for (let i = 0; i < 4; i++) {
      pad(i, 1);
      advance(1);
      pad(i, 0);
    }
    advance(1);
    assert.equal(commands("d_server_farm_lights"), 0);
    if (solve) {
      for (const i of [3, 2, 0]) pad(i, 1);
      advance(2);
      assert.equal(commands("d_server_farm_lights"), 0);
      pad(1, 1);
      advance(2);
      pad(0, 0);
      pad(0, 1);
      advance(2);
      for (const name of ["d_server_farm_lights", "d_left_monitor", "d_right_monitor"]) {
        assert.equal(commands(name), 1, name);
      }
    }
    if (solve) {
      const farm = session.who.farm;
      assert.ok(farm?.armed);
      const players = ["0","1","2","3","4","5"].map(key => ({key,ready:true}));
      send({type:"players",players});
      const interact = (key, at) => send({type:"interaction",key,at,names:[]});
      interact("0", [30,20,1]);
      interact("7", layout.monitors.left);
      assert.equal(farm.target,undefined);
      interact("0", layout.monitors.left);
      assert.equal(farm.target.section,0);
      advance(16);
      assert.equal(farm.target,undefined);
      const screen = bundle.rows.find(r => r.name === "guard_caves_phase.o_right_monitor");
      send({type:"interaction",key:"0",names:[screen.nameHash]});
      const poses = Object.fromEntries(players.map(p => [p.key,[400,400,0]]));
      let sample = 0;
      const observe = () => {
        sample += .5;
        send({type:"farm_positions",sample,poses});
        advance(.5);
      };
      const opens = () => changes().some(c => c.kind === "device" && c.state.position === 1 &&
        c.item.typeIndex === bundle.rows.find(r => r.name === "d_puzzle_device_control").typeIndex);
      if (solve === "local") {
        const guest = "0100000000000bcb";
        const solo = players.slice(0,1);
        poses[guest] = [400,400,0];
        observe();
        poses[guest] = farm.target.at;
        for (let i=0;i<6;i++) observe();
        assert.equal(farm.accepted.size,0,"guest injected into multiplayer");
        for (const reason of ["swap","leave","join"]) {
          send({type:"players",players:solo});
          poses[guest] = [400,400,0];
          observe();
          poses[guest] = farm.target.at;
          if (reason === "swap") {
            observe();
            assert.equal(farm.candidate?.key,guest);
            send({type:"player_died",key:guest});
            send({type:"player_respawned",key:guest});
            const before = events.length;
            for (let i=0;i<6;i++) observe();
            assert.equal(farm.accepted.size,0);
            assert.equal(events.slice(before).filter(e => e.type === "log" &&
              e.text === "Server Farm reenter section 0").length,1);
            poses[guest] = [400,400,0];
            observe();
            poses[guest] = farm.target.at;
          }
          for (let i=0;i<6;i++) {
            send({type:"players",players:solo});
            observe();
          }
          assert.ok(farm.accepted.has(guest));
          if (reason === "swap") send({type:"players",players:players.slice(1,2)});
          if (reason === "leave") send({type:"player_left",key:"0"});
          if (reason === "join") send({type:"player_joined",key:"1"});
          assert.equal(farm.target,undefined,reason);
          if (reason === "join") {
            interact("0",layout.monitors.left);
            poses[guest] = [400,400,0];
            observe();
            poses[guest] = farm.target.at;
            for (let i=0;i<6;i++) observe();
            assert.equal(farm.accepted.size,0,"guest admitted before roster confirmation");
            advance(16);
          }
          send({type:"players",players:solo});
          advance(.5);
          interact("0",layout.monitors.left);
        }
        delete poses[guest];
        send({type:"players",players});
      }
      for (const reason of ["player_died","player_left","players","capture_gap"]) {
        observe();
        poses["1"] = farm.target.at;
        if (reason === "player_left") {
          observe();
          send({type:"player_left",key:"1"});
          send({type:"player_joined",key:"1"});
          const before = events.length;
          for (let i=0;i<6;i++) observe();
          assert.equal(farm.accepted.size,0);
          assert.equal(events.slice(before).filter(e => e.type === "log" &&
            e.text === "Server Farm reenter section 0").length,1);
          poses["1"] = [400,400,0];
          observe();
          poses["1"] = farm.target.at;
        }
        for (let i=0;i<6;i++) observe();
        assert.equal(farm.target.section,1);
        if (reason === "capture_gap") {
          sample += 2;
          observe();
        } else if (reason === "players") {
          send({type:"players",players:players.filter(p => p.key !== "1")});
          send({type:"players",players});
        } else {
          send({type:reason,key:"1"});
          send({type:reason === "player_died" ? "player_respawned" : "player_joined",key:"1"});
        }
        assert.equal(farm.target,undefined,"holder lost between frames: "+reason);
        assert.equal(opens(),false);
        advance(.5);
        poses["1"] = [400,400,0];
        interact("0",layout.monitors.left);
        assert.equal(farm.target.section,0);
      }
      for (let n=0;n<4;n++) {
        assert.equal(opens(),false);
        assert.equal(farm.target.section,n);
        observe();
        poses[n+1] = farm.target.at;
        for(let i=0;i<6;i++) observe();
      }
      assert.ok(opens());
      advance(1);
      const center = bundle.rows.find(r => r.name === "o_binary_monitor");
      const binary = bundle.rows.find(r => r.name === "d_binary_monitor");
      const activated = () => changes().some(c => c.kind === "device" &&
        c.item.typeIndex === binary.typeIndex && c.state.position === 1);
      assert.ok(changes().some(c => c.kind === "object" && c.item.typeIndex === center.typeIndex));
      assert.equal(activated(),false);
      interact("1",[12,20,3]);
      send({type:"interaction",key:"7",names:[center.nameHash]});
      advance(.5);
      assert.equal(activated(),false);
      interact("1",layout.monitors.center);
      assert.ok(farm.centerUsed,"center interaction rejected");
      assert.ok(session.who.raidMonitors.has("o_binary_monitor"));
      // sc_binary polls farm_used after the host records the interaction.
      // The published row can trail it by eleven ticks after a rejoin.
      for (let n=0;n<2*session.tickHz && !activated();n++) send({now:++tick,type:"tick"});
      assert.ok(activated(),"center device failed to light within two seconds");
    }
    for (const i of [1, 2, 3]) {
      assert.equal(finished(), false);
      enter("pm_air_lock_" + i, 1);
      enter("pm_air_lock_" + i, 0);
      advance(5);
      if (i <= 2) assert.equal(commands("d_air_lock_" + i), 1);
      if (i === 1) assert.equal(commands("d_air_lock_2"), 0);
    }
    assert.ok(finished());
    assert.deepEqual(session.assistList(), []);
    assert.deepEqual(events.filter(e => e.type === "log" && /thread .* failed/.test(e.text)), []);
  });
});
