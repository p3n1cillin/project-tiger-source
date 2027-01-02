// SPDX-FileCopyrightText: Copyright 2027 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A player's game reports other squads but never shows the ones named here: the step still ends (the Black Garden's gate, 1 January 2027, did
// not; mars_m07_valley.test.mjs). Offline, synthetic: not in-game.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findBullshcript } from "../src/bullshcript.mjs";
import { bundlesPathFor } from "../src/session.mjs";
import { openWorld } from "../tools/sandbox.mjs";

const skip = !bundlesPathFor("act_mars_m01_valley") ? "no content export (set D1_BUNDLES_DIR)" : !findBullshcript() ? "no built BullShcript checkout" : false;

// [world, step (from 0), the squads never shown]
const CASES = [
  ["act_cosmo_m1_dome_a", 1, /^sq_hive_upper_wizard01$/],
  ["act_mars_m01_valley", 4, /^sq_boss_psion_/],
  ["act_mars_m05_warbase", 4, /^sq_wave_1_/],
  ["act_mars_m06_subway", 6, /^pf_warp_gate3\._squad/],
  ["act_moon_m5_strength", 6, /^sq_dark_ritual$/],
  ["mission_souvenir", 4, /^taken_(?!left_tower|right_tower)/],
];

describe("a step goes on without squads the game never shows", { skip }, () => {
  for (const [world, step, hidden] of CASES) {
    it(`${world}, step ${step + 1}`, async () => {
      const client = await openWorld({ world, phase: step, auto: true, maps: "/nonexistent" });
      try {
        // somebody was reported before this step
        for (const r of client.rows.values()) {
          if (client.session.reportFlow.on) break;
          if (r.kind === "squad" && !hidden.test(r.name)) client.input({ type: "squad_alive", bundle: r.bundle, type_index: r.row.typeIndex, count: 1 });
        }
        const unseen = new Set();
        const { stand } = client;
        client.stand = (key, ...rest) => (hidden.test(client.name(key)) ? unseen.add(key) : stand.call(client, key, ...rest));
        while (!client.outcome && client.phase === step && client.t < 900) client.tick();
        assert.ok(unseen.size > 0, "the squads were placed");
        assert.ok(client.outcome === "complete" || client.phase > step, `still in the step after ${client.t} s: ${client.waits.map((w) => w.on).join("; ")}`);
      } finally {
        client.close();
      }
    });
  }
});
