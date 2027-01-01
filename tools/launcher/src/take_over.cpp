// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
#include "take_over.h"

#include "d1l/hosted.h"
#include "hosted_win.h"
#include "win_util.h"

namespace d1_takeover {
namespace {
HANDLE process = nullptr, input = nullptr, output = nullptr;
std::string rest;  // a line that is not whole yet

void close(HANDLE& h) {
    if (h) CloseHandle(h);
    h = nullptr;
}
}  // namespace

bool start(const std::wstring& program, const std::wstring& folder, const std::string& release, int score, const std::string& key) {
    if (process && WaitForSingleObject(process, 0) == WAIT_TIMEOUT) return true;
    close(process), close(input), close(output);
    rest.clear();
    SECURITY_ATTRIBUTES inherit{sizeof inherit, nullptr, TRUE};
    HANDLE childIn = nullptr, childOut = nullptr;
    if (!CreatePipe(&childIn, &input, &inherit, 0)) return false;
    if (!CreatePipe(&output, &childOut, &inherit, 0)) {
        close(childIn), close(input);
        return false;
    }
    SetHandleInformation(input, HANDLE_FLAG_INHERIT, 0);
    SetHandleInformation(output, HANDLE_FLAG_INHERIT, 0);
    HANDLE nul = CreateFileW(L"NUL", GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, &inherit, OPEN_EXISTING, 0, nullptr);
    // Only these three are inherited: a pipe end in a game process would keep the node alive.
    HANDLE handles[] = {childIn, childOut, nul};
    SIZE_T size = 0;
    InitializeProcThreadAttributeList(nullptr, 1, 0, &size);
    std::vector<char> room(size);
    STARTUPINFOEXW si{};
    si.StartupInfo.cb = sizeof si;
    si.StartupInfo.dwFlags = STARTF_USESTDHANDLES;
    si.StartupInfo.hStdInput = childIn;
    si.StartupInfo.hStdOutput = childOut;
    si.StartupInfo.hStdError = nul;
    si.lpAttributeList = reinterpret_cast<LPPROC_THREAD_ATTRIBUTE_LIST>(room.data());
    std::wstring line = L"\"" + program + L"\" peers --api " + d1lw::widen(d1l::kPeersEndpoint) + L" --dir \"" + folder + L"\\peers\" --open-file \"" + folder +
                        L"\\takeover\\open.json\" --release " + d1lw::widen(release) + L" --score " + std::to_wstring(score);
    std::wstring env = d1_hosted::environmentWith(L"D1_LINK_KEY", key);
    PROCESS_INFORMATION pi{};
    BOOL ok = FALSE;
    if (InitializeProcThreadAttributeList(si.lpAttributeList, 1, 0, &size)) {
        ok = UpdateProcThreadAttribute(si.lpAttributeList, 0, PROC_THREAD_ATTRIBUTE_HANDLE_LIST, handles, sizeof handles, nullptr, nullptr) &&
             CreateProcessW(program.c_str(), line.data(), nullptr, nullptr, TRUE, CREATE_NO_WINDOW | CREATE_UNICODE_ENVIRONMENT | EXTENDED_STARTUPINFO_PRESENT,
                            env.data(), nullptr, &si.StartupInfo, &pi);
        DeleteProcThreadAttributeList(si.lpAttributeList);
    }
    SecureZeroMemory(env.data(), env.size() * sizeof(wchar_t));
    close(childIn), close(childOut), close(nul);
    if (!ok) {
        close(input), close(output);
        return false;
    }
    CloseHandle(pi.hThread);
    process = pi.hProcess;
    return true;
}

void stop() {
    close(input), close(output), close(process);
    rest.clear();
}

void tell(const char* word) {
    if (!input) return;
    const std::string line = std::string(word) + "\n";
    DWORD done = 0;
    WriteFile(input, line.data(), static_cast<DWORD>(line.size()), &done, nullptr);  // a few bytes: the pipe has room
}

std::vector<std::string> lines() {
    std::vector<std::string> out;
    DWORD there = 0;
    while (output && PeekNamedPipe(output, nullptr, 0, nullptr, &there, nullptr) && there) {
        char buf[512];
        DWORD got = 0;
        if (!ReadFile(output, buf, there < sizeof buf ? there : static_cast<DWORD>(sizeof buf), &got, nullptr) || !got) break;
        rest.append(buf, got);
    }
    constexpr std::string_view kHead = "d1-link: ";
    for (size_t end; (end = rest.find('\n')) != std::string::npos; rest.erase(0, end + 1)) {
        if (rest.rfind(kHead, 0) == 0) out.push_back(rest.substr(kHead.size(), end - kHead.size()));
    }
    return out;
}
}  // namespace d1_takeover
