// SPDX-FileCopyrightText: Copyright 2024-2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#include <memory>
#include <mutex>
#include <string>
#include <vector>

#include <xbyak/xbyak.h>

#include "common/arch.h"
#include "common/assert.h"
#include "common/logging/log.h"
#include "core/aerolib/aerolib.h"
#include "core/aerolib/stubs.h"
#include "core/tls.h"

namespace Core::AeroLib {

// Helper to provide stub implementations for missing functions
//
// This works by constructing a minimal trampoline for each new stub which then jumps to a common
// handler with its index provided as a parameter so nid info can be found

struct StubEntry {
    const NidEntry* nid = nullptr;
    std::string nid_unknown;
    std::unique_ptr<Xbyak::CodeGenerator> code;
    u64 address = 0;
};

static std::vector<StubEntry> g_stub_entries;
static std::mutex g_stub_mutex;

static u64 PS4_SYSV_ABI CommonStub(u64 index) {
    const auto& e = g_stub_entries[index];
    if (e.nid) {
        LOG_ERROR(Core, "Stub: {} (nid: {}) called, returning zero to {}", e.nid->name, e.nid->nid,
                  __builtin_return_address(0));
    } else {
        LOG_ERROR(Core, "Stub: Unknown (nid: {}) called, returning zero to {}", e.nid_unknown,
                  __builtin_return_address(0));
    }
    return 0;
}

u64 GetStub(const char* nid) {
    std::scoped_lock lock{g_stub_mutex};

    if (g_stub_entries.empty()) {
        g_stub_entries.reserve(500);
    }

    const u64 index = g_stub_entries.size();

    StubEntry e;
    if (const auto* entry = FindByNid(nid)) {
        if (auto const& it = std::ranges::find_if(
                g_stub_entries, [entry](StubEntry const& en) { return en.nid && en.nid == entry; });
            it != g_stub_entries.end()) {
            return it->address;
        }
        e.nid = entry;
    } else {
        e.nid_unknown = nid;
    }

#ifdef ARCH_X86_64
    e.code = std::make_unique<Xbyak::CodeGenerator>(32, Xbyak::AutoGrow);
    e.code->mov(e.code->rdi, index);
    e.code->mov(e.code->rax, reinterpret_cast<u64>(&CommonStub));
    e.code->jmp(e.code->rax);
    e.code->ready();
    e.address = reinterpret_cast<u64>(e.code->getCode());
#else
    e.address = Arm64::RegisterBridge(
        [](Arm64::Cpu& cpu, u64 stub) { cpu.gpr[0] = CommonStub(stub); }, index);
#endif

    g_stub_entries.push_back(std::move(e));
    return g_stub_entries.back().address;
}

} // namespace Core::AeroLib
