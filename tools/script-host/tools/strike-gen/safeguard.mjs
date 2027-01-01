// SPDX-FileCopyrightText: Copyright 2027 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// A boss leaves a fight alive: Malok in the wormway of Blighted Chalice.
//
// The content: a safeguard (ho_*safeguard, filter of_*safeguard) takes every kind of damage times 0. Its effect holds the same damage
// component as ho_invincible in Northern Tides and ho_invincibility in King's Fall. Malok's last fight, in the reactor, has no such row.
// Inferred: that it is on while he gets away. It can't be on while he fights: nobody could hurt him, and his health would never fall.
// Ours: the seconds he has for it.
//
// Put on and taken off in the same block, with nothing but the clock between, so he can't stay out of reach.
export const AWAY_SECONDS = 8;

// squad: his; hopOn, filter: the rows; go: the lines that send him off. `on` starts it, `off` ends it.
export const getsAway = ({ squad, hopOn, filter, go }) => ({
  decls: [`hop_on ${hopOn}`, `object_filter ${filter}`],
  on: [`${filter}.clear()`, `${filter}.add(${squad})`, `${hopOn}.set_filter(${filter})`, ...go],
  off: [`${squad}.remove()`, `${hopOn}.clear_filter()`],
});

// Malok gets the temperament for fleeing, as the patrols' targets do (ours).
export const malokGetsAway = getsAway({
  squad: "sq_boss", hopOn: "ho_boss_safeguard", filter: "of_boss_safeguard", go: ['sq_boss.activate_temperament("temper_combat_flee")'],
});
