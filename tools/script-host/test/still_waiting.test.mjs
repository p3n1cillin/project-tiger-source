// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import assert from "node:assert/strict";
import { it } from "node:test";
import { StillWaiting } from "../src/still_waiting.mjs";

it("a step that does not end says once at 3 and once at 10 minutes what it began and still waits on", () => {
  const said = [];
  const threads = [{ name: "ambient", state: "suspended", waitingOn: "monitor a" }];
  const runtime = { debugSnapshot: () => ({ threads }), now: 0, phaseIndex: 2 };
  const w = new StillWaiting(runtime, (i) => `phase_${i}`, (line) => said.push(line));
  const run = (to) => { for (; runtime.now < to; runtime.now += 1) w.tick(); };
  run(20);
  threads.push({ name: "main", state: "suspended", waitingOn: "door is open" }, { name: "clock", state: "suspended", waitingOn: "until time 900" });
  run(1000);
  assert.deepEqual(said, [180, 600].map((s) => `still in step 2 "phase_2" after ${s} s, waiting: main on door is open`));
  runtime.phaseIndex = 3;
  run(1100);
  assert.equal(said.length, 2, "a new step starts its own clock");
});
