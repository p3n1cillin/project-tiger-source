// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The roars and alarms that announce an arriving wave (tools/strike-gen/sequences.tsv). Text checks of the scripts.

import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { lines } from "../tools/strike-gen/sequences.mjs";

const SCRIPTS = fileURLToPath(new URL("../../../ps4/scripts/56578", import.meta.url));
const WAVE = /^(seq_(ogre|hive|fallen|cabal|vex)_announce|seq_(wis_|fallen_)?wave_announce\d|seq_ogreroar_close|seq_alarm|(cabal_alarm|captain_announce)_sequence|pit_fallen_wave_announce_audio|minotaur_roar)$/;
// its length is in the content (6.9 s): it ends by itself
const ENDS = new Set(["seq_ogre_announce"]);
const list = lines();
const starts = list.filter((l) => l.left_out === "-" && l.op === "start" && WAVE.test(l.row));

const scripts = (world) => {
  const dir = join(SCRIPTS, world, "es");
  return readdirSync(dir, { recursive: true }).map(String).filter((f) => /\.es[pu]?$/.test(f)).map((f) => readFileSync(join(dir, f), "utf8").replace(/\r/g, "")).join("\n");
};

describe("waves announce themselves", () => {
  it("each is a declared row, cued when its wave is there, and never left playing", () => {
    assert.ok(starts.length > 20, `${starts.length} announcements`);
    for (const l of starts) {
      const at = `${l.world} ${l.row}`;
      const text = scripts(l.world);
      assert.match(text, new RegExp(`^sequence ${l.row}\\b`, "m"), at);
      assert.match(text, new RegExp(`\\b${l.row}\\.cue_start\\(\\)`), at);
      const stop = list.some((s) => s.left_out === "-" && s.op === "stop" && s.world === l.world && s.bundle === l.bundle && s.row === l.row);
      if (stop) assert.match(text, new RegExp(`\\b${l.row}\\.cue_stop\\(\\)`), at);
      else assert.ok(ENDS.has(l.row), `${at} is started and never stopped`);
      if (l.event !== "placed" && l.event !== "fallen") continue;
      const squad = l.event_row.replace(/[[\]]/g, "\\$&");
      assert.match(text, new RegExp(`\\b${squad}\\.place\\(\\)|(place\\w*|drop_squad)\\(.*\\b${squad}\\b`), `${at}: ${l.event_row} is never placed`);
    }
  });
});
