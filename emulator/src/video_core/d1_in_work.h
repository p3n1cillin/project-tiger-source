// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#include <filesystem>
#include <fstream>
#include <string>
#include <system_error>

namespace Storage {

// Names the saved file in work in a file beside them. When loading one ends the program (a graphics driver that crashes on a saved
// shader), the next start deletes that one, where it would end every start before.
class InWork {
public:
    explicit InWork(const std::filesystem::path& folder) : marker{folder / "in_work.txt"} {
        std::string last;
        if (std::ifstream file{marker}; file && std::getline(file, last) && !last.empty()) {
            const auto name = std::filesystem::path{last}.filename(); // never outside the folder
            std::error_code ec;
            if (std::filesystem::remove(folder / name, ec)) {
                removed = name.string();
            }
        }
        out.open(marker, std::ios::binary | std::ios::trunc);
    }

    ~InWork() {
        out.close();
        std::error_code ec;
        std::filesystem::remove(marker, ec);
    }

    void Now(const std::filesystem::path& file) {
        out.seekp(0);
        out << file.filename().string() << '\n' << std::flush; // the line end covers a longer name before it
    }

    std::string removed;

private:
    std::filesystem::path marker;
    std::ofstream out;
};

} // namespace Storage
