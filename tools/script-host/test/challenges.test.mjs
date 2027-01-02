// SPDX-FileCopyrightText: Copyright 2027 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Every new challenge, in areas of real missions, compiles and can be played to its end by the simulated player.

import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { areaOf, challenge, CHALLENGES, possible } from "../sandbox/challenges.js";
import { allSteps } from "../sandbox/draft_ops.js";
import { findBullshcript } from "../src/bullshcript.mjs";
import { listRows } from "../src/sandbox_client.mjs";
import { checkShape, compile, declarable, playedPhases, readWorld, takeApart, usesOf } from "../src/sandbox_mission.mjs";
import { SCRIPTS } from "../tools/sandbox-cli.mjs";
import { headless, openWorld } from "../tools/sandbox.mjs";

const skip = !findBullshcript() ? "no built BullShcript checkout" : !process.env.D1_BUNDLES_DIR ? "needs the content export (D1_BUNDLES_DIR): stand-in rows have no enemy groups" : false;

async function areas(world) {
  const info = readWorld(join(SCRIPTS, world), world);
  const draft = takeApart(info, "new");
  const phases = info.phases.map((p) => p.phase);
  const client = await openWorld({ world, maps: "none" });
  const rows = listRows(client.session).map((r) => ({ ...r, declare: declarable(r, phases) }));
  client.close();
  const uses = Object.fromEntries(allSteps(draft).flatMap(({ step, phase }) => step.items.map((i) => [i.id, usesOf(info, phase, i.code)])));
  return { info, draft, of: (phase) => areaOf(draft, phase, uses, rows) };
}

test("each challenge plays to its end", { skip }, async () => {
  const tmp = mkdtempSync(join(tmpdir(), "d1-challenge-"));
  const played = new Set();
  try {
    for (const [world, phase] of [["strike_pandora", "pandora_block_goto_phase"], ["strike_starfish", "phase06"], ["mission_toaster", "assassinate_hold_phase"],
      ["arena_angelfish", "phase_prison_angelfish_round2"]]) {
      const { info, draft, of } = await areas(world);
      const area = of(phase);
      for (const kind of Object.keys(CHALLENGES).filter((k) => possible(k, area))) {
        const made = challenge(draft, kind, phase, area);
        checkShape(made, info);
        assert.deepEqual(playedPhases(made), [phase]);
        compile(made, join(SCRIPTS, world), join(tmp, kind));
        const { summary, findings } = await headless({ world, maps: "none", scripts: join(tmp, kind), limit: 1200 });
        assert.equal(summary.outcome, "complete", `${world} ${kind}: ${JSON.stringify(findings.at(-1))}`);
        assert.equal(summary.compileErrors, undefined);
        played.add(kind);
      }
    }
    assert.deepEqual([...played].sort(), Object.keys(CHALLENGES).sort());
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("groups hide far apart, a course goes to the nearest, and no area is asked for what it has not", () => {
  const at = (...xs) => xs.map((x, i) => ({ name: `r${i}`, at: [x, 0, 0] }));
  const names = (steps) => steps.flatMap(([, items]) => items.map((i) => i.do?.row ?? i.wait.conds[0].row));
  assert.deepEqual(names(CHALLENGES.race.steps({ triggers: at(0, 90, 10, 50) })), ["r0", "r2", "r3", "r1"]);
  assert.equal(names(CHALLENGES.hide.steps({ squads: at(0, 1, 2, 100) }))[1], "r3");
  assert.equal(possible("race", { squads: [], triggers: at(0), tough: [] }), false);
});
