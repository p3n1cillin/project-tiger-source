// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

namespace Core::D1TesterPage {

/// D1 56578 only: called before the guest starts. Does nothing off This PC.
void Install();

/// Only the servers of This PC say where the mission is (D1_MISSION_STATE).
bool Available();

/// The tools for testers and builders, in the Tester tab.
void Draw();

} // namespace Core::D1TesterPage
