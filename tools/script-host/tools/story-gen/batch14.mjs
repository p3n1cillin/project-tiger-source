// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The fourteenth batch of story missions: A March of Fire, A Ranger Lost, A Khvostov Rising, Shadow Call and Knock Knock, each in its own spec file.
// Called from gen.mjs.
import { buildBatch11 } from "./batch14_common.mjs";
import { spec as apollo } from "./apollo.mjs";
import { spec as helium } from "./helium.mjs";
import { spec as lithium } from "./lithium.mjs";
import { spec as nitrogen } from "./nitrogen.mjs";
import { spec as paper } from "./paper.mjs";
import { spec as radium } from "./radium.mjs";
import { spec as memory } from "./memory.mjs";
import { readmesBatch14 } from "./readme_batch14.mjs";
import { spec as rock } from "./rock.mjs";
import { spec as scissors } from "./scissors.mjs";

export function batch14() {
  const stats = {};
  for (const spec of [rock, scissors, memory, helium, lithium, apollo, nitrogen, paper, radium]) stats[spec.world] = buildBatch11(spec);
  readmesBatch14();
  return stats;
}
