// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright 2026 Project Tiger contributors
#include "d1l/folders.h"

#include <windows.h>
#include <winioctl.h>

#include <cstring>
#include <vector>

namespace d1l {
namespace {

bool isDir(const std::wstring& p) {
    const DWORD a = GetFileAttributesW(p.c_str());
    return a != INVALID_FILE_ATTRIBUTES && (a & FILE_ATTRIBUTE_DIRECTORY);
}

// A folder that can really be listed: not a file, not a link or junction that leads nowhere.
bool opens(const std::wstring& p) {
    WIN32_FIND_DATAW found{};
    HANDLE list = FindFirstFileW((p + L"\\*").c_str(), &found);
    if (list == INVALID_HANDLE_VALUE) return false;
    FindClose(list);
    return true;
}

bool linkOld(const std::wstring& was, const std::wstring& now, MakeLink link) {
    if (!link(was, now)) return false;
    SetFileAttributesW(was.c_str(), GetFileAttributesW(was.c_str()) | FILE_ATTRIBUTE_HIDDEN);
    return true;
}

// The previous launcher's browser processes may still be closing, so a refused rename is tried again for a while.
bool renameRetrying(const std::wstring& from, const std::wstring& to, unsigned retryMs) {
    const ULONGLONG until = GetTickCount64() + retryMs;
    while (!MoveFileExW(from.c_str(), to.c_str(), 0)) {  // no MOVEFILE_COPY_ALLOWED: never a copy across volumes
        if (GetTickCount64() >= until) return false;
        Sleep(200);
    }
    return true;
}

}  // namespace

std::wstring userFolder(const std::wstring& base) {
    if (base.empty()) return {};
    const std::wstring now = base + L"\\ProjectTiger", was = base + L"\\d1reimagined";
    const DWORD a = GetFileAttributesW(was.c_str());
    const bool old = isDir(was) && (!(a & FILE_ATTRIBUTE_REPARSE_POINT) || opens(was));  // a junction to nowhere is no folder
    return opens(now) || !old ? now : was;
}

bool makeJunction(const std::wstring& link, const std::wstring& target) {
    if (target.size() < 3 || target[1] != L':') return false;  // a junction leads to a local drive, never a share
    if (!CreateDirectoryW(link.c_str(), nullptr)) return false;
    // The mount point form of REPARSE_DATA_BUFFER (ntifs.h): the header, then the NT path and the shown path, each ended by a zero.
    struct Header {
        DWORD tag;
        WORD length, reserved, substituteAt, substituteBytes, printAt, printBytes;
    };
    const std::wstring nt = L"\\??\\" + target;
    const size_t ntBytes = nt.size() * sizeof(wchar_t), printBytes = target.size() * sizeof(wchar_t);
    std::vector<char> buffer(sizeof(Header) + ntBytes + printBytes + 2 * sizeof(wchar_t));
    const Header h{IO_REPARSE_TAG_MOUNT_POINT, static_cast<WORD>(buffer.size() - 8), 0, 0, static_cast<WORD>(ntBytes),
                   static_cast<WORD>(ntBytes + sizeof(wchar_t)), static_cast<WORD>(printBytes)};
    std::memcpy(buffer.data(), &h, sizeof h);
    std::memcpy(buffer.data() + sizeof h, nt.data(), ntBytes);
    std::memcpy(buffer.data() + sizeof h + ntBytes + sizeof(wchar_t), target.data(), printBytes);
    bool ok = false;
    HANDLE dir = CreateFileW(link.c_str(), GENERIC_WRITE, 0, nullptr, OPEN_EXISTING, FILE_FLAG_BACKUP_SEMANTICS | FILE_FLAG_OPEN_REPARSE_POINT, nullptr);
    if (dir != INVALID_HANDLE_VALUE) {
        DWORD got = 0;
        ok = DeviceIoControl(dir, FSCTL_SET_REPARSE_POINT, buffer.data(), static_cast<DWORD>(buffer.size()), nullptr, 0, &got, nullptr) != FALSE;
        CloseHandle(dir);
    }
    ok = ok && opens(link);  // a mapped network drive takes the junction but cannot be reached through it
    if (!ok) RemoveDirectoryW(link.c_str());  // removes the empty folder or the junction itself, never what it leads to
    return ok;
}

FolderMove moveOldFolder(const std::wstring& base, unsigned retryMs, MakeLink link) {
    if (base.empty()) return FolderMove::Nothing;
    const std::wstring now = base + L"\\ProjectTiger", was = base + L"\\d1reimagined";
    const DWORD old = GetFileAttributesW(was.c_str());
    if (old == INVALID_FILE_ATTRIBUTES) {  // no old name: after a move that was cut short, or for a new player; an older launcher needs it
        CreateDirectoryW(now.c_str(), nullptr);  // fails, changing nothing, when something is already there
        return opens(now) && linkOld(was, now, link) ? FolderMove::Linked : FolderMove::Nothing;
    }
    if (!(old & FILE_ATTRIBUTE_DIRECTORY) || (old & FILE_ATTRIBUTE_REPARSE_POINT)) return FolderMove::Nothing;
    if (GetFileAttributesW(now.c_str()) != INVALID_FILE_ATTRIBUTES) return opens(now) ? FolderMove::BothExist : FolderMove::NewUnusable;
    if (!renameRetrying(was, now, retryMs)) return FolderMove::KeptOld;
    if (linkOld(was, now, link)) return FolderMove::Moved;
    return renameRetrying(now, was, retryMs) ? FolderMove::KeptOld : FolderMove::MovedNoLink;
}

}  // namespace d1l
