// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The dialogue, sounds and music written from tools/strike-gen/sequences.tsv. The text checks run anywhere; the writer's plan
// and the replay need the private content export (D1_BUNDLES_DIR) and skip without it. Offline: the host's sequence rows in a
// script replay with synthetic assists. Nothing here says a line is heard in game.

import assert from "node:assert/strict";
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { bindCues, installNatives56578 } from "../src/natives56578.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { CLOSE, OPEN, applySequences, atTheEnd, lines, scoreCall, sequenceMeta, variantsOf } from "../tools/strike-gen/sequences.mjs";
import { fnv1 } from "../tools/strike-gen/h.mjs";

const SCRIPTS = fileURLToPath(new URL("../../../ps4/scripts/56578", import.meta.url));
const read = (f) => readFileSync(f, "utf8").replace(/\r/g, "");
const scriptsOf = (dir) => readdirSync(dir, { recursive: true }).map(String).filter((f) => /\.es[pu]?$/.test(f));
const list = lines();
const written = list.filter((l) => l.left_out === "-");
const callOf = (l) => (l.op.startsWith("mask:") ? `cue_mask(${l.op.slice(5)})` : `cue_${l.op}()`);
const escape = (s) => s.replace(/[()[\].]/g, "\\$&");
// strikes no recording exists of, and the recorded one each takes its music's moments from
const LIKE = { strike_oyster: "strike_vampire", strike_starfish: "cosmo_portal_1", strike_turtle_dlc03: "moon_portal_2" };
// the activities' own scores (rows of type 11), whose sections a cue enables: masks no recording has, but for the parts of a piece in LIKE
const isScore = (l) => l.recordings === "0" && l.op.startsWith("mask:") && !LIKE[l.world];
const scores = Map.groupBy(written.filter(isScore), (l) => l.world);
const maskOf = (l) => Number(l.op.slice(5));
const leafOf = (l) => l.row.split(".").at(-1).replace(/\[.*$/, "");

const blocks = (text) => [...text.matchAll(new RegExp(`^${OPEN.replace(/[()]/g, "\\$&")}\\n([\\s\\S]*?)^${CLOSE}$`, "gm"))].map((m) => m[1]);
const cues = new Map(); // world -> the text of its cue scripts
for (const world of new Set(list.map((l) => l.world))) {
  const dir = join(SCRIPTS, world, "es");
  if (existsSync(dir)) cues.set(world, scriptsOf(dir).flatMap((f) => blocks(read(join(dir, f)))).join("\n"));
}

describe("recorded sequences in the scripts", () => {
  it("every line of the list has its call in a cue of its world, or a reason", () => {
    assert.ok(written.length > 100, `${written.length} lines written`);
    assert.deepEqual(list.filter((l) => !l.left_out), []);
    const missing = written.filter((l) => {
      if (isScore(l)) return !cues.get(l.world)?.includes(scoreCall(l));
      return !new RegExp(`(?<![\\w])${escape(l.row.split(".").at(-1))}\\.${escape(callOf(l))}`).test(cues.get(l.world) ?? "");
    });
    assert.deepEqual(missing.map((l) => `${l.world} ${l.row} ${l.op}`), []);
  });

  it("every world with a cue still compiles", async () => {
    const bs = await loadBullshcript();
    // the patrols are for lab/script-runner, whose dialect has more than this one (tests/test_patrol_enemies.py runs them)
    const bad = [...cues.keys()].filter((w) => !/(^|_)patrols?(_|$)/.test(w)).flatMap((w) => [...ScriptSet.fromDir(bs.api, join(SCRIPTS, w)).errorsByPath].map(([f, e]) => `${w} ${f}: ${e[0]}`));
    assert.deepEqual(bad, []);
  });

  it("a cue only waits and plays: it orders nothing else and arms nothing", () => {
    const bad = [...cues].flatMap(([world, text]) => text.split("\n")
      .filter((l) => !/^(|@startup\(\)|script seq_cue_\d+\(\):|def seq_is_(up|done)\(\):| {4}return seq_(up|done)| {4}sleep_until\(.+\)| {4}sleep\([\d.]+\)| {4}[\w.[\]]+\.(cue_start\(\)|cue_stop\(\)|cue_mask\(\d+\))| {4}c_lifetime_script_utilities\.get_lifetime_sensor\(\)\.cue_music\("0x[0-9a-f]{8}", "[\w.]+", "0x[0-9a-f]+"\))$/.test(l))
      .map((l) => `${world}: ${l}`));
    assert.deepEqual(bad, []);
  });

  it("an order that names a position is one our scripts give that row", () => {
    const named = list.filter((l) => l.event === "order" && l.event_row.includes("@"));
    assert.ok(named.length > 1);
    for (const l of named) assert.ok(cues.get(l.world).includes(`${l.event_row.replace("@", ".get_device_position() == ")})`), l.event_row);
  });

  it("each step has its own delay: a cue waits, then plays, and waits no more", () => {
    const bad = [...cues].flatMap(([world, text]) => [...text.matchAll(/^script (seq_cue_\d+)\(\):\n((?: {4}.*\n?)+)/gm)]
      .filter(([, , body]) => /\.(?:cue_)?(?:start|stop|mask)\(.*\n(?: {4}.*\n)*? {4}sleep/.test(body))
      .map(([, name]) => `${world} ${name}`));
    assert.deepEqual(bad, []);
  });

  it("a strike with no recording has its music at the moments of the strike it is like", () => {
    const moment = (l) => [l.row, l.op, l.event, l.event_row.replace(/^[0-9a-f]{8}:/, "")].join(" ");
    for (const [world, model] of Object.entries(LIKE)) {
      const [ours, theirs] = [world, model].map((w) => list.filter((l) => l.world === w));
      assert.ok(ours.length > 0, world);
      assert.deepEqual(ours.filter((l) => l.recordings !== "0").map((l) => `${l.world} ${l.row} ${l.op}`), [], "it has no recording");
      const known = new Set(theirs.map(moment));
      // cosmo_portal_1's end piece came right after its last objective; in the other strikes one of that name starts with the results
      if (world === "strike_starfish") known.add("seq_music_ascent start lifetime6 lifetime");
      assert.deepEqual(ours.map(moment).filter((m) => !known.has(m)), [], `${world}, as ${model}`);
    }
  });

  it("a line no recording has is a stop of ours, for a piece whose recorded stop is in the list too, or for a row of several remarks", () => {
    const ours = list.filter((l) => l.recordings === "0" && !isScore(l) && !LIKE[l.world]);
    const same = (l, r) => r.world === l.world && r.bundle === l.bundle && r.row === l.row;
    // a wave's roar or alarm (waves_announced.test.mjs): the recordings show no stop, ours is 7 s after the start
    const waves = ours.filter((l) => list.some((r) => same(l, r) && r.op === "start" && r.event === l.event && r.event_row === l.event_row && Math.round((l.delay - r.delay) * 10) === 70));
    // the game says one of the remarks: the stop follows the event of the start, once the longest could have ended
    const remarks = ours.filter((l) => !waves.includes(l) && list.some((r) => same(l, r) && r.op === "start" && r.event === l.event && r.event_row === l.event_row && Number(l.delay) - Number(r.delay) > 2));
    assert.deepEqual(remarks.map((l) => l.row), ["mix_kng_030_040_60", "mix_kng_030_080_100", "seq_hss_ovr_040_30", "seq_hss_pan_040_20"]);
    const pieces = ours.filter((l) => !remarks.includes(l) && !waves.includes(l) && !(l.op === "start" && waves.some((w) => same(l, w) && w.event_row === l.event_row))
      // the ogre's announce has a length, so our start of it needs no stop
      && !(l.op === "start" && l.row === "seq_ogre_announce"));
    assert.ok(pieces.length > 3, `${pieces.length} stops of ours`);
    assert.deepEqual(pieces.filter((l) => l.op !== "stop" || !list.some((r) => same(l, r) && r.op === "stop" && r.recordings !== "0"))
      .map((l) => `${l.world} ${l.row} ${l.op}`), []);
  });

  it("no line is played twice: no script names a cued row outside its cue", () => {
    const bad = [];
    for (const world of cues.keys()) {
      const dir = join(SCRIPTS, world, "es");
      const named = new Set();
      for (const f of scriptsOf(dir)) {
        const rest = read(join(dir, f)).replace(new RegExp(`^${escape(OPEN)}\\n[\\s\\S]*?^${escape(CLOSE)}$`, "gm"), "");
        for (const line of rest.split("\n")) {
          if (/^(sequence|static_array<sequence\b|dynamic_array<sequence\b)/.test(line)) continue;
          for (const [word] of line.split("#")[0].matchAll(/\b[A-Za-z_]\w*/g)) named.add(word);
        }
      }
      bad.push(...written.filter((l) => l.world === world && named.has(leafOf(l))).map((l) => `${world} ${l.row} ${l.op}`));
    }
    assert.deepEqual(bad, []);
  });

  it("a score begins with its first section, and each line adds to the ones before", () => {
    assert.ok(scores.size > 15, `${scores.size} scores`);
    for (const [world, own] of scores) {
      const masks = own.map(maskOf);
      assert.equal(new Set(own.map((l) => `${l.bundle} ${l.row}`)).size, 1, `${world} has one score, so there are never two at once`);
      assert.ok(masks[0] & 1, `${world} begins with the first`);
      for (let i = 1; i < masks.length; i++) assert.equal(masks[i] & masks[i - 1], masks[i - 1], `${world} ${masks[i]} after ${masks[i - 1]}`);
    }
    assert.deepEqual(written.filter((l) => scores.has(l.world) && !isScore(l) && /music|score/.test(l.row)).map((l) => `${l.world} ${l.row}`), [], "no other music beside a score");
  });

  it("a cue that hangs on several places of a script waits for each of them, in any order", () => {
    const several = written.filter((l) => l.event === "at" && l.event_row.includes(" & "));
    assert.ok(several.length > 3);
    for (const l of several) {
      const waits = l.event_row.split(" & ").map((one) => `    sleep_until(seq_at_${fnv1(one).toString(16)})\n`).join("");
      assert.ok(cues.get(l.world).includes(`${waits}    ${scoreCall(l)}`), `${l.world} ${l.op} ${l.event_row}`);
    }
  });

  it("music that starts at a part is given the part first, in the same cue", () => {
    const parts = written.filter((l) => l.event === "with_start");
    assert.ok(parts.length > 3, `${parts.length} pieces start at a part`);
    assert.deepEqual(parts.filter((l) => {
      const leaf = escape(l.row.split(".").at(-1));
      return !new RegExp(`${leaf}\\.cue_mask\\(${l.op.slice(5)}\\)\\n {4}[\\w.]*${leaf}\\.cue_start\\(\\)`).test(cues.get(l.world));
    }).map((l) => `${l.world} ${l.row}`), []);
  });
});

// A replay of one world: the plays and stops of its sequence rows as [name, "play"|"stop", part, script seconds, wiped]. `parts` is each part a
// playing row has been given, as [name, part, script seconds]; `at` sends the client's message at that script second.
async function replay(world, { seconds, wipeAt, assist = true, kinds = ["squad", "trigger", "interactable", "cinematic", "ready"], script = () => undefined, scripts = SCRIPTS, phaseIndex = 0, at = [], untilDone = false }) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world, process.env));
  const synth = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(scripts, world)), bundles);
  const session = await ActivitySession.create({
    activity: world,
    assist: assist ? { kinds: new Set(kinds), seconds: 10 } : undefined,
    bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts: synth.scripts,
  });
  const rows = new Map(); // "bundle:typeIndex" -> row
  const all = [];
  for (const b of bundles.bundles ?? bundles) {
    for (const r of b.rows ?? []) {
      all.push({ ...r, bundle: b.bundle });
      if (r.typeId === 5) rows.set(`${b.bundle}:${r.typeIndex}`, r);
    }
  }
  const seen = [];
  const sections = []; // of a score: [mask, script seconds]
  const parts = [];
  const ends = []; // of the activity: [5 results or 6 over, script seconds]
  const playing = new Map(); // row -> the playing id: a part change keeps it
  let wiped = false;
  let tick = 0;
  let completeAt;
  const send = (message) => {
    for (const m of session.handle(message)) {
      if (m.type === "activity_complete") completeAt ??= tick / session.tickHz;
      if (m.type !== "rows") continue;
      for (const c of m.changes) {
        if (c.kind === "lifetime" && c.state.state >= 5) ends.push([c.state.state, tick / session.tickHz]);
        if (c.kind === "music") sections.push([c.state.sections, tick / session.tickHz]);
        if (c.kind !== "sequence") continue;
        const key = `${c.item.bundle}:${c.item.typeIndex}`;
        const id = c.state.playing?.id;
        const what = id === undefined ? (playing.has(key) ? "stop" : undefined) : playing.get(key) === id ? undefined : "play";
        if (what) seen.push([rows.get(key)?.name, what, c.state.pairs?.[0]?.name, tick / session.tickHz, wiped]);
        if (id === undefined) playing.delete(key);
        else {
          playing.set(key, id);
          const part = c.state.pairs?.[0]?.name;
          const name = rows.get(key)?.name;
          if (part !== undefined && parts.findLast((p) => p[0] === name)?.[1] !== part) parts.push([name, part, tick / session.tickHz]);
        }
      }
    }
  };
  send({ type: "start" });
  send({ key: "0", type: "player_spawned" });
  for (tick = 1; tick <= seconds * session.tickHz && !(untilDone && completeAt); tick++) {
    if (wipeAt && tick === Math.round(wipeAt * session.tickHz)) {
      wiped = true;
      playing.clear();
      send({ type: "hard_wipe" });
    }
    script({ tick, hz: session.tickHz, send, rows: all });
    for (const [second, message] of at) if (tick === Math.round(second * session.tickHz)) send(message);
    send({ now: tick, type: "tick" });
  }
  return { seen, rows, sections, parts, ends, completeAt, plays: (name) => seen.filter((s) => s[0] === name && s[1] === "play") };
}

const world = "act_mars_m01_valley";
const skip = bundlesPathFor(world, process.env) ? false : "no content export (set D1_BUNDLES_DIR)";
if (skip) console.log(`# skipped: ${skip}`);

describe("the recorded sequences writer on the content export", { skip }, () => {
  it("writes every unreasoned line, and writing again changes nothing", () => {
    const copy = mkdtempSync(join(tmpdir(), "sequences-"));
    try {
      cpSync(SCRIPTS, copy, { recursive: true });
      const why = applySequences(copy);
      assert.deepEqual([...why].filter(([l, w]) => (l.left_out === "-") !== (w === "")).map(([l, w]) => `${l.world} ${l.row} ${l.op}: ${l.left_out} / ${w}`), []);
      assert.deepEqual(scriptsOf(SCRIPTS).filter((f) => !existsSync(join(copy, f)) || read(join(SCRIPTS, f)) !== read(join(copy, f))), []);
      assert.equal(scriptsOf(copy).length, scriptsOf(SCRIPTS).length);
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  });

  it("starts a looping piece only with a stop that does not hang on a squad, or at the mission's end", () => {
    const meta = new Map();
    const loops = written.filter((l) => l.op === "start" && !atTheEnd(variantsOf(SCRIPTS, l.world), l)).filter((l) => {
      if (!meta.has(l.world)) meta.set(l.world, sequenceMeta(process.env.D1_BUNDLES_DIR, l.world));
      return meta.get(l.world).get(`${parseInt(l.bundle, 16)}:${l.row}`)?.sequenceDurationSeconds === 0;
    });
    assert.ok(loops.length > 3, `${loops.length} loops`);
    assert.deepEqual(loops.filter((l) => !written.some((s) => s.op === "stop" && s.world === l.world && s.row === l.row
      // a stop on a squad is sure only when the start hangs on the same one
      && (!["fallen", "placed"].includes(s.event) || (s.event === l.event && s.event_row === l.event_row))))
      .map((l) => `${l.world} ${l.row}`), []);
  });

  it("replay: The Dark Beyond's lines on the way to the gate are off before the film (#1991)", async () => {
    const { seen, plays } = await replay("act_moon_m1_launchtubes", { seconds: 200, phaseIndex: 3 });
    const wave = plays("phase_door_launchtubes.seq_wave_announce")[0]?.[3]; // four seconds into the phase after the film
    assert.ok(wave, "the phase after the film is reached");
    for (const line of ["seq_d_o2_s06", "seq_d_o2_s07", "seq_d_o2_s08"]) {
      assert.equal(plays(line).length, 1, line);
      const stop = seen.find((s) => s[0] === line && s[1] === "stop")?.[3];
      assert.ok(stop > plays(line)[0][3] && stop < wave - 5, `${line} stops at ${stop}, the wave is announced at ${wave}`);
    }
  });

  it("replay: cues on the start, on an objective, on a fallen squad, a chain", async () => {
    const { seen, rows } = await replay(world, { seconds: 900, wipeAt: 100 });
    const first = (name, what = "play") => seen.find((s) => s[0] === name && s[1] === what);
    for (const name of ["seq_music_intro", "seq_dialog_plains_intro", "seq_dialog_plains_dunes", "seq_dialog_plains_base_arrive"]) assert.ok(first(name), `${name} plays`);
    const intro = first("seq_dialog_plains_intro");
    const duration = [...rows.values()].find((r) => r.name === "seq_dialog_plains_intro").sequenceDurationSeconds;
    assert.ok(first("seq_dialog_plains_dunes")[3] >= intro[3] + duration, "the second line waits for the first one's end");
    // finished before the wipe: not said again when the phase is built again
    assert.deepEqual(seen.filter((s) => s[4] && s[0] === "seq_dialog_plains_intro" && s[1] === "play"), []);
  });

  for (const [name, phaseIndex, row] of [
    ["act_mars_m03_penthouse", 1, "seq_d_downtown_travel_s01"],
    ["act_mars_m03_penthouse", 1, "seq_d_downtown_travel_s02"],
    ["act_mars_m03_penthouse", 4, "seq_d_atrium_to_penthouse_s01"],
    ["act_mars_m06_subway", 1, "seq_d_bg_travel_s01"],
    ["act_mars_m06_subway", 3, "seq_d_lobby_dark_s01"],
    ["act_mars_m06_subway", 5, "seq_d_bg_to_transit_s01"],
  ]) {
    it(`replay: a held line is started on the way to its objective, not once it is done (${name} ${row})`, async () => {
      // the client holds each back until a player is in its place, and the party is there before the objective is done
      const { seen, plays } = await replay(name, {
        seconds: 60, phaseIndex,
        // seq_d_bg_travel_s01 is stopped by the client's report that the console was used, which the assist does not send
        script: ({ tick, hz, send, rows }) => {
          const used = rows.find((r) => r.name === "pf_placement_m06_interact._object");
          if (used && tick === 12 * hz) send({ type: "interactable", bundle: used.bundle, type_index: used.typeIndex, used: true, used_stamp: 1 });
        },
      });
      const stops = seen.filter((s) => s[0] === row && s[1] === "stop").map((s) => s[3]);
      assert.equal(plays(row).length, 1, "started once");
      assert.equal(stops.length, 1, "stopped once, when the objective is done");
      // the synthetic player takes some 10 s to get there
      assert.ok(plays(row)[0][3] <= stops[0] - 5, `started at ${plays(row)[0][3]}, stopped at ${stops[0]}`);
    });
  }

  it("replay: Tenebrous Tunnels' line at the way into the catacombs is started as the chase begins, not after it", async () => {
    const { plays } = await replay("quest_apollo", { seconds: 20, phaseIndex: 4, assist: false });
    assert.equal(plays("dialog_40_10_sequence").length, 1); // nobody falls here, so the chase is not done
  });

  it("replay: A Rising Tide's climax music still starts as the goto to the subway is done", async () => {
    const { seen, plays } = await replay("act_mars_m06_subway", { seconds: 60, phaseIndex: 5 });
    const stop = seen.find((s) => s[0] === "seq_d_bg_to_transit_s01" && s[1] === "stop")[3]; // 0.9 s after the goto, the music 0.7 s
    assert.equal(plays("seq_m_climax_s01").length, 1);
    assert.ok(Math.abs(plays("seq_m_climax_s01")[0][3] - (stop - 0.2)) < 0.15, `music at ${plays("seq_m_climax_s01")[0][3]}, the line's stop at ${stop}`);
  });

  it("replay: what closes a strike plays once it is complete", async () => {
    for (const [name, phaseIndex, closing] of [
      ["cosmo_portal_1", 7, ["s01_x125", "s01_x130"]],
      ["moon_portal_2", 5, ["mns01_040_030_trigger._dialog_sequence", "seq_music_ascent"]],
    ]) {
      const { plays, completeAt } = await replay(name, { seconds: 60, phaseIndex });
      assert.ok(completeAt > 0, `${name} completes`);
      for (const row of closing) {
        assert.equal(plays(row).length, 1, `${name} ${row}`);
        assert.ok(plays(row)[0][3] >= completeAt && plays(row)[0][3] < completeAt + 10, `${name} ${row} at ${plays(row)[0][3]}, complete at ${completeAt}`);
      }
    }
  });

  // the client holds each back until a player is in its place, and that place is on the way to where the objective ends
  for (const [world, phaseIndex, names] of [
    ["mission_elevator", 0, ["cdm_ele_010_020_dialogue_sequence"]],
    ["mission_elevator", 2, ["010_132", "010_134", "020_010", "020_015"].map((n) => `cdm_ele_${n}_dialogue_sequence`)],
    ["act_moon_m4_uppercitadel", 1, ["seq_d_hellmouth_travel_s01"]],
    ["act_moon_m4_uppercitadel", 2, ["seq_d_hellmouth_to_upperc_s01"]],
    ["act_mars_m05_warbase", 2, ["seq_d_o1_s06", "seq_d_o1_s07"]],
    ["act_cosmo_m6_rasputin", 0, ["seq_dialog_delta_intro", "seq_dialog_delta_sea_transition"]],
    ["mission_microwave", 0, ["dialog_20_20_sequence"]],
    ["act_venus_m05_vault", 2, ["seq_vn05_020_s010"]],
  ]) {
    it(`replay: ${world}, ${names.join(", ")} started on the way, not at its end`, async () => {
      // nobody arrives and nothing is used here, so the objective stays up
      const { plays } = await replay(world, { seconds: 20, phaseIndex, kinds: ["ready"] });
      for (const name of names) assert.equal(plays(name).length, 1, name);
    });
  }

  it("replay: The Archive's computer greets the party at its own trigger, before the vault core is used, and the Ghost answers it", async () => {
    const enter = ({ tick, hz, send, rows }) => {
      const at = rows.find((r) => r.name === "pt_vn05_020_s020");
      if (tick === 40 * hz) send({ type: "trigger", bundle: at.bundle, type_index: at.typeIndex });
    };
    const { plays } = await replay("act_venus_m05_vault", { seconds: 60, phaseIndex: 2, kinds: ["ready"], script: enter });
    const [greets, answers, core] = ["seq_vn05_020_s020", "seq_vn05_020_s030", "seq_vn05_020_s040"].map((n) => plays(n).map((s) => s[3]));
    assert.deepEqual([greets.length, answers.length, core.length], [1, 1, 0]);
    assert.ok(greets[0] >= 40 && greets[0] < 41, `greets at ${greets[0]} s`);
    assert.ok(answers[0] > greets[0] + 7.8, `answers at ${answers[0]} s, after its 7.8 s`);
  });

  it("replay: Sword of Crota's line at the henge is said as its fight begins, before the line of its second half", async () => {
    const { plays, seen } = await replay("act_moon_m4_uppercitadel", { seconds: 120, phaseIndex: 1 });
    const [first, second] = ["seq_d_hellmouth_henge_s01", "seq_d_hellmouth_henge_s02"].map((n) => plays(n));
    assert.deepEqual([first.length, second.length], [1, 1]);
    assert.ok(first[0][3] < second[0][3], `${first[0][3]} s, then ${second[0][3]} s`);
    const stop = seen.find((s) => s[0] === "seq_d_hellmouth_henge_s01" && s[1] === "stop")?.[3];
    assert.ok(stop > first[0][3] + 2.9, `stopped at ${stop} s, after its 2.9 s`);
  });

  it("replay: a line follows an objective whose row names no phase, and one the mission ends with done()", async () => {
    for (const [name, phaseIndex, row] of [
      ["mission_paradox", 5, "dialog_110_sequence"],
      ["quest_bonzo_dlc01", 1, "seq_bonzo_dialog_kill_knight"],
    ]) {
      const { plays, completeAt } = await replay(name, { seconds: 400, phaseIndex });
      assert.equal(plays(row).length, 1, `${name} ${row}`);
      assert.ok(completeAt === undefined || plays(row)[0][3] <= completeAt + 1, `${name} ${row} at ${plays(row)[0][3]}, complete at ${completeAt}`);
    }
  });

  it("replay: Ishtar Collective's lines for the way through the Waking Ruins are started on the way, not on arrival", async () => {
    // the client holds each back until a player is in its volume, and both volumes end before Southern Tides (#2059)
    const { seen, plays } = await replay("act_venus_m02_southern_tides", { seconds: 120 });
    const arrival = seen.filter(([name, what]) => name === "seq_vn02_010_s040" && what === "stop").map((s) => s[3]);
    assert.equal(arrival.length, 1, "stopped once, when the goto is done");
    for (const row of ["seq_vn02_010_s040", "seq_vn02_020_s010"]) {
      assert.equal(plays(row).length, 1, row);
      // the synthetic player takes 10 s to arrive
      assert.ok(plays(row)[0][3] <= arrival[0] - 9, `${row} at ${plays(row)[0][3]}, arrival at ${arrival[0]}`);
      assert.deepEqual(seen.filter((s) => s[0] === row && s[1] === "stop").map((s) => s[3]), arrival, `${row} is stopped on arrival`);
    }
  });

  it("replay: a line follows a Ghost's scan, not the moment the scan is offered", async () => {
    for (const [name, phaseIndex, link, line] of [
      ["mission_omen", 1, "gl_cabal_terminal", "_seq_scan_cabal_terminal"],
      ["mission_paradox", 6, "pit_scan_phase.remains_ghost_link", "dialog_130_sequence"],
    ]) {
      const scanAt = 200;
      const { plays, seen } = await replay(name, {
        // no assist for what is used: it would do the scan itself
        seconds: scanAt + 20, phaseIndex, kinds: ["squad", "trigger", "ready"],
        script: ({ tick, hz, send, rows }) => {
          const row = rows.find((r) => r.name === link);
          if (tick === scanAt * hz) send({ type: "ghost_scan", bundle: row.bundle, type_index: row.typeIndex, done: true, epoch: 1 });
        },
      });
      assert.equal(plays(line).length, 1, `${name} ${line}`);
      assert.ok(plays(line)[0][3] >= scanAt && plays(line)[0][3] < scanAt + 2, `${name} ${line} at ${plays(line)[0][3]}`);
      // nothing else is said over it, and nothing cuts it, for the 20 s this runs on
      assert.deepEqual(seen.filter((s) => s[3] >= scanAt && !(s[0] === line && s[1] === "play")).map((s) => `${s[0]} ${s[1]}`), [], name);
    }
  });

  it("replay: Enemy of My Enemy's line on the way into the ship is said there, not over the terminal's", async () => {
    // nobody scans the terminal here: the mission stays at it
    const { plays } = await replay("mission_omen", { seconds: 200, kinds: ["squad", "trigger", "ready"] });
    assert.equal(plays("_seq_enter_cabal_ship").length, 1);
    assert.equal(plays("_seq_scan_cabal_terminal").length, 0);
  });

  it("replay: The Coming War's line at the end of the stronghold is started on the way there, and nothing cuts it", async () => {
    const { seen } = await replay("mission_darksnow", { seconds: 120, phaseIndex: 1 });
    const line = seen.filter((s) => s[0] === "phm_dks_990_050_dialogue_sequence");
    assert.deepEqual(line.map((s) => s[1]), ["play"]);
    // the goto ends 10 s after it comes up here, and its class waits 3 s more
    const next = seen.find((s) => s[0] === "phm_dks_990_070_dialogue_sequence" && s[1] === "play");
    assert.ok(next && line[0][3] + 10 < next[3], `${line[0][3]} s, the next step's lines at ${next?.[3]} s`);
  });

  it("replay: after a wipe a line already said is not said again", async () => {
    // the wipe falls while the cues of the first phase are still coming: this line was said 6 s before it
    const { plays } = await replay("act_moon_m3_lowercitadel", { seconds: 200, wipeAt: 70 });
    assert.deepEqual(plays("seq_d_o2_s01").map((s) => s[4]), [false]);
  });

  it("replay: The Coming War's lines on the way to the reveal are off before its fight, and none is cut", async () => {
    const { seen, rows, plays } = await replay("mission_darksnow", { seconds: 200, phaseIndex: 2 });
    const fight = plays("phm_dks_990_140_dialogue_sequence")[0]?.[3]; // once the fight is over
    assert.ok(fight, "the fight is over");
    for (const [line, more] of [["070", 0], ["090", 0], ["100", 3.4]]) {
      const name = `phm_dks_990_${line}_dialogue_sequence`;
      const length = [...rows.values()].find((r) => r.name === name).sequenceDurationSeconds;
      assert.ok(more === 0 || more >= length, `${name} is ${length} s long`);
      assert.equal(plays(name).length, 1, name);
      const stop = seen.find((s) => s[0] === name && s[1] === "stop")?.[3];
      assert.ok(stop >= plays(name)[0][3] + length && stop < fight, `${name} stops at ${stop}, the fight is over at ${fight}`);
    }
  });

  it("replay: a line one of our own scripts starts is played once", async () => {
    const { plays } = await replay("act_venus_m01_engineering", { seconds: 130 });
    assert.equal(plays("md_vn01_010_90").length, 1);
  });

  it("replay: Siege of the Warmind's lines come with the light each was recorded with, one before the fight and one after it", async () => {
    const { plays, completeAt } = await replay("act_cosmo_m6_rasputin", { seconds: 1500, phaseIndex: 2 });
    const [controls, outro] = ["seq_dialog_rasputin_activate_controls", "seq_dialog_rasputin_outro"].map((n) => plays(n));
    assert.deepEqual([controls.length, outro.length], [1, 1]);
    assert.ok(controls[0][3] < 15, `${controls[0][3]} s`);
    // the light goes to 1 as the kill objective ends, some seconds before the mission does
    assert.ok(outro[0][3] > controls[0][3] + 7 && Math.abs(outro[0][3] - completeAt) < 30, `${outro[0][3]} s, the end at ${completeAt} s`);
  });

  it("replay: Siege of the Warmind's line about Omnigul's screams is said as she comes", async () => {
    const world = "act_cosmo_m6_rasputin";
    const comes = ({ tick, hz, send, rows }) => {
      if (tick !== 20 * hz) return;
      const her = rows.find((r) => r.name === "sq_omnigul");
      send({ type: "squad_alive", bundle: her.bundle, type_index: her.typeIndex, count: 1 });
    };
    const said = (await replay(world, { seconds: 40, phaseIndex: 2, script: comes })).plays("seq_dialog_rasputin_hive");
    assert.equal(said.length, 1);
    assert.ok(said[0][3] >= 22.2 && said[0][3] < 23, `${said[0][3]} s, she stands at 20 s`);
    assert.equal((await replay(world, { seconds: 40, phaseIndex: 2 })).plays("seq_dialog_rasputin_hive").length, 0, "nobody has seen her");
  });

  it("replay: Lost to Light's line aboard the Ketch is said once the party is aboard", async () => {
    const ketch = ({ tick, hz, send }) => { if (tick === 20 * hz) send({ type: "active_bundles", bundles: [0x96e58c53] }); };
    const { plays } = await replay("mission_deja", { seconds: 80, phaseIndex: 9, kinds: ["ready"], script: ketch });
    assert.equal(plays("dialog_170_sequence").length, 1);
    assert.ok(plays("dialog_170_sequence")[0][3] > 20);
    assert.equal((await replay("mission_deja", { seconds: 80, phaseIndex: 9, kinds: ["ready"] })).plays("dialog_170_sequence").length, 0, "nobody aboard");
  });

  it("replay: The Dark Within's line in the upper dome waits for its own trigger", async () => {
    const world = "act_cosmo_m1_dome_a";
    const cross = ({ tick, hz, send, rows }) => {
      if (tick !== 20 * hz) return;
      const at = rows.find((r) => r.name === "pt_d_o3_s016_start");
      send({ type: "trigger", bundle: at.bundle, type_index: at.typeIndex });
    };
    const { plays } = await replay(world, { seconds: 30, phaseIndex: 1, kinds: ["ready"], script: cross });
    assert.equal(plays("seq_d_o3_s016").length, 1);
    assert.ok(plays("seq_d_o3_s016")[0][3] >= 20);
    assert.equal((await replay(world, { seconds: 30, phaseIndex: 1, kinds: ["ready"] })).plays("seq_d_o3_s016").length, 0, "nobody crosses it");
  });

  it("replay: Cayde's Stash is over at once after its last line (7 s)", async () => {
    const { ends, seen } = await replay("mission_elevator", { seconds: 900 });
    const line = seen.findLast((x) => x[0] === "cdm_ele_010_180_dialogue_sequence");
    assert.deepEqual(ends.map((e) => e[0]), [5, 6]);
    assert.ok(ends[1][1] - ends[0][1] < 1 && ends[0][1] >= line[3] + 7, JSON.stringify([ends, line]));
  });

  it("replay: Cayde's Stash gives its score its sections, the last two with the boss, and takes none back after a wipe", async () => {
    const { sections, completeAt } = await replay("mission_elevator", { seconds: 900 });
    assert.ok(completeAt, "the mission completes");
    assert.deepEqual(sections.map((s) => s[0]), [0x7f, 0xff, 0x1ff]);
    assert.ok(sections[0][1] < 10 && sections[1][1] < sections[2][1] && sections[2][1] <= completeAt, JSON.stringify(sections));
    // at the boss from the start: his section comes after the first ones, and a wipe there sends nothing again
    const boss = await replay("mission_elevator", { seconds: 60, phaseIndex: 3, kinds: ["ready"], wipeAt: 30 });
    assert.deepEqual(boss.sections.map((s) => s[0]), [0x7f, 0xff]);
  });

  it("a score is a row of type 11 in a bundle every area of its activity has", () => {
    for (const [world, own] of scores) {
      const { bundles, slices } = JSON.parse(readFileSync(bundlesPathFor(world, process.env), "utf8"));
      const bundle = parseInt(own[0].bundle, 16);
      assert.equal(bundles.find((b) => b.bundle >>> 0 === bundle)?.rows.find((r) => r.name === own[0].row)?.typeId, 11, world);
      assert.deepEqual(slices.filter((s) => !s.bundles.some((b) => b >>> 0 === bundle)).map((s) => s.slice_set), [], `${world}: the client ends a score with its row`);
    }
  });

  // Every line of a score, in the list's order, but for what a replay cannot show: the masks named here.
  const NOT_IN_A_REPLAY = {
    mission_deja: [1107935], // bonus_complete: only the way over the Ketch has it
    mission_touchdown: [3, 7], // the assist scans the three nodes at once: dreadnaught_nodes.test.mjs takes them one by one
    quest_apollo: [63], // subway_fight_over: the assist is in the catacombs as the fight ends
  };
  // the raid's fights need what a party does: raid_promise.test.mjs plays them and looks at its score
  for (const world of [...scores.keys()].filter((w) => w !== "raid_promise")) {
    it(`replay: the score of ${world} gets every section in order, none twice and none again after a wipe`, async () => {
      const expected = [...new Set(scores.get(world).map(maskOf))].filter((m) => !NOT_IN_A_REPLAY[world]?.includes(m));
      const { sections, completeAt } = await replay(world, { seconds: 1500, untilDone: true });
      assert.deepEqual(sections.map((s) => s[0]), expected);
      assert.ok(sections[0][1] < 20 && sections.at(-1)[1] <= completeAt, `${sections.map((s) => s[1])}, the end at ${completeAt} s`);
      const wipeAt = ((sections.at(-2)?.[1] ?? completeAt) + sections.at(-1)[1]) / 2;    // a score of one section: after it
      const again = await replay(world, { seconds: 1500, untilDone: true, wipeAt });
      assert.ok(again.completeAt, "and the activity still ends");
      assert.deepEqual(again.sections.map((s) => s[0]), expected);
    });
  }

  it("replay: a start at a later phase has the sections of the places still ahead", async () => {
    const first = async (name, phaseIndex) => (await replay(name, { seconds: 20, phaseIndex, kinds: ["ready"] })).sections.at(-1)?.[0];
    assert.equal(await first("mission_darksnow", 4), 447, "the hallway and the airfield of The Coming War");
    assert.equal(await first("mission_touchdown", 3), 127, "the way to the breach");
    assert.equal(await first("mission_deja", 5), 17631, "the third door and the way up");
    assert.equal(await first("strike_oath", 4), 119, "the nodes in the silo");
    assert.equal(await first("raid_promise", 5), 943, "the Siege Engine from its checkpoint");
    assert.equal(await first("raid_promise", 8), 257967, "the bridge and the drop to Aksis");
  });

  it("a score's sections are only added, and nothing starts it again once it has ended", async () => {
    const bs = await loadBullshcript();
    const score = { bundle: 7, rows: [{ name: "music", typeId: 11, typeIndex: 31 }] };
    const sent = [];
    const runtime = { journal: { noteRestored() {} }, writer: { set: (row, change) => sent.push([row.typeIndex, change.state.sections]) }, start() {}, scheduler: {} };
    installNatives56578(bs);
    bindCues(runtime, [score]);
    const cue = (...args) => bs.nativeRegistry.lookup("cue_music")({ writer: runtime.writer }, args, "cue_music");
    for (const mask of ["0x3", "0x1", "0x3", "0x4", "0x0", "0x7"]) cue("0x7", "music", mask);
    cue("0x7", "no_such_row", "0x1");
    assert.deepEqual(sent, [[31, 3], [31, 7], [31, 0]]);
  });

  // the party walks through the strike: the launch tubes, the throne, the moon bay
  const areas = (world, walk) => {
    const { slices } = readBundlesFile(bundlesPathFor(world, process.env));
    return walk.map(([second, set]) => [second, { type: "active_bundles", bundles: slices.find((s) => s.slice_set === set).bundles }]);
  };
  for (const [world, bay, walk] of [
    ["strike_vampire", 0x9f24395b, [[1, 24], [100, 64], [125, 56]]],
    ["strike_oyster", 0xf35bc347, [[1, 24], [35, 64], [60, 56]]],
  ]) {
    it(`replay: The Shadow Thief's music (${world}) brings in one part after the other and stops with Taniks, then the end piece plays`, async () => {
      const { seen, parts, plays, completeAt } = await replay(world, { seconds: 600, at: areas(world, walk) });
      assert.ok(completeAt, "the strike completes");
      assert.deepEqual(parts.filter((p) => p[0] === "music_cue1").map((p) => p[1]), [1, 3, 31, 63, 127, 255, 511, 1023, 2047]);
      const music = seen.filter((s) => /^music_/.test(s[0]));
      assert.deepEqual(music.map((s) => `${s[0]} ${s[1]}`), ["music_cue1 play", "music_intro play", "music_cue1 stop", "music_outro play"]);
      assert.ok(music[2][3] <= completeAt && music[3][3] >= completeAt, `stops at ${music[2][3]}, complete at ${completeAt}, the end piece at ${music[3][3]}`);
      assert.equal(plays("music_cue1")[0][2], 1);
    });

    it(`replay: the last part of The Shadow Thief's music (${world}) comes 72 s after a sniper of his left side falls`, async () => {
      const { bundles } = readBundlesFile(bundlesPathFor(world, process.env));
      const row = bundles.find((b) => b.bundle >>> 0 === bay).rows.find((r) => r.name === "sq_boss_left_sniper[2]");
      const alive = (count) => ({ type: "squad_alive", bundle: bay, type_index: row.typeIndex, count });
      // nobody plays here: only this squad is reported, so the first part is the one before
      const { parts } = await replay(world, { seconds: 100, kinds: ["ready"], at: [[10, alive(1)], [20, alive(0)]] });
      assert.deepEqual(parts.filter((p) => p[0] === "music_cue1").map((p) => p[1]), [1, 4095]);
      assert.ok(Math.abs(parts.at(-1)[2] - 92) < 1, `${parts.at(-1)[2]} s`);
    });
  }

  for (const [world, intro] of [["strike_starfish", "music_intro01"], ["strike_turtle_dlc03", "cue_intro"]]) {
    it(`replay: ${world} begins with its opening piece, and its end piece waits for the results`, async () => {
      const { seen, plays, completeAt } = await replay(world, { seconds: 900 });
      assert.ok(completeAt, "the strike completes");
      assert.deepEqual(seen.filter((s) => [intro, "seq_music_ascent"].includes(s[0])).map((s) => `${s[0]} ${s[1]}`), [`${intro} play`, "seq_music_ascent play"]);
      assert.ok(plays(intro)[0][3] < 10, `${plays(intro)[0][3]} s`);
      assert.ok(plays("seq_music_ascent")[0][3] >= completeAt, `${plays("seq_music_ascent")[0][3]} s, complete at ${completeAt} s`);
    });
  }

  it("replay: music that starts at a part starts there, and is stopped", async () => {
    const { seen, plays } = await replay("act_cosmo_m1_dome_a", { seconds: 200 });
    assert.equal(plays("seq_m_cue1")[0]?.[2], 3);
    assert.ok(seen.some((s) => s[0] === "seq_m_cue1" && s[1] === "stop"), "and it is stopped");
  });

  // The stop of a looping piece and its start hang on different events: here the stop comes first, then the squad falls.
  for (const [name, row, handle, squadName] of [
    ["act_mars_m05_warbase", "seq_music_warbase", "bundle_3d68033c", "sq_preboss2"],
    ["act_moon_m4_uppercitadel", "seq_m_climax_s01", "bundle_861cc3e2", "sq_chainroom_support1"],
  ]) {
    it(`replay: looping music whose stop has run is not started (${name})`, async () => {
      const falls = (squads) => ({ tick, hz, send, rows }) => {
        squads.row ??= rows.find((r) => r.name === squadName);
        const item = { bundle: squads.row.bundle, type_index: squads.row.typeIndex };
        if (tick === 2 * hz) send({ type: "squad_alive", ...item, count: 1 });
        if (tick === 3 * hz) send({ type: "squad_alive", ...item, count: 0 });
      };
      const inOrder = await replay(name, { seconds: 10, assist: false, script: falls({}) });
      assert.equal(inOrder.plays(row).length, 1, "the squad's fall starts it");
      const copy = mkdtempSync(join(tmpdir(), "sequences-"));
      try {
        cpSync(join(SCRIPTS, name), join(copy, name), { recursive: true });
        appendFileSync(join(copy, name, "es", name, `${name}.es`), `\n@startup()\nscript stop_first():\n    ${handle}.${row}.cue_stop()\n`);
        const stopped = await replay(name, { seconds: 10, assist: false, script: falls({}), scripts: copy });
        assert.deepEqual(stopped.plays(row), []);
      } finally {
        rmSync(copy, { recursive: true, force: true });
      }
    });
  }

  for (const [name, phaseIndex, row, next] of [
    ["act_venus_m06_ketch", 1, "venus_m06_music_cue1", "venus_m06_music_cue2"],
    ["act_cosmo_m0_highway", 0, "seq_m_cue1"],
  ]) {
    it(`replay: looping music is stopped at the end of its part of the mission, whatever its squads do (${name})`, async () => {
      // no squad is ever reported here, so a stop that waits for one never comes
      const { seen, plays } = await replay(name, { seconds: 300, phaseIndex, kinds: ["trigger", "ready"] });
      const stops = seen.filter((s) => s[0] === row && s[1] === "stop").map((s) => s[3]);
      assert.equal(plays(row).length, 1, "started once");
      assert.equal(stops.length, 1, "stopped once");
      assert.ok(stops[0] > plays(row)[0][3]);
      if (next) assert.ok(Math.abs(plays(next)[0]?.[3] - stops[0]) < 0.2, `stopped at ${stops[0]}, the next piece at ${plays(next)[0]?.[3]}`);
    });
  }

  it("replay: The Black Garden's music gives way to its ambience as the door to the lower garden opens", async () => {
    const { seen, plays } = await replay("act_mars_m07_lowergarden", { seconds: 400, phaseIndex: 3 });
    // this start is past the valley, where the music begins: only the ambience is heard
    assert.equal(plays("seq_music_garden_ambience").length, 1);
    assert.equal(seen.filter((s) => s[0] === "seq_music_garden_ambience" && s[1] === "stop").length, 1, "stopped at the heart");
  });

  it("replay: Scourge of Winter's last music plays over the results", async () => {
    const { plays, completeAt } = await replay("act_venus_m06_ketch", { seconds: 60, phaseIndex: 4 });
    assert.equal(plays("venus_m06_music_ascent").length, 1);
    assert.ok(completeAt > 0 && plays("venus_m06_music_ascent")[0][3] >= completeAt - 0.1, `at ${plays("venus_m06_music_ascent")[0][3]}, complete at ${completeAt}`);
  });

  it("replay: a line is not held back by another step's delay", async () => {
    const { plays } = await replay("act_cosmo_m6_rasputin", { seconds: 60 });
    assert.ok(plays("seq_dialog_delta_sea_transition")[0]?.[3] < 16, `at ${plays("seq_dialog_delta_sea_transition")[0]?.[3]} s`);
  });

  it("replay: Pretender to the Throne's first line comes with the party, and its last once the mission is complete", async () => {
    const start = await replay("mission_rook", { seconds: 10 });
    assert.equal(start.plays("seq_hsm_rok_010_20").length, 1);
    const { plays, completeAt } = await replay("mission_rook", { seconds: 60, phaseIndex: 2 });
    assert.ok(completeAt > 0, "it completes");
    assert.equal(plays("seq_hsm_rok_010_90").length, 1);
    assert.ok(plays("seq_hsm_rok_010_90")[0][3] >= completeAt);
  });

  it("replay: The Buried City's second downtown line comes once the party is in the atrium, not with the end of the line before", async () => {
    const { seen, rows } = await replay("act_mars_m03_penthouse", {
      seconds: 60, phaseIndex: 1,
      script: ({ tick, hz, send, rows }) => {
        const used = rows.find((r) => r.name === "pf_placement_m03_button._object");
        if (tick === 20 * hz) send({ type: "interactable", bundle: used.bundle, type_index: used.typeIndex, used: true, used_stamp: 1 });
      },
    });
    const [before, line] = ["seq_d_downtown_to_atrium_s01", "seq_d_downtown_obj_s02"].map((name) => {
      const own = seen.filter((s) => s[0] === name);
      assert.equal(own.filter((s) => s[1] === "play").length, 1, name);
      return { at: own[0][3], stop: own.find((s) => s[1] === "stop")?.[3], lasts: [...rows.values()].find((r) => r.name === name).sequenceDurationSeconds };
    });
    // the line before ends 9.8 s after its start; the second line is no longer chained on its end (the game never shows it):
    // it waits for the atrium objective, which the synthetic player reaches later, and plays 2.9 s after that, as recorded
    assert.ok(line.at > before.at + before.lasts + 1, `${line.at}, the one before from ${before.at} for ${before.lasts}`);
    assert.ok(line.at < before.at + before.lasts + 10, `${line.at}, the atrium reached too late`);
    for (const { at, stop, lasts } of [before, line]) assert.ok(stop === undefined || stop >= at + lasts, `stopped at ${stop}, from ${at} for ${lasts}`);
  });

  it("replay: a squad that falls while nobody is in its area is followed then, not when somebody comes back", async () => {
    let squad;
    const { plays } = await replay(world, {
      seconds: 10,
      assist: false,
      script: ({ tick, hz, send, rows }) => {
        squad ??= rows.find((r) => r.name === "sq_base_legionary_c");
        const item = { bundle: squad.bundle, type_index: squad.typeIndex };
        if (tick === hz) send({ type: "active_bundles", bundles: [] });
        if (tick === 2 * hz) send({ type: "squad_alive", ...item, count: 1 });
        if (tick === 4 * hz) send({ type: "squad_alive", ...item, count: 0 });
      },
    });
    assert.ok(plays("seq_dialog_plains_base_arrive")[0]?.[3] < 6);
  });

  // Squads fall, and areas are entered, one after the other; each line must come with its own and with nothing before it.
  const steps = (list) => ({ tick, hz, send, rows }) => list.forEach(([what, bundle, name], i) => {
    const at = (2 + 6 * i) * hz;
    if (what === "area") {
      if (tick === at) send({ type: "active_bundles", bundles: [bundle] });
      return;
    }
    const row = rows.find((r) => r.name === name && r.bundle >>> 0 === bundle);
    const item = { type: "squad_alive", bundle: row.bundle, type_index: row.typeIndex };
    if (tick === at) send({ ...item, count: 1 });
    if (what === "falls" && tick === at + hz) send({ ...item, count: 0 });
  });
  for (const [name, list, expected] of [
    // the name of the squad is in two bundles: the one the line is not about comes first
    ["quest_apollo", [["area", 0xd2857cbb], ["comes", 0x19c643d9, "chase_a_squad"], ["comes", 0x19c643d9, "shade_squad"], ["comes", 0xfa1c069f, "shade_squad"]],
      { dialog_30_10_sequence: 0, dialog_40_20_sequence: 1, dialog_40_30_sequence: 3 }],
    ["quest_oxygen", [["falls", 0x844f6b71, "boss"], ["falls", 0x5b08155e, "boss"], ["falls", 0x1bd970ae, "quest_encounter_wave01.primary_squads[3]"], ["falls", 0x5b08155e, "quest_encounter_wave01.primary_squads[3]"],
      ["falls", 0x5b08155e, "quest_encounter_wave01.primary_squads[1]"], ["falls", 0x1bd970ae, "quest_encounter_wave01.primary_squads[1]"]],
      { msm_oxy_030_010_seq: 1, msm_oxy_040_010_seq: 3, msm_oxy_070_010_seq: 5 }],
    ["quest_catalyst", [["area", 0x588daa41], ["falls", 0xc6348bb7, "mid_squad"]], { dialog_20_30_sequence: 0, dialog_20_40_sequence: 1 }],
    ["quest_peekaboo", [["area", 0xe4ae268a]], { dialog_20_15_sequence: 0 }],
    ["act_moon_m7_selection", [["area", fnv1("enc_selection_m7")], ["comes", fnv1("enc_selection_m7"), "sq_cave_trooper_a"]],
      { seq_dialog_selection_kill_progress_a: 0, seq_dialog_selection_kill_progress_b: 1 }],
    // a squad of a class, placed by the class
    ["quest_infidel", [["falls", 0xbd3354e6, "enc_fa_drop_c._squad[1]"], ["falls", 0xbd3354e6, "enc_fa_drop_c._squad[2]"]], { mission_done_dialog: 1 }],
    ["act_moon_m4_uppercitadel", [["falls", 0xbb01bfea, "pf_encounter_simple_henge_wave1_b._squad[0]"]], { seq_d_hellmouth_henge_s02: 0 }],
    ["act_moon_m7_selection", [["falls", 0x52f0f353, "sq_tube_trooper_b"]], { seq_dialog_selection_eris_roar_1: 0 }],
    // a row of the activity's own bundle, after a squad of another one
    ["mission_microwave", [["falls", 0x6bb0c6e1, "boss_minion_squads[0]"]], { dialog_30_sequence: 0 }],
    ["mission_pursuit", [["falls", 0xa4930efa, "mesa_captain_spear_squad"], ["falls", 0xa4930efa, "pit_vandal_major_squads[1]"]], { cannon_dialog: 0, pit_complete_dialog: 1 }],
    ["mission_traitor", [["falls", 0x253d3c66, "sq_fallen_entrance"]], { grav_view_dialog: 0 }],
    ["mission_rook", [["area", 0xbdff5892], ["falls", 0xbdff5892, "sq_initial1"]], { seq_hsm_rok_010_30: 0, seq_hsm_rok_010_60: 1 }],
    ["mission_paradox", [["area", 0xf9440ab9]], { dialog_80_sequence: 0 }],
    ["cosmo_portal_1", [["area", 0x634863c2], ["area", 0xfe8501fa]], { s01_x100: 0, s01_x120: 1 }],
    ["act_venus_m01_engineering", [["area", 0x288128f1]], { md_vn01_020_30: 0 }],
  ]) {
    it(`replay: a line follows the squad or the area it was recorded with (${name})`, async () => {
      const { plays } = await replay(name, { seconds: 2 + 6 * list.length, assist: false, script: steps(list) });
      for (const [line, i] of Object.entries(expected)) {
        assert.equal(plays(line).length, 1, line);
        const at = plays(line)[0][3];
        assert.ok(at >= 2 + 6 * i && at < 8 + 6 * i, `${line} at ${at}, its step at ${2 + 6 * i}`);
      }
    });
  }

  it("replay: a line of several remarks after a strike's fight is said once, and is over before the next could begin", async () => {
    for (const [world, phaseIndex, line, longest] of [["strike_kingpin", 4, "mix_kng_030_040_60", 25.7], ["strike_kingpin", 6, "mix_kng_030_080_100", 25.2], ["strike_overlord", 5, "seq_hss_ovr_040_30", 15.1], ["strike_pandora", 6, "seq_hss_pan_040_20", 2.4]]) {
      const { seen, plays } = await replay(world, { seconds: 400, phaseIndex });
      assert.equal(plays(line).length, 1, `${world} ${line}`);
      const after = seen.find((s) => s[0] === line && s[1] === "stop")?.[3] - plays(line)[0][3];
      assert.ok(after > longest && after < longest + 1.5, `${line} is stopped after ${after} s`);
    }
  });

  it("replay: the Ghost speaks at the steps of the Year 1 missions whose recorded moment our scripts do not see", async () => {
    for (const [name, phaseIndex, lines] of [
      ["act_mars_m07_lowergarden", 4, ["glyph_a_scan", "glyph_a_surge", "spire", "glyph_b_surge", "kiosk_complete", "door_open"].map((x) => `seq_dialog_lowergarden_${x}`)],
      ["act_moon_m3_lowercitadel", 3, ["seq_d_o2_s03", "seq_d_o2_s05"]],
      ["act_moon_m7_selection", 3, ["seq_dialog_selection_boss", "seq_dialog_selection_outro"]],
      ["act_moon_m6_reactor", 5, ["seq_dialog_reactor_destroy"]],
    ]) {
      const { plays } = await replay(name, { seconds: 500, phaseIndex });
      assert.deepEqual(lines.map((l) => [l, plays(l).length]), lines.map((l) => [l, 1]), name);
    }
  });

  it("replay: Entropy's Pinnacle's first and last lines, and the one after The Dread Patrol's race", async () => {
    const start = await replay("quest_catalyst", { seconds: 10 });
    for (const line of ["dialog_20_10_sequence", "dialog_20_20_sequence"]) assert.equal(start.plays(line).length, 1, line);
    for (const [name, phaseIndex, line] of [["quest_catalyst", 4, "dialog_30_10_sequence"], ["quest_deadflower", 2, "race_wall_phase._sequence_race_outro"]]) {
      const { plays } = await replay(name, { seconds: 500, phaseIndex });
      assert.equal(plays(line).length, 1, `${name} ${line}`);
    }
  });
});
