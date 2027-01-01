// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Fallen S.A.B.E.R. (strike_reliquary): who comes to the war satellite is drawn once a mission, and is the same after the team dies there.
// Played by the mission sandbox's simulated player. Offline and synthetic. Needs BullShcript and the private content export.

import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { findBullshcript } from "../src/bullshcript.mjs";
import { bundlesPathFor } from "../src/session.mjs";
import { openWorld } from "../tools/sandbox.mjs";

const W = "strike_reliquary", SHORE = 1;
const skip = !findBullshcript() ? "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)" : !bundlesPathFor(W, process.env) ? "no content export (set D1_BUNDLES_DIR)" : false;
if (skip) console.log(`# the race after a wipe skipped: ${skip}`);

it("the same race comes back after each of four wipes", { skip }, async () => {
  const client = await openWorld({ world: W, maps: join(tmpdir(), "no-maps-here"), auto: true, phase: SHORE });
  try {
    const came = [];
    const { setSquad } = client;
    client.setSquad = (key, state) => {
      setSquad.call(client, key, state);
      const race = /^sq_(fallen_|taken_|)warsat_wave1$/.exec(client.name(key))?.[1];
      if (state.state !== "placed" || race === undefined || came.length >= 5) return;
      came.push(race || "hive");
      if (came.length < 5) client.later(2, () => client.act({ do: "wipe" }));
    };
    client.run(300);
    assert.equal(came.length, 5, "the first wave, and again after each wipe");
    assert.equal(new Set(came).size, 1, came.join(" "));
  } finally {
    client.close();
  }
});
