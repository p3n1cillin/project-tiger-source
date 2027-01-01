// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The voice lines of missions nobody recorded, those of Rise of Iron first (tools/story-gen/voice.mjs): one thread says them, each once, in order and never
// two at a time. The text checks run anywhere; the replays need the private content export (D1_BUNDLES_DIR) and skip without it.
// Offline: the host's sequence rows with synthetic assists. Nothing here says a line is heard in the game.

import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");

// world, the bundle of its lines, how many it says, how many seconds a slow party takes for each step (`slow`), and what it does on
// the way that no step waits for: phase -> [seconds after it begins, "<bundle>:<row>"], a trigger crossed, a ghost link scanned,
// an object destroyed (or what the third says: taken, used); or the slice set it enters. `root`: the lines are rows of the phases, said
// from the activity's own file and bundle
const MISSIONS = [
  {
    world: "mission_beagle", voice: "bundle_df5c1ea0", count: 15, slow: 45,
    walk: {
      phase_highway_gameplay: [[8, "d7bf1a45:pt_approach_wall"], [18, "e2277a66:phase_highway_gameplay.pt_dialog"]],
      phase_goto_graveyard: [[5, "e2277a66:phase_goto_graveyard.pt_audio_fallen"]],
      phase_rocketyard_boss: [[8, "9cf102d4:pt_welderarea"]],
    },
  },
  {
    world: "mission_hound", voice: "bundle_ed59edab", count: 19, slow: 100,
    walk: {
      phase_rocketyard_intro: [
        [48, "cb140fae:phase_rocketyard_intro.hound_10_30_dialogue_player_trigger"],
        [56, "cb140fae:phase_rocketyard_intro.hound_rocketyard_splicer_ghost_link"],
        [84, "ed59edab:dialogue_hound_030_010_player_trigger"],
      ],
      phase_foundry_arrival: [[8, "9d3694b6:hound_foundry_start_encounter_player_trigger"]],
      phase_bluff_plaguelands: [[20, "ed59edab:dialogue_hound_bluff_ext_player_trigger"], [50, "ed59edab:dialogue_hound_bluff_030_25_player_trigger"]],
      phase_bunker_takedown: [
        [120, "cb140fae:phase_bunker_takedown.bunker_dialogue_50_10_player_trigger"],
        [215, "7aae6008:bunker_int_destruct_2.o_siva_tendril_cloud"],
        [225, "7aae6008:bunker_int_destruct_1.o_siva_tendril_cloud"],
      ],
      phase_trenches_infiltrate: [
        [10, "ed59edab:dialogue_hound_bunker_060_010_player_trigger"],
        [115, "56182075:turret_aagun_destruct_3.o_siva_tendril_cloud"],
        [125, "56182075:turret_aagun_destruct_1.o_siva_tendril_cloud"],
        [140, "56182075:turret_aagun_destruct_2.o_siva_tendril_cloud"],
      ],
    },
  },
  {
    world: "mission_pitbull", voice: "bundle_3c1908b9", count: 13, slow: 80,
    walk: {
      pitbull_penthouse_goto_phase: [[0, 40], [55, "af720cf5:pitbull_penthouse_goto_phase.dialog_030_010_start_trigger"]],
      pitbull_penthouse_interact_phase: [[0, 136]],
      pitbull_atrium_open_door_phase: [[25, 0]],
    },
  },
  {
    world: "mission_mutt", voice: "bundle_ebf366f3", count: 23, slow: 100,
    walk: {
      mission_mutt_tanker_goto_phase: [[0, 40], [60, "ebf366f3:cdm_mut_040_010_start_trigger"]],
      mission_mutt_tanker_interact_phase: [
        [0, 136], [120, "5ea85051:engines_fallen_spawn_trigger"],
        [150, "5ea85051:carry1_object", { type: "object_held", held: true }], [155, "5ea85051:terminal1_interact_object", { type: "interaction", names: [] }],
      ],
      mission_mutt_fortress_goto_phase: [[0, 48], [30, "87934d52:tower_explosion_fx_start_trigger"], [60, 64]],
      mission_mutt_tomb_find_elevator_phase: [[0, 152]],
      mission_mutt_tomb_enter_chamber_phase: [[50, "eff29b22:seraph_giant_door2_trigger"]],
    },
  },
  {
    world: "mission_pug", voice: "bundle_67755624", count: 18, slow: 60,
    walk: {
      phase_mountain_climb: [[20, "898e3eb8:phase_mountain_climb.pt_climb_050_30"]],
      phase_boss_fight: [
        [8, "85519f31:sq_sepiks_final", { type: "squad_alive", count: 1 }],
        ...[0.75, 0.55, 0.35, 0.15].map((fraction, i) => [12 + 12 * i, "85519f31:sq_sepiks_final__sepiks", { type: "actor_health", fraction }]),
      ],
    },
  },
  {
    world: "mission_memory", voice: "mission_memory", root: 0xd1a3a8d1, count: 17, slow: 40,
    walk: {
      phase_hintgraveyard: [[0, 56]],
      phase_hintbreach: [[0, 16], [100, "d1a3a8d1:phase_hintbreach.pt_breach_room"]],
      phase_hinthighway: [[0, 88]],
    },
  },
  {
    world: "mission_research", voice: "mission_research", root: 0x89c2dab7, count: 19, slow: 40,
    walk: {
      phase_prep: [[30, "89c2dab7:phase_prep.gl_billboard"], [100, "89c2dab7:phase_prep.gl_library_console"], [140, "89c2dab7:phase_prep.gl_weapons_table"], [200, "89c2dab7:phase_prep.gl_turret_billboard"]],
    },
  },
  { world: "mission_fireworks", voice: "mission_fireworks", root: 0x8dfd8722, count: 9, slow: 40 },
  { world: "mission_marathon_hunter", voice: "bundle_f6c84b0c", count: 3, slow: 40 },
];

const read = (file) => readFileSync(file, "utf8").replace(/\r/g, "");
const folder = (world) => join(SCRIPTS, world, "es", world, world);
const own = ({ world, voice, root }) => read(root ? join(dirname(folder(world)), `${world}.es`) : join(folder(world), `${voice}.es`));
const bundleOf = ({ voice, root }) => root ?? parseInt(voice.slice(7), 16);
const said = (m) => [...own(m).matchAll(/^ {4}say(?:_one)?\(([\w.]+), (\d+), (\d+)(?:, (\d+))?\)/gm)]
  .map(([, row, first, last, longest]) => ({ row, first: Number(first), last: Number(last), longest: longest && Number(longest) }));

for (const m of MISSIONS) {
  describe(`${m.world}: the script of its voice lines`, () => {
    const lines = said(m);
    const others = readdirSync(folder(m.world)).filter((f) => f !== `${m.voice}.es`).map((f) => read(join(folder(m.world), f))).join("\n");

    it("says each line it declares once, in the order of the mission", () => {
      assert.equal(lines.length, m.count);
      if (!m.root) assert.deepEqual(lines.map((l) => l.row), [...own(m).matchAll(/^sequence (\w+)/gm)].map((x) => x[1]));
      else {
        const phase = (row) => new RegExp(`^(\\w+) ${row.split(".")[0]}$`, "m").exec(own(m))[1];
        for (const { row } of lines) assert.match(read(join(folder(m.world), `${phase(row)}.esp`)), new RegExp(`^sequence ${row.split(".")[1]}$`, "m"));
        assert.equal([...others.matchAll(/^sequence s_/gm)].length, lines.length);
      }
      assert.equal(new Set(lines.map((l) => l.row)).size, lines.length);
      lines.forEach((l, i) => {
        assert.ok(l.last >= l.first, l.row);
        if (i) assert.ok(l.first >= lines[i - 1].first && l.last >= lines[i - 1].last, `${l.row} belongs before ${lines[i - 1].row}`);
      });
    });

    it("every moment a line waits for is reached by a script, and no other script plays a line", () => {
      const reached = new Set([...others.matchAll(new RegExp(`${m.voice}\\.reach\\((\\d+)\\)`, "g"))].map((x) => Number(x[1])));
      for (const l of lines) assert.ok(l.first === 0 || reached.has(l.first), `moment ${l.first} of ${l.row}`);
      for (const l of lines) assert.ok(!new RegExp(m.root ? `\\b${l.row.split(".")[1]}\\.` : `\\b${l.row}\\b`).test(others), l.row);
    });
  });
}

// The mission from its first step with every wait released after `every` seconds: the lines as { row, t, end }, and when it completes.
async function replay({ world, voice, root, walk }, { every, seconds, wipeAt }) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(bundlesPathFor(world, process.env));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
  const kinds = new Set(["squad", "trigger", "interactable", "cinematic", "ready"]);
  const session = await ActivitySession.create({ activity: world, assist: { kinds, seconds: every }, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex: 0, scripts });
  const id = bundleOf({ voice, root });
  const rows = new Map((bundles.bundles ?? bundles).find((b) => b.bundle >>> 0 === id).rows.map((r) => [r.typeIndex, r]));
  const { slices } = JSON.parse(readFileSync(bundlesPathFor(world, process.env), "utf8"));
  const been = new Set(); // the bundles of every slice set entered so far, as the host sends them
  const place = (name, how) => {
    if (typeof name === "number") {
      slices.find((s) => s.slice_set === name).bundles.forEach((b) => been.add(b >>> 0));
      return { type: "active_bundles", bundles: [...been] };
    }
    const bundle = parseInt(name, 16);
    const row = (bundles.bundles ?? bundles).find((b) => b.bundle >>> 0 === bundle).rows.find((r) => r.name === name.slice(9));
    const what = how ?? { 4: { type: "object_alive", alive: false }, 29: { type: "trigger" }, 63: { type: "ghost_scan", done: true, epoch: 1 } }[row.typeId];
    return { ...what, bundle, type_index: row.typeIndex, key: "0" };
  };
  const due = []; // [tick, what the party does]
  const heard = [];
  const offered = []; // the ghost links a scan is asked for, when each is first enabled
  const playing = new Map();
  let complete;
  let tick = 0;
  const send = (message) => {
    for (const msg of session.handle(message)) {
      if (msg.type === "activity_complete") complete ??= tick / session.tickHz;
      if (msg.type === "phase") for (const [after, ...what] of walk?.[msg.name] ?? []) due.push([tick + 1 + after * session.tickHz, what]);
      for (const c of msg.type === "rows" ? msg.changes : []) {
        if (c.kind === "ghostLink" && c.state.enabled) {
          const row = (bundles.bundles ?? bundles).find((b) => b.bundle >>> 0 === c.item.bundle >>> 0).rows.find((r) => r.typeId === 63 && r.typeIndex === c.item.typeIndex).name;
          if (!offered.some((o) => o.row === row)) offered.push({ row, t: tick / session.tickHz });
        }
        if (c.kind !== "sequence" || c.item.bundle >>> 0 !== id) continue;
        const now = c.state.playing?.id;
        if (now !== undefined && playing.get(c.item.typeIndex) !== now) {
          const row = rows.get(c.item.typeIndex);
          // a row of several remarks has no length: it ends where the script stops it
          const end = row.sequenceDurationSeconds ? tick / session.tickHz + row.sequenceDurationSeconds : Infinity;
          heard.push({ row: row.name, t: tick / session.tickHz, end, after: tick > (wipeAt ?? Infinity) * session.tickHz });
        }
        if (now === undefined) for (const h of heard) if (h.row === rows.get(c.item.typeIndex).name && h.end === Infinity) h.end = tick / session.tickHz;
        playing.set(c.item.typeIndex, now);
      }
    }
  };
  send({ type: "start" });
  send({ key: "0", type: "player_spawned" });
  for (tick = 1; tick <= seconds * session.tickHz; tick++) {
    if (wipeAt && tick === Math.round(wipeAt * session.tickHz)) {
      playing.clear();
      send({ type: "hard_wipe" });
    }
    for (const message of due.filter(([at]) => at === tick).map(([, what]) => place(...what))) {
      if (message.type === "object_alive") send({ ...message, alive: true });
      send(message);
    }
    send({ now: tick, type: "tick" });
  }
  return { heard, offered, complete };
}

// A Symbol of Honor's preparations: the scans the party is asked for, in the order of the mission, each at its own place.
describe("mission_research: its four scans", { skip: bundlesPathFor("mission_research", process.env) ? false : "no content export (set D1_BUNDLES_DIR)" }, () => {
  it("the tower's database first, then the archives, the weapons table and the turrets", async () => {
    const { offered } = await replay(MISSIONS.find((m) => m.world === "mission_research"), { every: 40, seconds: 260 });
    assert.deepEqual(offered.map((o) => o.row), ["gl_billboard", "gl_library_console", "gl_weapons_table", "gl_turret_billboard"].map((r) => `phase_prep.${r}`));
    assert.ok(offered[1].t < 60, `the archives' scan is offered at ${offered[1].t} s, once the first is done`);
  });
});

const apart = (heard) => heard.forEach((h, i) => i && assert.ok(h.t >= heard[i - 1].end, `${h.row} at ${h.t} starts over ${heard[i - 1].row}, which ends at ${heard[i - 1].end}`));

for (const m of MISSIONS) {
  const skip = bundlesPathFor(m.world, process.env) ? false : "no content export (set D1_BUNDLES_DIR)";
  describe(`${m.world}: its voice lines on the content export`, { skip }, () => {
    const order = said(m).map((l) => l.row);

    it("a row without a length is said by say_one, and only such a row", () => {
      const rows = readBundlesFile(bundlesPathFor(m.world, process.env));
      const mine = (rows.bundles ?? rows).find((b) => b.bundle >>> 0 === bundleOf(m)).rows;
      for (const l of said(m)) assert.equal(!l.longest, mine.find((r) => r.name === l.row).sequenceDurationSeconds > 0, l.row);
    });

    it("a party that takes its time hears every line, once and in order, none over another", async () => {
      const { heard, complete } = await replay(m, { every: m.slow, seconds: 3600 });
      console.log(`# ${m.world}: ${heard.map((h) => `${h.row}@${h.t.toFixed(0)}`).join(" ")}, complete at ${complete}`);
      assert.deepEqual(heard.map((h) => h.row), order);
      apart(heard);
      for (const { row, longest } of said(m).filter((l) => l.longest)) {
        const h = heard.find((x) => x.row === row);
        assert.ok(Math.abs(h.end - h.t - longest - 1) < 0.2, `${row} is stopped after ${h.end - h.t} s`);
      }
      assert.ok(complete > 0, "the mission ends");
    });

    it("a party in a hurry misses lines, but hears none late, twice or over another", async () => {
      const { heard, complete } = await replay(m, { every: 4, seconds: 900 });
      console.log(`# ${m.world} in a hurry: ${heard.map((h) => `${h.row}@${h.t.toFixed(0)}`).join(" ")}, complete at ${complete}`);
      assert.ok(heard.length > 1 && complete > 0);
      assert.deepEqual(heard.map((h) => h.row), order.filter((r) => heard.some((h) => h.row === r)));
      apart(heard);
    });

    it("after a team wipe no line is said again, and the rest still come", async () => {
      const { heard } = await replay(m, { every: m.slow, seconds: 3600, wipeAt: 130 });
      assert.equal(new Set(heard.map((h) => h.row)).size, heard.length);
      assert.equal(heard.at(-1).row, order.at(-1));
      assert.ok(heard.filter((h) => h.after).length > (m.count > 3 ? 3 : 0));
      apart(heard);
    });
  });
}
