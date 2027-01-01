// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

import assert from "node:assert/strict";
import { it } from "node:test";
import { GhostScans, installGhostScanVerbs } from "../src/ghost_scans.mjs";

it("knows a Ghost's scan by its number: one of before is not one of now", () => {
  const commands = {}, sent = [];
  installGhostScanVerbs({ nativeRegistry: { verb: (name, handler) => (commands[name] = (self, ...args) => handler(self, args, name)) } });
  const writer = { note: () => {}, set: (row, change) => sent.push([row.typeIndex, change.kind, change.state.enabled, change.state.epoch]) };
  const bundles = [{ bundle: 9, rows: [{ typeId: 4, typeIndex: 1, name: "gl" }, { typeId: 63, typeIndex: 5, name: "gl" }, { typeId: 63, typeIndex: 6, name: "list[2]" }] }];
  const scans = new GhostScans({ writer }, bundles, (bundle, index) => `${bundle}:${index}`);
  const gl = { path: "gl", types: { GhostLink: 63 }, writer };
  commands.start_scan(gl);
  assert.equal(commands.is_scanned(gl), false, "no row yet");
  commands.bind_scan(gl, "0x9", "gl");
  const say = (done, epoch) => scans.take({ done, epoch }, { bundle: 9, typeIndex: 5 });
  commands.start_scan(gl);
  assert.equal(commands.is_scanned(gl), false);
  say(true, 1);
  assert.equal(commands.is_scanned(gl), true);
  commands.start_scan(gl);
  assert.equal(commands.is_scanned(gl), false, "the last run's");
  say(true, 2);
  assert.equal(commands.is_scanned(gl), true);
  commands.stop_scan(gl);
  assert.deepEqual(sent, [[5, "ghostLink", true, 1], [5, "ghostLink", true, 2], [5, "ghostLink", false, 2]]);
  commands.bind_scan(gl, "0x9", "list", 2);
  assert.equal(gl.row.typeIndex, 6);
});

it("offers an enabled link nobody's Ghost has said anything of again on an arrival, and stops once it speaks of it", () => {
  const commands = {}, sent = [];
  installGhostScanVerbs({ nativeRegistry: { verb: (name, handler) => (commands[name] = (self, ...args) => handler(self, args, name)) } });
  const writer = { note: () => {}, set: (row, change) => sent.push([row.typeIndex, change.kind, change.state.enabled, change.state.epoch]) };
  const bundles = [{ bundle: 9, rows: [{ typeId: 63, typeIndex: 5, name: "gl" }] }];
  const scans = new GhostScans({ writer, now: 0 }, bundles, (bundle, index) => `${bundle}:${index}`);
  const gl = { path: "gl", types: { GhostLink: 63 }, writer };
  commands.bind_scan(gl, "0x9", "gl");
  // before the offer nothing goes out, and a link it has stopped stays stopped
  scans.arrived();
  commands.start_scan(gl);
  commands.stop_scan(gl);
  scans.arrived();
  assert.deepEqual(sent, [[5, "ghostLink", true, 1], [5, "ghostLink", false, 1]]);
  // offered again, a new number: the client was moving when the first was made
  commands.start_scan(gl);
  scans.arrived();
  assert.deepEqual(sent, [[5, "ghostLink", true, 1], [5, "ghostLink", false, 1], [5, "ghostLink", true, 2], [5, "ghostLink", true, 3]]);
  // it says the number back: a scan under way is not cut
  scans.take({ done: false, epoch: 3 }, { bundle: 9, typeIndex: 5 });
  scans.arrived();
  assert.deepEqual(sent, [[5, "ghostLink", true, 1], [5, "ghostLink", false, 1], [5, "ghostLink", true, 2], [5, "ghostLink", true, 3]]);
  // finished: never offered again
  scans.take({ done: true, epoch: 3 }, { bundle: 9, typeIndex: 5 });
  assert.equal(commands.is_scanned(gl), true);
  scans.arrived();
  assert.deepEqual(sent, [[5, "ghostLink", true, 1], [5, "ghostLink", false, 1], [5, "ghostLink", true, 2], [5, "ghostLink", true, 3]]);
  commands.stop_scan(gl);
  scans.arrived();
  assert.deepEqual(sent, [[5, "ghostLink", true, 1], [5, "ghostLink", false, 1], [5, "ghostLink", true, 2], [5, "ghostLink", true, 3], [5, "ghostLink", false, 3]]);
});

// The reported S.A.B.E.R. run (build 56578): the client entered area 128 one second before the door's start_scan(), so the offer
// went out while it was still taking the area's rows and nothing re-offered it. The repeat waits the host's arrival cushion
// (script_bridge.rs DEFAULT_ARRIVAL_CUSHION_S) after the arrival.
it("offers a link again once when its start_scan() went out within the arrival cushion and the client stays silent", () => {
  const commands = {}, sent = [];
  installGhostScanVerbs({ nativeRegistry: { verb: (name, handler) => (commands[name] = (self, ...args) => handler(self, args, name)) } });
  const writer = { note: () => {}, set: (row, change) => sent.push([row.typeIndex, change.kind, change.state.enabled, change.state.epoch]) };
  const runtime = { writer, now: 0 };
  const bundles = [{ bundle: 9, rows: [{ typeId: 63, typeIndex: 5, name: "gl" }] }];
  const scans = new GhostScans(runtime, bundles, (bundle, index) => `${bundle}:${index}`);
  const gl = { path: "gl", types: { GhostLink: 63 }, writer };
  commands.bind_scan(gl, "0x9", "gl");
  scans.arrived(0);
  runtime.now = 1; // the offer one second after the arrival, as in the reported run
  commands.start_scan(gl);
  assert.deepEqual(sent, [[5, "ghostLink", true, 1]]);
  runtime.now = 19;
  scans.tick();
  assert.deepEqual(sent, [[5, "ghostLink", true, 1]], "not before the cushion is up");
  runtime.now = 20;
  scans.tick();
  assert.deepEqual(sent, [[5, "ghostLink", true, 1], [5, "ghostLink", true, 2]], "a new number, once");
  runtime.now = 40;
  scans.tick();
  assert.deepEqual(sent, [[5, "ghostLink", true, 1], [5, "ghostLink", true, 2]], "never a third time");
});

it("does not repeat an offer the client's Ghost has spoken of", () => {
  const commands = {}, sent = [];
  installGhostScanVerbs({ nativeRegistry: { verb: (name, handler) => (commands[name] = (self, ...args) => handler(self, args, name)) } });
  const writer = { note: () => {}, set: (row, change) => sent.push([row.typeIndex, change.kind, change.state.enabled, change.state.epoch]) };
  const runtime = { writer, now: 0 };
  const bundles = [{ bundle: 9, rows: [{ typeId: 63, typeIndex: 5, name: "gl" }] }];
  const scans = new GhostScans(runtime, bundles, (bundle, index) => `${bundle}:${index}`);
  const gl = { path: "gl", types: { GhostLink: 63 }, writer };
  commands.bind_scan(gl, "0x9", "gl");
  scans.arrived(0);
  runtime.now = 1;
  commands.start_scan(gl);
  // a scan under way: it says the number back, done or not
  scans.take({ done: false, epoch: 1 }, { bundle: 9, typeIndex: 5 });
  runtime.now = 20;
  scans.tick();
  assert.deepEqual(sent, [[5, "ghostLink", true, 1]]);
  scans.take({ done: true, epoch: 1 }, { bundle: 9, typeIndex: 5 });
  scans.tick();
  assert.deepEqual(sent, [[5, "ghostLink", true, 1]]);
});

it("does not repeat an offer whose link was stopped before the cushion is up", () => {
  const commands = {}, sent = [];
  installGhostScanVerbs({ nativeRegistry: { verb: (name, handler) => (commands[name] = (self, ...args) => handler(self, args, name)) } });
  const writer = { note: () => {}, set: (row, change) => sent.push([row.typeIndex, change.kind, change.state.enabled, change.state.epoch]) };
  const runtime = { writer, now: 0 };
  const bundles = [{ bundle: 9, rows: [{ typeId: 63, typeIndex: 5, name: "gl" }] }];
  const scans = new GhostScans(runtime, bundles, (bundle, index) => `${bundle}:${index}`);
  const gl = { path: "gl", types: { GhostLink: 63 }, writer };
  commands.bind_scan(gl, "0x9", "gl");
  scans.arrived(0);
  runtime.now = 1;
  commands.start_scan(gl);
  commands.stop_scan(gl);
  runtime.now = 20;
  scans.tick();
  assert.deepEqual(sent, [[5, "ghostLink", true, 1], [5, "ghostLink", false, 1]]);
});

it("does not repeat an offer made long after the arrival", () => {
  const commands = {}, sent = [];
  installGhostScanVerbs({ nativeRegistry: { verb: (name, handler) => (commands[name] = (self, ...args) => handler(self, args, name)) } });
  const writer = { note: () => {}, set: (row, change) => sent.push([row.typeIndex, change.kind, change.state.enabled, change.state.epoch]) };
  const runtime = { writer, now: 0 };
  const bundles = [{ bundle: 9, rows: [{ typeId: 63, typeIndex: 5, name: "gl" }] }];
  const scans = new GhostScans(runtime, bundles, (bundle, index) => `${bundle}:${index}`);
  const gl = { path: "gl", types: { GhostLink: 63 }, writer };
  commands.bind_scan(gl, "0x9", "gl");
  scans.arrived(0);
  runtime.now = 21; // well past the arrival cushion: the client has long had the rows
  commands.start_scan(gl);
  runtime.now = 60;
  scans.tick();
  assert.deepEqual(sent, [[5, "ghostLink", true, 1]]);
});
