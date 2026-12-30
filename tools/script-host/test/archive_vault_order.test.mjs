// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Archive from the vault's terminal on: the first waves, the power out with the first interior group, a repair with the other one, the
// second repair with wave4, the big one, and the power back. The Ghost's two lines at the terminal come before the alarm's line, and the fight's music ends at the last
// use of the terminal. A replay with the lab assist; it needs the content export (D1_BUNDLES_DIR) and says nothing about the game itself.
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
const W = "act_venus_m05_vault";
// the identifier each console's use is reported under: its objective's listener (the scripts' own binding)
const LISTENER = { pf_ia_vault_core: 0x54b8d9f7, pf_ia_vault_repair1: 0x2a17e6ce, pf_ia_vault_repair2: 0x2a17e6cd, pf_ia_vault_terminal: 0x8d15fbde };
const file = bundlesPathFor(W);

// The party uses each console 3 s after it is offered; `ambush`: whether it is ever seen in the two ambush volumes.
async function replay(ambush) {
  const bs = await loadBullshcript();
  const bundles = readBundlesFile(file);
  const names = new Map(bundles.bundles.flatMap((b) => b.rows.map((r) => [`${b.bundle >>> 0}:${r.typeId}:${r.typeIndex}`, r.name])));
  const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, W)), bundles);
  const session = await ActivitySession.create({
    activity: W, bs, bundles, scripts, phaseIndex: 2, emit: () => undefined, incidents: IncidentTable.load(), assist: { kinds: new Set(ambush ? ["squad", "trigger", "ready"] : ["squad", "ready"]), seconds: 20 },
  });
  const seen = []; // [second, name, state]
  const consoles = bundles.bundles.flatMap((b) => b.rows).filter((r) => /pf_ia_vault_\w+\._object$/.test(r.name));
  const offered = new Map(); // console -> second
  const take = (messages) => {
    for (const m of messages) {
      for (const c of m.type === "rows" ? m.changes : []) {
        const name = names.get(`${c.item.bundle >>> 0}:${c.item.typeId}:${c.item.typeIndex}`) ?? "";
        seen.push([session.runtime.now, name, c.state]);
        if (c.kind === "object" && c.state.interactable && !offered.has(name)) offered.set(name, session.runtime.now);
      }
    }
  };
  take(session.handle({ type: "start" }));
  take(session.handle({ key: "0", type: "player_spawned" }));
  const used = [];
  // the party stands in the middle of the vault, where the last objective is
  const vault = bundles.bundles.find((b) => b.rows.some((r) => r.name === "pm_follow_up"));
  const middle = { bundle: vault.bundle >>> 0, count: 1, type: "player_monitor", type_index: vault.rows.find((r) => r.name === "pm_follow_up").typeIndex };
  for (let tick = 1; tick <= 700 * session.tickHz; tick++) {
    take(session.handle({ now: tick, type: "tick" }));
    for (const r of consoles) {
      if (used.includes(r.name) || !(session.runtime.now >= offered.get(r.name) + 3)) continue;
      used.push(r.name);
      if (used.length === 3) take(session.handle(middle));
      seen.push([session.runtime.now, `use ${r.name}`, {}]);
      take(session.handle({ names: [LISTENER[r.name.split(".")[1]]], type: "interaction" }));
    }
  }
  return seen;
}

describe("The Archive's vault, in the original's order (replay)", { skip: !file && "no content export (set D1_BUNDLES_DIR)" }, () => {
  for (const ambush of [true, false]) {
    describe(ambush ? "the party walks through the ambush volumes" : "the ambush volumes never report the party", () => {
      let seen;
      before(async () => { seen = await replay(ambush); });
      const placed = (name) => seen.find(([, n, s]) => n === name && s.bodies > 0)?.[0];
      const plays = (name) => seen.find(([, n, s]) => n === name && s.playing)?.[0];
      const use = (name) => seen.find(([, n]) => n.startsWith("use ") && n.endsWith(`${name}._object`))?.[0];
      const inOrder = (steps) => {
        for (const [what, at] of steps) assert.ok(at !== undefined, `${what} never came`);
        for (let i = 1; i < steps.length; i++) assert.ok(steps[i][1] >= steps[i - 1][1], `${steps[i][0]} (${steps[i][1]} s) before ${steps[i - 1][0]} (${steps[i - 1][1]} s)`);
      };

      it("sends the big wave only after both repairs", () => inOrder([
        ["the terminal's first use", use("pf_ia_vault_core")], ["wave1", placed("sq_wave1_f1")], ["wave2", placed("sq_wave2_f1")],
        ["the first repair", use("pf_ia_vault_repair1")], ["the second repair", use("pf_ia_vault_repair2")],
        ["wave4", placed("sq_wave4_f1")], ["the last use of the terminal", use("pf_ia_vault_terminal")],
      ]));
      it("fails the power after the second wave, with the first interior group, and brings it back after the fight", () => {
        const light = seen.filter(([, n, s]) => n === "light_seq_event1" && s.device);
        const out = light.find(([, , s]) => s.device.position === 1)?.[0];
        const back = light.find(([at, , s]) => at > out && s.device.position === 0)?.[0];
        inOrder([
          ["wave2", placed("sq_wave2_f1")], ["int1", placed("sq_int1_f1")], ["the power fails", out], ["s070", plays("seq_vn05_020_s070")],
          ["the first repair", use("pf_ia_vault_repair1")], ["int2", placed("sq_int2_f1")], ["the second repair", use("pf_ia_vault_repair2")],
          ["wave4", placed("sq_wave4_f1")], ["the power is back", back], ["the last use of the terminal", use("pf_ia_vault_terminal")],
        ]);
        assert.ok(Math.abs(plays("seq_vn05_020_s127") - back) < 1, "the Ghost's line comes with the power's return");
      });
      it("plays the Ghost's lines at the terminal before the alarm, and ends the fight's music at its last use", () => {
        inOrder([
          ["the terminal's first use", use("pf_ia_vault_core")], ["s040", plays("seq_vn05_020_s040")], ["s050", plays("seq_vn05_020_s050")],
          ["the alarm's line", plays("seq_vn05_020_s060")], ["the fight's music", plays("seq_act_venus_m5_cue2_music")],
        ]);
        const music = seen.filter(([, n, s]) => n === "seq_act_venus_m5_cue2_music" && !s.playing && !s.pairs);
        for (const [at] of music) assert.ok(at >= use("pf_ia_vault_terminal"), `the music stops at ${at} s`);
      });
    });
  }
});
