#!/usr/bin/env node
// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// What the voice lines of a world say, for whoever has to find their moment in a mission: each sequence row of one bundle with its
// length, and each line in it with its speaker (a hash), its length and its subtitle, read from the owned packages.
//
//   node tools/script-host/tools/voice-lines.mjs <packages> <world> <bundle, e.g. ed59edab>
//
// It only prints. Subtitles are game text: do not commit them, a script says in its own words what a line is about.
//
// Known from build 56578's packages, found by reading them: a sequence row's blueprint names its parts (class 0x80800861), and a
// part has one record per line (0x808007aa: the line's hash at +0x04, seconds at +0x18, the speaker at +0x24, the sound tag at +0x28,
// the subtitles tag at +0x2c). A line without a sound tag was cut. The subtitles tag (0x8080035a) holds the line hashes and one bank
// per language, English first; a bank's text is UTF-8 with every
// character lowered by a number each piece names (decodePart).
// Lines said one after the other lie in a block of the class 0x808003be, whose seconds (+0x08) are the row's. All 277 rows with speech
// and no length have several lines and a block of the class 0x80800850. By their words they are other ways to say the same, and the
// transcripts of three missions have one of each: so the game says one of them (inferred).

import { pathToFileURL } from "node:url";
import { EMPTY, hex, loadGibbon, openSet } from "../../ps4_setup/d1-worlds.mjs";
import { BundleReader, readScenarios } from "./export-bundles.mjs";

const PART = 0x80800861;
const LINE = 0x808007aa;
const SEQUENCE = 0x808028da;

// A block's items: a count at `at`, and 8 bytes on an offset from its own place to the block, whose items start 16 bytes in.
const items = (data, at) => ({ count: data.readUInt32LE(at), start: at + 8 + Number(data.readBigInt64LE(at + 8)) + 16 });

// One piece of a text: its characters, each raised by the piece's own number.
export function decodePart(data, at) {
  const from = at + 8 + Number(data.readBigInt64LE(at + 8));
  const raise = data.readUInt8(at + 0x18);
  const text = data.subarray(from, from + data.readUInt16LE(at + 0x14)).toString("utf8");
  return [...text].map((c) => String.fromCodePoint(c.codePointAt(0) + raise)).join("");
}

// The texts of a bank in the order of its hashes: each is a row of pieces.
export function bankTexts(bank) {
  const { count, start } = items(bank, 0x48);
  return Array.from({ length: count }, (_, i) => {
    const at = start + 16 * i;
    const first = at + Number(bank.readBigInt64LE(at));
    return Array.from({ length: bank.readUInt32LE(at + 8) }, (_, j) => decodePart(bank, first + 32 * j)).join("");
  });
}

// line hash -> English text
export function subtitles(set, tag) {
  const data = set.try_read_tag(tag);
  const bank = data && set.try_read_tag(data.readUInt32LE(0x18));
  if (!bank) return new Map();
  const { start } = items(data, 0x08);
  return new Map(bankTexts(bank).map((text, i) => [data.readUInt32LE(start + 4 * i), text]));
}

// The line records of a blueprint and the parts under it.
export function linesOf(set, tag, seen = new Set()) {
  const data = !seen.has(tag) && set.try_read_tag(tag);
  seen.add(tag);
  const out = [];
  for (let o = 0; data && o + 4 <= data.length; o += 4) {
    const v = data.readUInt32LE(o);
    if (v === LINE && o + 0x30 <= data.length) {
      out.push({ line: data.readUInt32LE(o + 4), seconds: data.readFloatLE(o + 0x18), speaker: data.readUInt32LE(o + 0x24), sound: data.readUInt32LE(o + 0x28), texts: data.readUInt32LE(o + 0x2c) });
    } else if (v >= 0x80800000 && v < 0x82000000 && set.entry(v)?.class_hash === PART) out.push(...linesOf(set, v, seen));
  }
  return out;
}

export function voiceLines(g, set, world, bundle) {
  const reader = new BundleReader(g, set);
  for (const tag of new Set(readScenarios(g, set, [world]).flatMap((w) => w.slices.flatMap((s) => s.tags)))) {
    const data = set.try_read_tag(tag);
    const b = data && g.read_definition(data, g.s_activity_bundle);
    if (!b || b.bundle >>> 0 !== bundle) continue;
    const rows = [];
    for (const { host, off } of reader.hosts(b)) {
      if (host.readUInt32LE(off.definition - 4) !== SEQUENCE) continue;
      const at = host.subarray(off.definition);
      const { sequence, duration } = g.read_definition(at, g.s_sequence_sensor_host_definition);
      if (sequence >>> 0 === EMPTY) continue;
      rows.push({ name: b.rows[g.read_definition(at, g.s_sensor_host_definition).sensor.index]?.name ?? "?", duration, lines: linesOf(set, sequence >>> 0) });
    }
    const texts = new Map(rows.flatMap((r) => r.lines).filter((l) => l.texts !== EMPTY).map((l) => [l.texts, subtitles(set, l.texts)]));
    const all = new Map([...texts.values()].flatMap((m) => [...m]));
    for (const l of rows.flatMap((r) => r.lines)) Object.assign(l, { silent: l.sound === EMPTY, text: all.get(l.line) });
    return rows.sort((x, y) => (x.name < y.name ? -1 : 1));
  }
  return undefined;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [packages, world, bundle] = process.argv.slice(2);
  if (!bundle) throw new Error("voice-lines.mjs <packages> <world> <bundle>");
  const g = loadGibbon();
  const rows = voiceLines(g, openSet(g, packages), world, parseInt(bundle, 16) >>> 0);
  if (!rows) throw new Error(`${world} has no bundle ${bundle}`);
  for (const r of rows) {
    console.log(`${r.name}  ${r.duration ? `${r.duration.toFixed(1)} s` : r.lines.length > 1 ? "no length, one of these is said" : "no length"}${r.lines.length ? "" : "  (no speech)"}`);
    for (const l of r.lines) console.log(`    ${hex(l.speaker)} ${l.seconds.toFixed(1)} s${l.silent ? " NO SOUND" : ""}: ${l.text ?? "(no subtitle)"}`);
  }
}
