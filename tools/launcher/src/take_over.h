// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Destiny.exe - the background node that agrees with the friends' PCs on a host while our servers are down (d1-link peers;
// docs/players-pcs-take-over.md). UI thread only. It ends with the launcher: its stdin closes.
#pragma once

#include <string>
#include <vector>

namespace d1_takeover {
// `folder`: the friends folder of the player's data. Nothing happens when it runs already; false when it could not start.
bool start(const std::wstring& program, const std::wstring& folder, const std::string& release, int score, const std::string& key);
void stop();                       // it ends by itself when its stdin closes
void tell(const char* word);       // "playing", "stopped" or "failed"; nothing when it doesn't run
// The words after "d1-link: " of the lines since the last call: "ours up|down", "plan home|wait|host|join <code>". Never for a log.
std::vector<std::string> lines();
}  // namespace d1_takeover
