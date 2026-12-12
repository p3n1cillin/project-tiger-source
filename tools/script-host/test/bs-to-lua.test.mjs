// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// tools/bs-to-lua.mjs on small scripts written for these tests (none from any game or
// reconstructed script), and on one committed world. Offline: it checks what BullShcript's
// compiler emits and that compileLua accepts it, nothing about a game. Skips without a
// built BullShcript checkout.

import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { bsToLua, SCRIPTS_56578, summarise, worldDirs, writeWorld } from "../tools/bs-to-lua.mjs";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { ScriptSet } from "../src/scripts.mjs";

const skip = findBullshcript() ? false : "no built BullShcript checkout (set D1_TIGER_DIR)";
if (skip) console.log(`# skipped: ${skip}`);

function world(files) {
  const dir = mkdtempSync(join(tmpdir(), "bs2lua-"));
  for (const [path, text] of Object.entries(files)) {
    const full = join(dir, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
  }
  return dir;
}

describe("bs-to-lua", { skip }, () => {
  it("emits Lua with the class shape for a small .esp, and compileLua accepts it", async () => {
    const dir = world({
      "es/tw/tw_mission1.esp": "script init(): pass\n\nscript main():\n    print(\"hello\")\n",
      "es/utility_scripts/tw_util.esu": "def twice(x):\n    return x + x\n",
    });
    try {
      const bs = await loadBullshcript();
      const result = bsToLua(bs, ScriptSet.fromDir(bs.api, dir));
      assert.deepEqual(result.diagnostics.filter((d) => d.severity === "error"), []);
      const names = result.decls.map((d) => d.decl).sort();
      assert.deepEqual(names, ["tw_mission1", "tw_util"]);
      const mission = result.decls.find((d) => d.decl === "tw_mission1");
      assert.equal(mission.source, "es/tw/tw_mission1.esp");
      assert.match(mission.lua, /^local _M = \{\}/);
      assert.match(mission.lua, /function _M\.instance:main_d_execute_impl\(\)/);
      assert.match(mission.lua, /return _M\s*$/);
      assert.ok(result.decls.every((d) => d.luaOk), "compileLua accepts every output");
      assert.ok(mission.lineMap.length > 1);
      const out = join(dir, "out");
      writeWorld(result, out, "tw");
      const index = JSON.parse(readFileSync(join(out, "index.json"), "utf8"));
      assert.equal(index.files.length, 2);
      for (const f of index.files) {
        assert.ok(existsSync(join(out, f.file)));
        assert.equal(f.luaOk, true);
      }
      assert.equal(summarise("tw", result).failures, 0);
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  });

  it("reports a broken script with its path and line", async () => {
    const dir = world({
      "es/tw/tw_bad_mission1.esp": "script main():\n    x = = 1\n",
    });
    try {
      const bs = await loadBullshcript();
      const result = bsToLua(bs, ScriptSet.fromDir(bs.api, dir));
      const errors = result.diagnostics.filter((d) => d.severity === "error");
      assert.ok(errors.length > 0, "an error diagnostic");
      assert.match(errors[0].text, /^es\/tw\/tw_bad_mission1\.esp:\d+: error: /);
      assert.ok(summarise("tw", result).failures > 0);
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  });

  it("compiles a whole committed world with no failures", async () => {
    const bs = await loadBullshcript();
    const name = "act_cosmo_m0_highway";
    assert.ok(worldDirs().includes(name));
    const result = bsToLua(bs, ScriptSet.fromDir(bs.api, join(SCRIPTS_56578, name)));
    const s = summarise(name, result);
    assert.ok(s.decls > 0);
    assert.equal(s.failures, 0);
  });
});
