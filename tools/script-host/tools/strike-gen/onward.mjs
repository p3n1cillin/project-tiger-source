#!/usr/bin/env node
// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// In a strike, a group that stands at the next spot comes when a player gets there, not only once the group before it is dead (ours): a
// squad nobody met held the rest of the way back for minutes (the launch tubes of Taniks Perfected). The groups left behind are still
// waited on at the end of their thread. Fights of a boss and of a console (sc_scan) keep their waves one after the other.
//   node tools/strike-gen/onward.mjs     rewrites the scripts in place; a second run changes nothing
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPTS = process.env.D1_STRIKE_GEN_OUT ?? fileURLToPath(new URL("../../../../ps4/scripts/56578/", import.meta.url));
const SPOT = /^ {4}sleep_until\(\w+\.is_triggered\(\)(?: or \w+\.is_triggered\(\))*\)/;
const KEPT = /boss|scan/;

function thread(lines) {
  const out = [];
  const left = [];
  let last = 0; // the line after the thread's own "done"
  lines.forEach((line, i) => {
    const next = lines.slice(i + 1).find((l) => l.trim() && !/^\s*#/.test(l)) ?? "";
    const [, fight] = /^ {4}fight\((.*)\)$/.exec(line) ?? [];
    const [, dead] = /^ {4}sleep_until\(((?:squads|group)_dead\(.*\))\)$/.exec(line) ?? [];
    if ((fight || dead) && SPOT.test(next)) {
      const two = fight && /\], \[/.test(fight);
      const wait = dead ?? `${two ? "squads" : "group"}_dead(${fight})`;
      if (fight) out.push(`    place_${two ? "squads" : "group"}(${fight})`);
      out.push(`    ${wait}  # the next group does not wait for them (onward.mjs)`);
      left.push(`    sleep_until(${wait})`);
      last = 0;
      return;
    }
    out.push(line);
    last ||= left.length > 0 && /^ {4}(?!seq_)\w+ = true/.test(line) && out.length;
  });
  if (!left.length) return out;
  let end = last ? last - 1 : out.length;
  while (!last && !out[end - 1].trim()) end--;
  return out.toSpliced(end, 0, ...left);
}

export function onward(text) {
  return text.split(/^(?=script |def |@|# )/m).map((part) => (/^script (\w+)\(/.test(part) && !KEPT.test(/^script (\w+)/.exec(part)[1]) ? thread(part.split("\n")).join("\n") : part)).join("");
}

export function strikeScripts(dir = SCRIPTS) {
  return readdirSync(dir).filter((w) => /^strike_|_portal_/.test(w))
    .flatMap((w) => readdirSync(join(dir, w), { recursive: true }).filter((f) => f.endsWith(".es")).map((f) => join(dir, w, f)));
}

export function applyOnward() {
  for (const file of strikeScripts()) {
    const was = readFileSync(file, "utf8");
    const now = onward(was);
    if (now !== was) writeFileSync(file, now);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) applyOnward();
