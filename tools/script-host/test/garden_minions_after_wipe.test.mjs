// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Black Garden (act_mars_m07_lowergarden): the waves before the first heart minotaur are woken in the cinematic's phase. A team wipe in
// the phase after it starts their bundle again, and nobody woke them, so the last fight waited for ever.
// Played by the mission sandbox's simulated player. Offline and synthetic. Needs BullShcript and the private content export.

import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { findBullshcript } from "../src/bullshcript.mjs";
import { bundlesPathFor } from "../src/session.mjs";
import { openWorld } from "../tools/sandbox.mjs";

const W = "act_mars_m07_lowergarden";
const FILM = 5, HOPDOWN = 6; // phase_lowergarden_cinematic, phase_lowergarden_hopdown
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor(W, process.env) ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# the garden's waves after a wipe skipped: ${skip}`);

for (const wipe of [undefined, 3]) {
  it(`The Black Garden's first heart fight ends ${wipe ? "after a team wipe" : "without a wipe, its waves placed once"}`, { skip }, async () => {
    const client = await openWorld({ world: W, maps: join(tmpdir(), "no-maps-here"), auto: true, phase: FILM });
    try {
      let goblins = 0, died = false;
      const { entered, setSquad } = client;
      client.entered = (m) => {
        entered.call(client, m);
        if (m.index === HOPDOWN && wipe && !died) died = client.later(wipe, () => client.act({ do: "wipe" })) ?? true;
      };
      client.setSquad = (key, state) => {
        setSquad.call(client, key, state);
        if (state.state === "placed" && client.name(key) === "sq_minions_init_goblin_a") goblins++;
      };
      while (!client.outcome && client.phase <= HOPDOWN && client.t < 900) client.tick();
      assert.ok(client.phase > HOPDOWN, `still in phase ${client.phase + 1} (${client.outcome})`);
      if (!wipe) assert.equal(goblins, 1);
    } finally {
      client.close();
    }
  });
}
