// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

// D1_SHADOW_AHEAD: the guest memory the execution thread has still to write.
//
// With D1_GPU_SPLIT the decoder runs ahead: constant tables it has met (DUMP_CONST_RAM) are written
// to guest memory later, in order, by the execution thread. For the decoder to read a draw's
// constants itself, it keeps what was sent, by cache line, and lays it over what it reads. An
// entry counts until the ring position after its command has been run. Decoder thread only. No
// emulator dependencies: tests/test_d1_draw_perf.cpp builds this alone.

#pragma once

#include <algorithm>
#include <array>
#include <cstdint>
#include <cstring>
#include <deque>
#include <vector>

namespace AmdGpu {

class D1PendingWrites {
public:
    /// `size` bytes will be written to `addr` by the command that ends at ring position `end`;
    /// the commands up to `consumed` have run.
    void Write(std::uint64_t addr, const void* bytes, std::uint64_t size, std::uint64_t end,
               std::uint64_t consumed) {
        if (addr % 4 != 0 || size % 4 != 0) {
            WriteUnknown(addr, size, end, consumed);
            return;
        }
        const auto* src = static_cast<const std::uint8_t*>(bytes);
        for (std::uint64_t at = addr; at < addr + size;) {
            const std::uint64_t line = at / LineBytes;
            const std::uint64_t stop = std::min(addr + size, (line + 1) * LineBytes);
            Line& entry = lines[Slot(line)];
            if (entry.line != line || entry.end <= consumed) {
                if (entry.end > consumed) {
                    lost_until = std::max(lost_until, entry.end); // another line, still waited for
                }
                entry.line = line;
                entry.mask = 0;
            }
            entry.end = end;
            for (; at < stop; at += 4, src += 4) {
                const std::uint32_t word = static_cast<std::uint32_t>(at % LineBytes / 4);
                std::memcpy(&entry.words[word], src, 4);
                entry.mask |= static_cast<std::uint16_t>(1u << word);
            }
        }
    }

    /// The same for a write whose bytes are not known here.
    void WriteUnknown(std::uint64_t addr, std::uint64_t size, std::uint64_t end,
                      std::uint64_t consumed) {
        while (!unknown.empty() && unknown.front().end <= consumed) {
            unknown.pop_front();
        }
        unknown.push_back({addr, addr + size, end});
    }

    /// `words` words were read from guest memory at `addr` after `consumed` was: puts those still
    /// to be written over them. False when they cannot be told.
    bool Patch(std::uint64_t addr, std::uint32_t* dst, std::uint64_t words,
               std::uint64_t consumed) const {
        if (lost_until > consumed || addr % 4 != 0) {
            return false;
        }
        const std::uint64_t stop = addr + words * 4;
        for (const Range& range : unknown) {
            if (range.end > consumed && range.first < stop && addr < range.last) {
                return false;
            }
        }
        for (std::uint64_t at = addr; at < stop;) {
            const std::uint64_t line = at / LineBytes;
            const std::uint64_t line_stop = std::min(stop, (line + 1) * LineBytes);
            const Line& entry = lines[Slot(line)];
            if (entry.line != line || entry.end <= consumed) {
                at = line_stop;
                continue;
            }
            for (; at < line_stop; at += 4) {
                const std::uint32_t word = static_cast<std::uint32_t>(at % LineBytes / 4);
                if (entry.mask >> word & 1) {
                    dst[(at - addr) / 4] = entry.words[word];
                }
            }
        }
        return true;
    }

private:
    static constexpr std::uint64_t LineBytes = 64;
    static constexpr std::uint32_t SlotBits = 14;

    struct Line {
        std::uint64_t line = ~std::uint64_t{0};
        std::uint64_t end = 0;
        std::uint16_t mask = 0; ///< the words that will be written
        std::array<std::uint32_t, LineBytes / 4> words{};
    };
    struct Range {
        std::uint64_t first;
        std::uint64_t last;
        std::uint64_t end;
    };

    /// (neighbouring lines never share a slot)
    static std::size_t Slot(std::uint64_t line) {
        return static_cast<std::size_t>((line ^ line >> SlotBits) & ((1u << SlotBits) - 1));
    }

    std::vector<Line> lines = std::vector<Line>(std::size_t{1} << SlotBits);
    std::deque<Range> unknown;
    std::uint64_t lost_until = 0; ///< until then an entry that another replaced still counts
};

} // namespace AmdGpu
