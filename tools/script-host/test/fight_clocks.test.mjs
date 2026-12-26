// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// No script ends or skips a fight because a clock ran out. Walks every script: a capped wait on enemies passes only when it merely
// brings something early (a later uncapped wait in the same def/script still needs every one of those squads), or is named below.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");
// a condition about enemies falling (a wait for one to STAND, is_alive() or a count above 0, is not one)
const FALL = /\b(?:squads_dead|group_dead|arrays_dead|is_dead|held_down|squad_gone)\(|\.dead\(\)|_cleared\(|_dead\(\)|not [\w.[\]]+\.is_alive\(\)|(?:alive_count|count_at_firing_area)\(\)[^,]*(?:<|==)/;
// [file suffix, the condition's start, why the clock is right]
const NAMED = [
  // pacing: the cap only brings the next wave or the next part of the fight early; it ends nothing
  ["enc_dome_a_m1.es", "squads_dead([sq_hive_upper_front01", "brings the wizard's wave; the order is the videos', the 90 s is ours"],
  ["enc_rasputin_m6.es", "squads_dead([sq_minions_wizard3", "brings the second wave (a stuck guard); the phase ends on the boss"],
  ["enc_rasputin_m6.es", "squads_dead([sq_minions_wizard2", "brings the boss (a stuck guard); the phase ends on the boss"],
  ["enc_lowergarden_portal3.es", "group_dead(squads)", "brings the next wave; the sequence ends on a wait for every wave"],
  ["enc_uppergarden_portal3.es", "group_dead(squads)", "brings the next wave; the sequence ends on a wait for every wave"],
  ["enc_selection_m7.es", "sp_specops_oversoul.oversoul_dead()", "the oversoul goes berserk; its death is still waited for"],
  // no fight ends on these
  ["enc_strength_m5.es", "sq_cave_ledge.held_down", "opens a gate; nothing waits on the cave's squads"],
  ["enc_subway_m06.es", "placed_sq_warpgate5_support_infinite", "the squad refills: its clear would never come"],
  // the game's own timers, lost when they run out
  ["venus_raid_1_oracle.esu", "not _destruct.is_alive()", "the oracle's time limit: running out is the miss"],
  ["raid_epiphany_scepter.es", "is_dead(singer)", "the song's length: running out wipes the party"],
];

const files = fs.readdirSync(ROOT, { recursive: true }).map(String).filter((f) => /\.es[pu]?$/.test(f));
const squads = (cond) => (cond.match(/\b(?:sq|wave|ambush|hound|guard|door|gladiator|ogre)\w*(?:\[\d+\])?/g) ?? []).filter((n) => n !== "squads_dead").map((n) => n.replace(/\[\d+\]$/, ""));

function findings() {
  const out = [];
  for (const f of files) {
    const lines = fs.readFileSync(path.join(ROOT, f), "utf8").split("\n");
    lines.forEach((line, i) => {
      const m = /sleep_until_timeout\((.*), *([\w.]+)\)\s*(?:#.*)?$/.exec(line.trimEnd());
      if (!m || !FALL.test(m[1])) return;
      const need = squads(m[1]);
      let real = false;
      for (let j = i + 1; j < lines.length && !/^\S/.test(lines[j]); j++) {
        const u = /sleep_until\((.*)\)/.exec(lines[j]);
        if (u && FALL.test(u[1]) && need.length && need.every((n) => squads(u[1]).includes(n))) real = true;
      }
      if (!real) out.push({ file: f.replaceAll("\\", "/"), line: i + 1, cond: m[1], cap: m[2] });
    });
  }
  return out;
}

test("no clock ends a fight", () => {
  assert.ok(files.length > 100, `only ${files.length} scripts under ${ROOT}`);
  const found = findings();
  const named = (x) => NAMED.find(([file, cond]) => x.file.endsWith(file) && x.cond.startsWith(cond));
  assert.deepEqual(found.filter((x) => !named(x)).map((x) => `${x.file}:${x.line} cap ${x.cap}: ${x.cond.slice(0, 100)}`), []);
  for (const n of NAMED) assert.ok(found.some((x) => named(x) === n), `stale exception: ${n[0]} ${n[1]}`);
});
