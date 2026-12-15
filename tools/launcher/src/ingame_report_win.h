// SPDX-FileCopyrightText: Copyright 2026 D1 Reimagined contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Destiny.exe - the in-game "Report a problem" request: while a session runs, a worker checks once a second for the request file the
// emulator's F10 panel writes (D1_REPORT_REQUEST), sends a bug report the way the Report a problem button does, and writes the answer
// to D1_REPORT_RESULT. The pure parts are d1l/ingame_report.h (tested).
#pragma once

#include <string>

#include "d1l/diag.h"
#include "report_upload.h"

namespace d1_ingame {

// The request and result files (D1_REPORT_REQUEST / D1_REPORT_RESULT) and the emulator's screenshots folder ("" when unknown).
struct Paths {
    std::wstring request, result, screenshots;
};

// A session starts: deletes both files and starts the worker (the one of an earlier session is told to stop). UI thread.
void begin(const Paths& paths);
// What a report built now is made from; the UI thread refreshes it while the session runs (the facts are UI-thread data).
void publish(const d1_upload::Inputs& in, const d1l::SessionFacts& facts);
// The session ended: the worker stops (a send in flight finishes, but its result is not left behind), both files are deleted. UI thread.
void end();

}  // namespace d1_ingame
