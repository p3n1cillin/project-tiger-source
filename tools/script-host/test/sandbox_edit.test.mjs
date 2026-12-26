// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { addItem, addStep, allSteps, moveItemTo, removeItem } from "../sandbox/draft_ops.js";
import { editDraft, outline, patch, undoDraft, unified } from "../src/sandbox_edit.mjs";
import { changedFiles, loadDraft, readWorld, saveDraft, takeApart } from "../src/sandbox_mission.mjs";
import { CLI, SCRIPTS } from "../tools/sandbox-cli.mjs";

const lines = (text) => text.replace(/\r/g, "").replace(/\n$/, "").split("\n");

// The patch put on the old text; every context and removed line must be there.
function apply(old, diff) {
  const a = lines(old);
  const out = [];
  let at = 0;
  for (const line of diff.split("\n").slice(2, -1)) {
    const hunk = /^@@ -(\d+),(\d+) /.exec(line);
    if (hunk) {
      const from = Number(hunk[1]) - (Number(hunk[2]) ? 1 : 0);
      out.push(...a.slice(at, from));
      at = from;
    } else if (line[0] === "+") out.push(line.slice(1));
    else {
      assert.equal(a[at], line.slice(1));
      if (line[0] === " ") out.push(a[at]);
      at++;
    }
  }
  return [...out, ...a.slice(at)];
}

describe("sandbox edits", () => {
  it("makes a diff that gives the new text", () => {
    const a = Array.from({ length: 30 }, (_, i) => `line ${i}`);
    for (const b of [a.slice(1), a.slice(0, -1), ["new", ...a], [...a, "new"], a.filter((_, i) => i !== 5 && i !== 20), [...a.slice(10), ...a.slice(0, 10)]]) {
      assert.deepEqual(apply(a.join("\n"), unified("f", a.join("\n"), b.join("\n"))), b);
    }
    assert.equal(unified("f", "a\r\nb\r\n", "a\nb\n"), "");
  });

  it("gives a removal in every world as a patch against its own scripts", () => {
    const worlds = readdirSync(SCRIPTS).filter((w) => existsSync(join(SCRIPTS, w, "es")));
    let patched = 0;
    let placing = 0; // worlds whose phases place a group or an object themselves
    for (const world of worlds) {
      const dir = join(SCRIPTS, world);
      const info = readWorld(dir, world);
      const whole = takeApart(info, "walk");
      assert.equal(patch(whole, dir), "", world);
      const items = allSteps(whole).flatMap(({ step }) => step.items);
      const own = items.find((i) => /^\w+\.(place|create)\(\)$/.test(i.code));
      if (own) placing++;
      const item = own ?? items.find((i) => /^[\w.()]+$/.test(i.code));
      if (!item) continue;
      const draft = removeItem(whole, item.id);
      const text = patch(draft, dir);
      assert.ok(text.includes(`\n-    ${item.code}\n`), `${world}: ${item.code}`);
      assert.match(text, /^# .*generator.*\n# \w+: removed /, world);
      assert.doesNotMatch(text, /mission sandbox\.|draft-step/, world);
      const { files } = changedFiles(draft, dir);
      for (const diff of text.split(/^(?=--- a\/)/m).slice(1)) {
        const path = diff.split("\n")[0].slice(`--- a/ps4/scripts/56578/${world}/`.length);
        const want = lines(files.find((f) => f.path === path).text).filter((l) => l !== "# Changed in the mission sandbox.");
        assert.deepEqual(apply(readFileSync(join(dir, path), "utf8"), diff), want, `${world} ${path}`);
      }
      patched++;
    }
    assert.ok(worlds.length > 90 && patched > 90 && placing > 20, `${patched} patched, ${placing} placing, of ${worlds.length}`);
    console.log(`${patched} of ${worlds.length} worlds patched; ${placing} place a group or object in a phase itself`);
  });

  it("moves an item between steps of its phase only, and undoes what is still the last change", () => {
    const data = mkdtempSync(join(tmpdir(), "sbedit-"));
    try {
      const dir = join(SCRIPTS, "strike_vampire");
      let draft = takeApart(readWorld(dir, "strike_vampire"), "tt");
      const [first, other] = [draft.phases[0], draft.phases[1]];
      const item = first.steps[0].items[0];
      draft = addStep(draft, first.steps[0].id);
      const added = draft.phases[0].steps[1].id;
      saveDraft(data, draft);
      assert.throws(() => undoDraft(data, "tt"), /nothing to undo/);
      assert.throws(() => editDraft(data, "tt", (d) => moveItemTo(d, item.id, other.steps[0].id)), /stays in its phase/);
      editDraft(data, "tt", (d) => moveItemTo(d, item.id, added));
      assert.equal(loadDraft(data, "tt").phases[0].steps[1].items[0].code, item.code);
      assert.match(patch(loadDraft(data, "tt"), dir), /# \w+: moved |\n-    /);
      undoDraft(data, "tt");
      assert.deepEqual(loadDraft(data, "tt"), draft);
      editDraft(data, "tt", (d) => removeItem(d, item.id));
      saveDraft(data, addItem(loadDraft(data, "tt"), added, { code: "sleep(1)" }));
      assert.throws(() => undoDraft(data, "tt"), /changed in the page/);
      assert.ok(outline(loadDraft(data, "tt")).some((l) => l.includes("Wait 1 seconds")));
    } finally {
      rmSync(data, { recursive: true, force: true });
    }
  });

  it("works from the command line", () => {
    const data = mkdtempSync(join(tmpdir(), "sbedit-"));
    try {
      const run = (...args) => execFileSync(process.execPath, [CLI, ...args, "--draft", "cc"], { env: { ...process.env, D1_SANDBOX_DATA: data }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
      run("take", "--world", "strike_vampire");
      assert.throws(() => run("take", "--world", "strike_vampire"), /already a draft/);
      const [, id, code] = /^ {2}(i\d+) {2}(\w+)/m.exec(run("steps"));
      assert.ok(id && code);
      assert.equal(run("diff"), "");
      run("remove", "--item", id);
      assert.match(run("diff"), /^# strike_vampire, draft cc\./);
      assert.ok(existsSync(join(data, "drafts", "cc", "build", "es")));
      run("undo");
      assert.equal(run("diff"), "");
      assert.throws(() => run("add", "--step", "s1", "--place", "no_such_group"), /has no squad named/);
    } finally {
      rmSync(data, { recursive: true, force: true });
    }
  });
});
