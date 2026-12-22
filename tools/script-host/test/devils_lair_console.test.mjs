// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Devils' Lair's refinery: no wave before the console is used (or its bounded stand-in runs out); capped flying squads.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

const text = readFileSync(new URL("../../../ps4/scripts/56578/cosmo_portal_1/es/cosmo_portal_1/cosmo_portal_1/enc_refinery_portal1.es", import.meta.url), "utf8");

it("places the refinery waves only after the console is used", () => {
  const at = text.indexOf("script sc_waves():");
  const wait = text.indexOf("sleep_until_timeout(sp_placement_array.used(), 60)", at);
  const placed = [...text.matchAll(/(place_squads|fight)\(\[sq_objective_/g)].map((m) => m.index);
  assert.ok(at >= 0 && wait > at);
  assert.ok(placed.length > 0 && placed.every((i) => i > wait), "every wave placement is in sc_waves, after the console wait");
});


it("places the Shank squads after the foot squads and never waits on them without a cap", () => {
  const down = text.indexOf("sleep_until(squads_dead([sq_objective_fallen01a, sq_objective_fallen01b, sq_objective_fallen01c], []))");
  const placed = text.indexOf("place_squads([sq_objective_fallen01d, sq_objective_fallen01e], [])");
  const capped = text.indexOf("sleep_until_timeout(squads_dead([sq_objective_fallen01d, sq_objective_fallen01e], []), 90)");
  assert.ok(down > 0 && placed > down && capped > placed && text.indexOf("o_laserweb01.delete_object()") > capped);
  assert.doesNotMatch(text, /sleep_until\(squads_dead\(\[[^\]]*fallen01[de]/);
});
