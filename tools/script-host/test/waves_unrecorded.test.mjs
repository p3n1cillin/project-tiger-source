// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// In a world no recording covers, the last two of a big group do not hold back the next one; a named enemy, the last group and a small one do.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { easeUnrecorded } from "../tools/strike-gen/waves.mjs";

const script = (body) => `static_array<squad, 3> sq_dregs
def squad_gone(sq):
    return sq.alive_count() == 0
def squads_dead(squads, groups):
    return true
script sc_fight():
${body}
`;
const waits = (body) => easeUnrecorded(script(body)).split("\n").filter((l) => l.includes("sleep_until(")).map((l) => l.trim());

describe("waves of a world without a recording", () => {
  it("the next group also comes at two left", () => {
    const next = "\n    sc_fly_sq_ship.wake()\n    place_squads([sq_e], [])\n    sleep_until(squads_dead([sq_e], []))";
    assert.deepEqual(waits(`    sleep_until(squads_dead([], [sq_dregs]))${next}`),
      ["sleep_until(squads_dead([], [sq_dregs]) or squads_low([], [sq_dregs], 2))", "sleep_until(squads_dead([sq_e], []))"]);
    assert.equal(waits(`    sleep_until(squads_dead([sq_captain_boss, sq_a, sq_b, sq_c], []))${next}`)[0],
      "sleep_until(squads_dead([sq_captain_boss, sq_a, sq_b, sq_c], []) or (squads_low([sq_a, sq_b, sq_c], [], 2) and squads_dead([sq_captain_boss], [])))");
    assert.equal(waits(`    sleep_until(squads_dead([sq_a, sq_b], []))${next}`)[0], "sleep_until(squads_dead([sq_a, sq_b], []))");
  });
  it("a mission that is told how far it has come stands between two waves as well", () => {
    assert.equal(waits("    sleep_until(squads_dead([sq_a, sq_b, sq_c], []))\n    mission_fireworks.reach(3)\n    place_squads([sq_d], [])")[0],
      "sleep_until(squads_dead([sq_a, sq_b, sq_c], []) or squads_low([sq_a, sq_b, sq_c], [], 2))");
  });
  it("not in front of a step, and once only", () => {
    const step = script("    sleep_until(squads_dead([sq_a, sq_b, sq_c], []))\n    door_done = true\n    place_squads([sq_d], [])");
    assert.equal(easeUnrecorded(step), step);
    const phase = `def squad_gone(sq):\n    return true\ndef group_dead(squads):\n    return true\nscript main():\n    sleep_until(group_dead([sq_a, sq_b, sq_c]))\n    obj_go.announce()\n`;
    assert.match(easeUnrecorded(phase), /group_dead\(\[sq_a, sq_b, sq_c\]\) or squads_low\(\[sq_a, sq_b, sq_c\], \[\], 2\)\)/);
    const once = easeUnrecorded(script("    sleep_until(squads_dead([sq_a, sq_b, sq_c], []))\n    place_squads([sq_d], [])"));
    assert.equal(easeUnrecorded(once), once);
  });
});
