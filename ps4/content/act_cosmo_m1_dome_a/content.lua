-- SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
-- SPDX-License-Identifier: GPL-2.0-or-later
--
-- The Dark Within (act_cosmo_m1_dome_a): the world's scenario-record facts and the served start
-- region, as the activity host's worlds table holds them today. Spike: offline, not read by the
-- live path. `range(a, b)` comes from the prelude.
return {
  world = {
    name = "act_cosmo_m1_dome_a",
    checksum = 0x42FE77A5,
    bubble_count = 22,
    chosen = range(0, 21),
  },
  -- Bubbles 0, 6, 7, 11, 12 and 20 are PUBLIC; region 8 is the private stand-in.
  start_region = 8,
  phases = {
    { name = "cosmo_m1_phase00_dome_a" },
  },
  settings = {},
}
