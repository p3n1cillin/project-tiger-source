// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A Kell Rising (mission_pursuit): the last fight starts again when the whole team dies in it. The phase before it wakes the den, so
// after such a wipe nobody brought the mesa's captain back and the mission waited for him for ever.
// Played by the mission sandbox's simulated player. Offline and synthetic. Needs BullShcript and the private content export.

import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { findBullshcript } from "../src/bullshcript.mjs";
import { bundlesPathFor } from "../src/session.mjs";
import { openWorld } from "../tools/sandbox.mjs";

const W = "mission_pursuit";
const MAIN = 2, BOSS = 3; // phase_thieves_den_main, phase_thieves_den_boss
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor(W, process.env) ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# the den after a wipe skipped: ${skip}`);

// Plays from the ledge on; the team dies once, `wipe` seconds into the last fight. Answers how it ended and, by squad, how often each came in
// that fight.
async function play(wipe) {
  const client = await openWorld({ world: W, maps: join(tmpdir(), "no-maps-here"), auto: true, phase: MAIN });
  try {
    const came = {};
    let died = false;
    const { entered, setSquad } = client;
    client.entered = (m) => {
      entered.call(client, m);
      if (wipe === undefined || m.index !== BOSS || died) return;
      client.later(wipe, () => {
        assert.equal(client.phase, BOSS, "still in the last fight");
        died = true;
        client.act({ do: "wipe" });
      });
    };
    client.setSquad = (key, state) => {
      setSquad.call(client, key, state);
      if (state.state === "placed" && (died || wipe === undefined)) came[client.name(key)] = (came[client.name(key)] ?? 0) + 1;
    };
    client.run(900);
    return { outcome: client.outcome, came };
  } finally {
    client.close();
  }
}

describe("A Kell Rising, the den after a wipe (simulated player)", { skip }, () => {
  for (const wipe of [1, 3, 5]) {
    it(`the mission ends after a wipe ${wipe} s into the last fight, and Skolas does not come again`, async () => {
      const { outcome, came } = await play(wipe);
      assert.equal(outcome, "complete");
      assert.ok(came.mesa_captain_spear_squad >= 1, "the mesa's captain is back");
      assert.ok(came["pit_captain_spear_squads[0]"] >= 1, "the pit comes to its last round");
      assert.equal(came.skolas_squad, undefined);
    });
  }
  it("without a wipe the captain comes once: the second call wakes nothing", async () => {
    const { outcome, came } = await play();
    assert.equal(outcome, "complete");
    assert.equal(came.mesa_captain_spear_squad, 1);
    assert.equal(came["pit_captain_spear_squads[0]"], 1);
  });
});
