// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

#include <cassert>
#include <cstdlib>
#include "video_core/d1_in_work.h"

// A saved shader that ended the program is gone at the next start, and only that one.
int main() {
    namespace fs = std::filesystem;
    const auto folder = fs::temp_directory_path() / "d1_saved_shader_test";
    fs::remove_all(folder);
    fs::create_directories(folder);
    for (const char* name : {"0x1234567890.key", "0x12.key", "0x3.key"}) {
        std::ofstream{folder / name} << "x";
    }
    {
        Storage::InWork work{folder};
        assert(work.removed.empty());
        work.Now(folder / "0x1234567890.key");
        work.Now(folder / "0x12.key");
        fs::copy_file(folder / "in_work.txt", folder / "kept"); // as a crash leaves it
    }
    assert(!fs::exists(folder / "in_work.txt") && fs::exists(folder / "0x12.key"));
    fs::rename(folder / "kept", folder / "in_work.txt");
    {
        Storage::InWork work{folder};
        assert(work.removed == "0x12.key");
    }
    assert(!fs::exists(folder / "0x12.key") && fs::exists(folder / "0x3.key") && fs::exists(folder / "0x1234567890.key"));
    fs::remove_all(folder);
    return 0;
}
