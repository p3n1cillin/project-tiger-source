// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Winter's Run (venus_portal_2_redux): the boss's invincible hop-on. The base world's rows
// put the hop-on row beside the boss and the coffin, and the base has no other boss, so the
// hop-on belongs to the Archon (sq_boss) as he comes at the coffin summon. The script sets
// his filter before he is placed and ends the hop-on on the clock alone, so he cannot stay
// invincible.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ENC = fileURLToPath(new URL("../../../ps4/scripts/56578/venus_portal_2_redux/es/venus_portal_2_redux/venus_portal_2_redux/enc_technogod_portal2_redux.es", import.meta.url));
const text = readFileSync(ENC, "utf8").replace(/\r/g, "");

test("Winter's Run: the boss encounter declares the invincible hop-on and his filter", () => {
  assert.match(text, /^hop_on ho_invincible$/m, "hop_on ho_invincible is declared");
  assert.match(text, /^object_filter of_boss$/m, "object_filter of_boss is declared");
});

test("Winter's Run: the hop-on is set on sq_boss before he is placed and ends on the clock", () => {
  const match = /script sc_boss\(\):(?:.|\n)*?(?=\nscript |\ndef |\n@|$)/.exec(text);
  assert.ok(match, "sc_boss is the script");
  const body = match[0].split("\n").filter((l) => l && !l.startsWith("#"));
  const step = (name) => body.findIndex((l) => l.includes(name));
  const add = step("of_boss.add(sq_boss)");
  const set = step("ho_invincible.set_filter(of_boss)");
  const place = step("place_group([sq_boss])");
  const clear = step("ho_invincible.clear_filter()");
  assert.ok(add !== -1, "the filter takes the boss squad");
  assert.ok(set !== -1, "the hop-on takes the filter");
  assert.ok(place !== -1, "the boss is placed");
  assert.ok(clear !== -1, "the hop-on ends");
  assert.ok(add < set && set < place, "the filter is set before the boss is placed (enc_crux_overlord.es:232-234)");
  assert.ok(place < clear, "the hop-on ends after the placement, on the clock alone, so he cannot stay invincible");
});
