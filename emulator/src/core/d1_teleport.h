// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#include "common/types.h"

namespace Core::D1Teleport {

bool Enabled();
void DrawTab();
void Press();

/// To a place of this world, for the Tester tab's tools on This PC.
void Go(const float pos[3]);

/// `size` bytes of the game's memory; false when they can't be read.
bool ReadGame(u64 address, void* out, size_t size);

/// Read-only: the local Guardian's world position in metres (true when read) and, when it can be
/// read, the facing in radians (NaN otherwise). Never writes; every read is checked.
bool ReadPlayer(float pos[3], float* yaw);

/// Read-only: the entity handle of the local Guardian (true when there is one).
bool LocalEntity(u32& entity);

} // namespace Core::D1Teleport
