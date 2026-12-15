// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Regenerates the script folder of Prison of Elders (world arena_champion): the four captured levels (levels.mjs), then the README.
//   D1_BUNDLES_DIR=<export> node tools/arena-gen/gen.mjs     (or the export folder as the first argument)
// Reads arena_champion.json from the content export; only row names go into the output. A hand edit to a generated file is lost on
// the next run: change the spec instead. The levels the captures do not show (Broken Legion, Cult of the Worm, Urrox's Grudge, level
// 41, the Taken and the Challenge of the Elders worlds) are not built, and neither are the skulls (see the README).
import { LEVELS } from "./levels.mjs";
import { buildLevel } from "./build.mjs";
import { writeReadme } from "./readme.mjs";

const stats = LEVELS.map(buildLevel);
writeReadme(LEVELS);
console.log(JSON.stringify(stats));
