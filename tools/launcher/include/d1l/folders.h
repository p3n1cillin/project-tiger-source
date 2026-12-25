// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright 2026 Project Tiger contributors
// The per-user folder under %APPDATA% and %LOCALAPPDATA%, and the one-time move from its old name.
#pragma once

#include <string>

namespace d1l {

// <base>\ProjectTiger if it is there, else <base>\d1reimagined if that is, else <base>\ProjectTiger. "" when `base` is empty.
std::wstring userFolder(const std::wstring& base);

enum class FolderMove {
    Nothing,      // no old folder, or it is a link or junction (not ours to move)
    Moved,        // renamed, with a junction left at the old name
    KeptOld,      // it could not be renamed or linked: everything stays under the old name
    MovedNoLink,  // renamed, but neither the junction nor the rename back worked: the new folder is used
    BothExist,    // two real folders: the new one is used, the old one is not touched
};

using MakeLink = bool (*)(const std::wstring& link, const std::wstring& target);
// A directory junction (needs no administrator). False, leaving nothing behind, when it cannot be made or does not lead anywhere.
bool makeJunction(const std::wstring& link, const std::wstring& target);

// Renames <base>\d1reimagined to <base>\ProjectTiger and links the old name to it, so saved paths and an older launcher keep
// working on the same data. Only a rename: nothing is ever copied, merged or deleted.
FolderMove moveOldFolder(const std::wstring& base, unsigned retryMs = 5000, MakeLink link = makeJunction);

}  // namespace d1l
