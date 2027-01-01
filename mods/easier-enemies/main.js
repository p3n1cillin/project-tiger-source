// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Strikes and missions for a Guardian without a fireteam. The enemies are the game's own; only what a hit is worth changes.
'use strict';

const DEALT = { 'As in the game': 100, 'Half more': 150, 'Double': 200, 'Triple': 300 };
const TAKEN = { 'As in the game': 100, 'Three quarters': 75, 'Half': 50, 'A quarter': 25 };
const set = () => mod.player.damage(DEALT[mod.settings.dealt], TAKEN[mod.settings.taken]);
mod.on('settings', set);
set();
