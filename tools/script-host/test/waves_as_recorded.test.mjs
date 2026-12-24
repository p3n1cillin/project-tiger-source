// A group arrives when the original sent it (tools/strike-gen/waves.tsv): every row the scripts follow is walked in the committed script, and
// in none does a full kill wait on the earlier group stand before the later squad's placement. A row the scripts do not follow names one of
// the reasons below. Offline: it reads script text only and says nothing about how a fight plays in game.

import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { applyWaves, rows, scriptDir } from "../tools/strike-gen/waves.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");

// Why a row is not followed.
const LEFT = new Set([
  "a boss or the last fight", // never moved
  "a step between the two groups", // a named major's fall, an objective, a door or a flag stands between them
  "the earlier group is waited on elsewhere", // by another thread
  "placed by the script's own helper, loop or branch",
  "placed more than once",
  "our script has no trigger between them",
  "no later wait to hold the earlier group",
  "not the next wave of the same round", // Prison of Elders
  "arena: the recording is of another level",
  "arena: a squad is used in an earlier round, its recorded birth is that one",
  "chain: not recorded standing together with a group before it",
  "chain: more standing at once than any recording shows",
  "raid scripts changed on another branch", // moon_raid_1, raid_promise
]);

const read = (file) => readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const escape = (s) => s.replace(/[[\]]/g, "\\$&");
// a squad as a list may name it: itself, or the whole array it is an element of
const named = (text, ref) => {
  const base = ref.replace(/\[\d+\]$/, "");
  const whole = base !== ref && new RegExp(`^static_array<squad, \\d+> ${base}$`, "m").test(text);
  return new RegExp(`(?<![\\w.])(?:${escape(ref)}${whole ? `|${base}(?![\\w[])` : ""})(?![\\w[])`);
};

// The line that holds the row back, or null: a full kill wait on an earlier squad above the later squad's placement, in its def or script.
function held(text, row) {
  const later = named(text, row.later);
  const places = new RegExp(`^ +(?:place_group|place_squads|place_arrays|fight)\\(.*${later.source}|^ +${escape(row.later)}(?:__\\w+)?\\.place\\(\\)`);
  const loop = new RegExp(`^ +for \\w+ in ${escape(row.later.replace(/\[\d+\]$/, ""))}:`);
  for (const block of text.split(/^(?=(?:def|script) )/m)) {
    const lines = block.split("\n");
    const at = lines.findIndex((l) => places.test(l) || loop.test(l));
    if (at < 0) continue;
    return lines.slice(0, at).find((l) => /^ {4}(?:sleep_until\((?:group|squads)_dead\(|fight\()/.test(l) && row.earlier.some((e) => named(text, e).test(l))) ?? null;
  }
  return "not placed";
}

describe("waves arrive when the original sent them", () => {
  const all = rows();
  const followed = all.filter((r) => !r.left);

  it("every row that is not followed names a listed reason", () => {
    assert.deepEqual([...new Set(all.filter((r) => r.left && !LEFT.has(r.left)).map((r) => r.left))], []);
    assert.ok(followed.length >= 300, `${followed.length} rows followed`);
  });

  it("no followed pair is held back by a wait on the earlier group", () => {
    const bad = [];
    for (const r of followed.filter((r) => r.world !== "arena_champion")) {
      const line = held(read(join(scriptDir(SCRIPTS, r.world, r.script), r.script)), r);
      if (line) bad.push(`${r.world}/${r.script} ${r.later} after ${r.earlier.join("+")} (${r.how}): ${line.trim().slice(0, 80)}`);
    }
    assert.deepEqual(bad, []);
  });

  it("Prison of Elders: the round's next wave does not wait for the whole wave before it", () => {
    for (const r of followed.filter((r) => r.world === "arena_champion")) {
      const dir = scriptDir(SCRIPTS, r.world, r.script);
      const faction = read(join(dir, r.script));
      const wave = [...faction.matchAll(/^def (r\d+)_wave(\d)\(\):\n(?: {4}.*\n)*? {4}place_\w+\((.*)\)$/gm)].find((m) => named(faction, r.later).test(m[3]));
      assert.ok(wave, `${r.script} ${r.later}`);
      const phase = read(join(dir, readdirSync(dir).find((f) => f.endsWith("_mission2.esp"))));
      const [handle, round, k] = [r.script.replace(/\.es$/, ""), wave[1], Number(wave[2])];
      const to = phase.indexOf(`${handle}.${round}_wave${k}()`);
      assert.ok(to > 0);
      assert.ok(!phase.slice(0, to).includes(`sleep_until(${handle}.${round}_wave${k - 1}_down())`), `${r.script} ${round} wave ${k}`);
    }
  });

  it("every squad helper a script calls is one it defines", () => {
    const bad = [];
    for (const f of readdirSync(SCRIPTS, { recursive: true }).map(String).filter((f) => f.endsWith(".es"))) {
      const text = read(join(SCRIPTS, f));
      for (const helper of ["place_group", "place_squads", "group_dead", "squads_dead", "squads_low", "fight"]) {
        if (new RegExp(`^ .*(?<![\\w.])${helper}\\(`, "m").test(text) && !new RegExp(`^def ${helper}\\(`, "m").test(text)) bad.push(`${f}: ${helper}`);
      }
    }
    assert.deepEqual(bad, []);
  });

  it("applying the rows again changes nothing", () => {
    const copy = mkdtempSync(join(tmpdir(), "waves-"));
    try {
      cpSync(SCRIPTS, copy, { recursive: true });
      const why = applyWaves(copy, all);
      assert.deepEqual([...why.values()].filter((w) => w && !LEFT.has(w)), []);
      const changed = readdirSync(SCRIPTS, { recursive: true }).map(String)
        .filter((f) => /\.(es|esu|esp)$/.test(f) && read(join(SCRIPTS, f)) !== read(join(copy, f)));
      assert.deepEqual(changed, []);
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  });
});
