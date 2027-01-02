// SPDX-FileCopyrightText: Copyright 2027 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

import { strict as assert } from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { findBullshcript } from "../src/bullshcript.mjs";
import { limitScripts } from "../src/script_limits.mjs";
import { Sidecar } from "../src/sidecar.mjs";
import { writeSyntheticDir } from "./synthetic.mjs";

test("a draft that never stops, or takes all the memory, breaks off and says so", { skip: findBullshcript() ? false : "no built BullShcript checkout" }, async () => {
  const own = writeSyntheticDir();
  try {
    const path = join(own.dir, "es/testland/test_cine/test_cine_mission2.esp");
    writeFileSync(path, readFileSync(path, "utf8").replace("script main():\n", "script main():\n    while true:\n        n = 1\n"));
    // each look at the clock is a minute later; then each look at the memory finds it full
    const run = async (limits, heap) => {
      const out = [];
      const car = new Sidecar({ write: (m) => out.push(m), env: { ...process.env, D1_SCRIPTS_DIR: own.dir } });
      const send = (msg) => car.line(JSON.stringify(msg));
      await send({ type: "hello", activity: "test_cine", phase_index: 1 });
      let clock = 0;
      limitScripts(car.session, limits, () => (clock += 60_000), heap);
      await send({ type: "start" });
      await send({ type: "player_spawned", key: "1" });
      await send({ type: "tick", now: 1 });
      return out.filter((m) => /failed: /.test(m.text ?? "")).map((m) => m.text).join();
    };
    assert.match(await run({ ms: 1000, bytes: Infinity }, () => 0), /took longer than 1 s/);
    let used = 0;
    assert.match(await run({ ms: Infinity, bytes: 5 * 1024 * 1024 }, () => (used += 10 * 1024 * 1024)), /more than 5 MB/);
  } finally {
    own.cleanup();
  }
});
