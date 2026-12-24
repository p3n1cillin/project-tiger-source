// A group arrives when the original sent it (tools/strike-gen/waves.tsv). waves.base.tsv keeps every followed block as it was before
// tools/strike-gen/waves.mjs; the shipped block must be what the step makes of that and the table, every followed row must stand in it, and
// no squad may lose its full wait. A row the scripts do not follow names one of the reasons below. Offline: it reads script text only and
// says nothing about how a fight plays in game.

import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { applyItems, applyRows, applyWaves, baseRows, decode, flags, locate, normalize, parse, rows, scriptDir } from "../tools/strike-gen/waves.mjs";

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), "../../../ps4/scripts/56578");

// Why a row is not followed.
const LEFT = new Set([
  "a boss or the last fight", // never moved
  "a trigger stands between", // a placement never crosses a trigger or area wait
  "a step between the two groups", // a named major's fall, an objective, a door, dialogue, a flag or another wait
  "the earlier group is waited on elsewhere", // by another thread or block
  "the earlier group is not placed at once",
  "placed by the script's own helper, loop or branch",
  "placed more than once",
  "our script has no trigger between them",
  "its own wait stands between",
  "part of an array placed by one loop",
  "no wait instance to count what is left",
  "the group's wait already has another limit",
  "too many at once", // more standing than the recordings show, or than 3 over before where they are not complete
  "chain: not recorded standing together with a group before it",
  "Prison of Elders: a round's waves follow its lines",
  "arena: the recording is of another level",
  "arena: a squad is used in an earlier round, its recorded birth is that one",
  "raid scripts changed on another branch", // moon_raid_1, raid_promise
]);

const read = (file) => readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const all = rows();
const followed = all.filter((r) => !r.left);
const places = (items, squad) => items.some((it) => it.kind === "place" && it.squads.includes(squad));
// the squads a block places and waits for in full afterwards
const waited = (items) => new Set(items.flatMap((it, i) => (it.kind === "place" ? it.squads.filter((s) => items.slice(i + 1).some((w) => w.kind === "wait" && w.squads.includes(s))) : [])));

// every block of waves.base.tsv with its script as shipped
const blocks = [...baseRows()].map(([key, encoded]) => {
  const [world, script, head] = key.split("\t");
  const text = read(join(scriptDir(SCRIPTS, world, script), script));
  const shipped = parse(text).blocks.find((b) => b.head.at(-1) === head);
  const base = decode(encoded);
  return { name: `${world}/${script} ${head}`, world, script, text, base, shipped: shipped?.items ?? [], rows: followed.filter((r) => r.world === world && r.script === script && places(base, r.later)) };
});

describe("waves arrive when the original sent them", () => {
  it("every row that is not followed names a listed reason", () => {
    assert.deepEqual([...new Set(all.filter((r) => r.left && !LEFT.has(r.left)).map((r) => r.left))], []);
    assert.ok(followed.length >= 150, `${followed.length} rows followed`);
  });

  it("every followed row has its block as it was", () => {
    const has = (r) => blocks.some((b) => b.world === r.world && b.script === r.script && places(b.base, r.later));
    assert.deepEqual(followed.filter((r) => !has(r)).map((r) => `${r.world}/${r.script} ${r.later}`), []);
  });

  it("each shipped block is what the step makes of the block as it was and the table", () => {
    const bad = blocks.filter((b) => {
      const made = applyItems(b.base, b.rows, flags(b.text));
      return [...made.why.values()].some(Boolean) || JSON.stringify(normalize(made.items)) !== JSON.stringify(normalize(b.shipped));
    });
    assert.deepEqual(bad.map((b) => b.name), []);
  });

  it("every followed row stands in the shipped block", () => {
    const bad = blocks.flatMap((b) => b.rows.filter((r) => !places(b.shipped, r.later) || !locate(b.shipped, r).done).map((r) => `${b.name} ${r.later}`));
    assert.deepEqual(bad, []);
  });

  it("no squad that was waited for in full loses that wait", () => {
    const bad = blocks.flatMap((b) => [...waited(b.base)].filter((s) => !waited(b.shipped).has(s)).map((s) => `${b.name} ${s}`));
    assert.deepEqual(bad, []);
  });

  it("every limit on a group is followed by the full wait on it", () => {
    const bad = [];
    for (const f of readdirSync(SCRIPTS, { recursive: true }).map(String).filter((f) => f.endsWith(".es"))) {
      for (const b of parse(read(join(SCRIPTS, f))).blocks) {
        (b.items ?? []).forEach((it, i) => {
          if (it.kind === "eased" && !b.items.slice(i + 1).some((w) => w.kind === "wait" && it.squads.every((s) => w.squads.includes(s)))) bad.push(`${f} ${b.head.at(-1)}`);
        });
      }
    }
    assert.deepEqual(bad, []);
  });

  it("every squad helper a script calls is one it defines", () => {
    const bad = [];
    for (const f of readdirSync(SCRIPTS, { recursive: true }).map(String).filter((f) => f.endsWith(".es"))) {
      const text = read(join(SCRIPTS, f));
      for (const helper of ["place_group", "place_squads", "group_dead", "squads_dead", "squads_low", "squad_gone", "fight"]) {
        if (new RegExp(`^ .*(?<![\\w.])${helper}\\(`, "m").test(text) && !new RegExp(`^def ${helper}\\(`, "m").test(text)) bad.push(`${f}: ${helper}`);
      }
    }
    assert.deepEqual(bad, []);
  });

  it("a placement written squad by squad moves with its task", () => {
    const text = `def place_group(squads):
    pass

script sc_fight():
    place_group([sq_a])
    sleep_until(group_dead([sq_a]))
    arm_squad(sq_b)
    sq_b.set_task("0x1")
    sq_b.place()
    sleep_until(group_dead([sq_b]))`;
    const out = applyRows(text, [{ later: "sq_b", earlier: ["sq_a"], how: "together", seconds: 0, left: "" }]).text;
    assert.ok(out.includes(`    place_group([sq_a])
    arm_squad(sq_b)
    sq_b.set_task("0x1")
    sq_b.place()
    sleep_until(group_dead([sq_a]))`), out);
  });

  it("applying the rows again changes nothing", () => {
    const copy = mkdtempSync(join(tmpdir(), "waves-"));
    try {
      cpSync(SCRIPTS, copy, { recursive: true });
      const why = applyWaves(copy, all);
      assert.deepEqual([...why].filter(([, w]) => w).map(([r, w]) => `${r.world} ${r.later}: ${w}`), []);
      const changed = readdirSync(SCRIPTS, { recursive: true }).map(String)
        .filter((f) => /\.(es|esu|esp)$/.test(f) && read(join(SCRIPTS, f)) !== read(join(copy, f)));
      assert.deepEqual(changed, []);
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  });
});
