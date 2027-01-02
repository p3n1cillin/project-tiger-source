// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Destiny.exe - the "Mission sandbox" test tool (sandbox_launch.h).
#include "sandbox_launch.h"

#include <windows.h>

#include "bug_report.h"
#include "d1l/activities.h"
#include "d1l/items_path.h"
#include "win_util.h"

namespace d1sandbox {

std::wstring open(const std::wstring& game) {
    const std::wstring root = d1lw::ownExeDir();
    // D1_NODE: a developer checkout (no bin\node) can name its own node.exe.
    std::wstring node = d1lw::envVar(L"D1_NODE");
    if (node.empty()) node = d1l::sandboxNode(root);
    const std::wstring script = d1l::sandboxScript(root);
    if (!d1lw::exists(node) || !d1lw::exists(script)) {
        return L"The mission sandbox is missing from this folder. Download the release again.";
    }
    // Everything it starts goes with the launcher: one job that is closed only when this process ends.
    static const HANDLE job = [] {
        HANDLE j = CreateJobObjectW(nullptr, nullptr);
        if (j) {
            JOBOBJECT_EXTENDED_LIMIT_INFORMATION limits{};
            limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            SetInformationJobObject(j, JobObjectExtendedLimitInformation, &limits, sizeof limits);
        }
        return j;
    }();
    std::wstring line = d1l::sandboxCommandLine(node, script, game, GetCurrentProcessId());
    STARTUPINFOW si{};
    si.cb = sizeof si;
    PROCESS_INFORMATION pi{};
    // Suspended until it is in the job, so nothing it starts can slip out.
    if (!CreateProcessW(nullptr, line.data(), nullptr, nullptr, FALSE, CREATE_NO_WINDOW | CREATE_SUSPENDED, nullptr, root.c_str(), &si, &pi)) {
        return L"The mission sandbox could not be started (the bundled Node did not run).";
    }
    if (job) AssignProcessToJobObject(job, pi.hProcess);
    ResumeThread(pi.hThread);
    CloseHandle(pi.hThread);
    CloseHandle(pi.hProcess);
    return std::wstring();
}

int takeStartMission() {
    const std::wstring path = d1_report::launcherLogFolder() + L"\\sandbox\\start-mission";
    if (!d1lw::exists(path)) return 0;
    std::string text = d1lw::readFile(path);
    DeleteFileW(path.c_str());
    while (!text.empty() && (text.back() == '\n' || text.back() == '\r')) text.pop_back();
    int index = 0;
    return d1l::parseActivityIndex(text, index) ? index : 0;
}

}  // namespace d1sandbox
