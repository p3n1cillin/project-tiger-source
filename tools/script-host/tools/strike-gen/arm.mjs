// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Arming player triggers in generated scripts (one place, used by every generator's writer).
//
// What the restored 56578 scripts do (counted over the 22 world folders, 285 `is_triggered()` reads, 35 `reset()` calls on
// trigger members):
//   1. An objective that waits on a trigger arms it as it goes active: trigger_bubble_objective and trigger_volume_objective
//      end objective_begin() with `_player_trigger.reset()` (and dialog_trigger does the same). `objectiveClass` in lib.mjs
//      does this at the end of announce().
//   2. A beat that waits on a trigger of its own arms it just before the wait (13 of the 35 calls are followed by the wait,
//      e.g. the mission_touchdown nodes and kickoffs, enc_plains_m01, act_moon_m5_strength's gate).
//   3. A second fire is asked for by arming again after the first (enc_blast_dlc01, enc_strength_m3): only where the script
//      wants another fire. Waiting again on a trigger that already fired is not re-armed.
// The host writes the trigger row armed on reset() (incident_natives.armTrigger) and the client fires it once per arm, so a
// wait on a trigger nobody armed never sees the party arrive. `armTriggerWaits` puts `<trigger>.reset()` on the line before the
// first `sleep_until(...)` / `sleep_until_timeout(...)` that reads a trigger the file declares, once per trigger per file. A
// trigger read only in a polled `def` (return pt.is_triggered()) is left alone: a reset() there would re-arm on every poll.

const ARM_RE = /^(\s*)sleep_until(?:_timeout)?\(/;

export function armTriggerWaits(text) {
  const declared = new Set([...text.matchAll(/^player_trigger[ \t]+(\w+)/gm)].map((m) => m[1]));
  if (declared.size === 0) return text;
  // a script that already arms one keeps its own call
  const armed = new Set([...text.matchAll(/^\s*(\w+)\.reset\(\)/gm)].map((m) => m[1]));
  const out = [];
  for (const line of text.split("\n")) {
    const m = ARM_RE.exec(line);
    if (m) {
      for (const [, name] of line.matchAll(/\b(\w+)\.is_triggered\(\)/g)) {
        if (declared.has(name) && !armed.has(name)) {
          out.push(`${m[1]}${name}.reset()`);
          armed.add(name);
        }
      }
    }
    out.push(line);
  }
  return out.join("\n");
}

export const isScriptFile = (file) => /\.(es|esp|esu)$/.test(file);
