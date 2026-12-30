// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// A wipe in a phase that waits for enemies of the phase before: Restoration's Vandals still stand and come back, Regicide's King may have
// fallen already and stays down. Either way the mission has to end. The same for a wipe in A New Den's last fight, in its first group and in its
// second: the fight starts again with the first.

import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet, synthesiseLifetimeBinders } from "../src/scripts.mjs";
import { ActivitySession, bundlesPathFor, readBundlesFile } from "../src/session.mjs";
import { clientReporter } from "../tools/test-support/client_reports.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");

for (const [world, phaseIndex, waits, wipes = [4], first, second] of [["act_cosmo_m0_5_hangar", 1, 2], ["mission_topknot", 7, 8],
  ["quest_oxygen", 2, 3, [4, 28], "quest_encounter_skirmish00.anchor_squads[0]", "quest_encounter_wave01.primary_squads[1]"]]) {
  const content = bundlesPathFor(world, process.env);
  const skip = !findBullshcript() ? "no built BullShcript checkout" : !content ? "no content export (set D1_BUNDLES_DIR)" : false;
  describe(`${world}: a wipe in the phase that waits (replay with a reporting client)`, { skip }, () => {
    for (const after of [undefined, ...wipes]) {
      it(after === undefined ? "ends without a wipe" : `ends after a wipe ${after} s into it`, async () => {
        const bs = await loadBullshcript();
        const bundles = readBundlesFile(content);
        const { scripts } = synthesiseLifetimeBinders(ScriptSet.fromDir(bs.api, join(SCRIPTS, world)), bundles);
        const assist = { kinds: new Set(["trigger", "interactable", "cinematic", "ready", "destructible"]), seconds: 5 };
        const session = await ActivitySession.create({ activity: world, assist, bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), phaseIndex, scripts });
        const client = clientReporter(session, bundles, { fall: 15 });
        let phase;
        let started = 0;
        let since = 0;
        let done = false;
        const came = [];
        const nameOf = (item) => bundles.bundles.find((b) => b.bundle >>> 0 === item.bundle >>> 0)?.rows.find((r) => r.typeIndex === item.typeIndex)?.name;
        const take = (out) => {
          for (const m of out) {
            if (m.type === "phase") {
              phase = m.index;
              if (phase === waits) started += 1;
            }
            for (const c of m.type === "rows" && first ? m.changes : []) {
              const name = c.kind === "squad" && c.state.bodies > 0 ? nameOf(c.item) : undefined;
              if ([first, second].includes(name) && came.at(-1) !== name) came.push(name);
            }
            if (m.type === "activity_complete" || m.type === "ended") done = true;
          }
          client.observe(out);
        };
        take(session.handle({ type: "start" }));
        take(session.handle({ key: "0", type: "player_spawned" }));
        const hz = session.tickHz ?? 10;
        for (let i = 1; i <= 900 * hz && !done; i++) {
          take(session.handle({ now: i, type: "tick" }));
          if (phase === waits && ++since === after * hz) take(session.handle({ type: "hard_wipe" }));
        }
        assert.equal(started, after === undefined ? 1 : 2, "the phase ran, and again after the wipe");
        assert.ok(done, "the mission ends");
        if (first) assert.deepEqual(came, after === 28 ? [first, second, first, second] : [first, second], "the first group, then the second");
      });
    }
  });
}
