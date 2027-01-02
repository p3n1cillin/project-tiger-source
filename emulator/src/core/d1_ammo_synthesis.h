// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

namespace Core::D1AmmoSynthesis {

/// D1 56578 only: called before the guest starts. `D1_AMMO_SYNTHESIS=0` turns it off.
void Install();

/// Fills every weapon at the next tick, as three Ammo Syntheses would.
void Fill();

} // namespace Core::D1AmmoSynthesis
