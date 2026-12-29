// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The steps of a mission that start again when the whole team is dead, from the content (darkness-zones.tsv).

import { readFileSync } from "node:fs";

const rows = new Map(readFileSync(new URL("../../../ps4/fixtures/56578/scripts/darkness-zones.tsv", import.meta.url), "utf8")
  .split(/\r?\n/).filter((l) => l && !l.startsWith("#")).slice(1).map((l) => l.split("\t")).map(([world, phases]) => [world, phases.split(" ")]));

export const darknessZones = (world) => rows.get(world) ?? [];
