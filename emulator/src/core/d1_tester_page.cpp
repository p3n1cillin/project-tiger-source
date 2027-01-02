// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

// D1: the Tester tab's tools for testers and builders, on This PC only. The page itself is the
// native version's too (../native/src/d1tester.c); this is how it draws here and reaches the game.

#include <atomic>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <mutex>
#include <string>
#include <imgui.h>

#include "../../../native/src/d1tester.h"
#include "common/logging/log.h"
#include "common/memory_patcher.h"
#include "common/path_util.h"
#include "core/cpu_patches.h"
#include "core/d1_ammo_synthesis.h"
#include "core/d1_teleport.h"
#include "core/d1_tester_page.h"

namespace Core::D1TesterPage {
namespace {

namespace fs = std::filesystem;

// What a hit is worth (0x529C40 works it out; native/src/d1damage.c has the whole of it): the
// factor is in xmm0, who hits in rbx and who is hit in r15, each with its kind at +0x22.
constexpr u64 HitFactor = 0x52A085;
constexpr u8 CallBefore[] = {0xE8, 0xBB, 0xFB, 0xFF, 0xFF}; // call 0x529C40
constexpr u8 HitFactorSpan[] = {0x48, 0x83, 0xC4, 0x10, 0x5B, 0x41, 0x5C};
constexpr u64 SideKind = 0x22;
constexpr s8 PlayerSide = 1, EnemySide = 2;
std::atomic<bool> unhurt{false}, one_hit{false};

std::mutex view_mutex;
D1View view{}; // the game's camera, for the names over the picture

void PS4_SYSV_ABI OnHitFactor(D1DetourRegisters* regs, u64) {
    const bool spared = unhurt.load(std::memory_order_relaxed);
    const bool kills = one_hit.load(std::memory_order_relaxed);
    if ((!spared && !kills) || static_cast<u32>(regs->r14) != 0) {
        return;
    }
    const s8 by = *reinterpret_cast<const s8*>(regs->rbx + SideKind);
    const s8 on = *reinterpret_cast<const s8*>(regs->r15 + SideKind);
    if (kills && by == PlayerSide && on == EnemySide) {
        SavedXmm(regs, 0)[0] *= 1000.0f;
    } else if (spared && by == EnemySide && on == PlayerSide) {
        SavedXmm(regs, 0)[0] = 0.0f;
    }
}

const char* Setting(const char* name) {
    const char* v = std::getenv(name);
    return v && *v ? v : nullptr;
}

std::string ReadWhole(const fs::path& path) {
    std::ifstream in(path, std::ios::binary);
    return {std::istreambuf_iterator<char>(in), {}};
}

int Fold(const char* title, int* open) {
    ImGui::SetNextItemOpen(*open != 0);
    *open = ImGui::CollapsingHeader(title);
    return *open;
}

void Text(const char* s, int dim) {
    ImGui::PushTextWrapPos(0.0f);
    if (dim) {
        ImGui::TextDisabled("%s", s);
    } else {
        ImGui::TextUnformatted(s);
    }
    ImGui::PopTextWrapPos();
}

int Row(const char* s, const char* const* names, int n) {
    const ImGuiStyle& style = ImGui::GetStyle();
    float width = 0.0f;
    for (int i = 0; i < n; ++i) {
        width += ImGui::CalcTextSize(names[i]).x + 2 * style.FramePadding.x + style.ItemSpacing.x;
    }
    int hit = -1;
    ImGui::PushID(s);
    const float room = ImGui::GetContentRegionAvail().x - width;
    const ImVec2 at = ImGui::GetCursorScreenPos();
    ImGui::AlignTextToFramePadding();
    if (ImGui::InvisibleButton("text", ImVec2(room, ImGui::GetFrameHeight()))) {
        hit = n;
    }
    ImGui::PushClipRect(at, ImVec2(at.x + room, at.y + ImGui::GetFrameHeight()), true);
    ImGui::GetWindowDrawList()->AddText(
        ImVec2(at.x, at.y + style.FramePadding.y),
        ImGui::GetColorU32(ImGui::IsItemHovered() ? ImGuiCol_CheckMark : ImGuiCol_Text), s);
    ImGui::PopClipRect();
    for (int i = 0; i < n; ++i) {
        ImGui::SameLine();
        if (ImGui::Button(names[i])) {
            hit = i;
        }
    }
    ImGui::PopID();
    return hit;
}

int Buttons(const char* const* names, int n) {
    int hit = -1;
    for (int i = 0; i < n; ++i) {
        if (i > 0) {
            ImGui::SameLine();
        }
        if (ImGui::Button(names[i])) {
            hit = i;
        }
    }
    return hit;
}

int Check(const char* s, int* on) {
    bool v = *on != 0;
    const bool changed = ImGui::Checkbox(s, &v);
    *on = v;
    return changed;
}

int Slider(const char* s, float* v, float lo, float hi, const char* fmt) {
    return ImGui::SliderFloat(s, v, lo, hi, fmt);
}

void Input(const char* hint, char* s, size_t n) {
    ImGui::PushID(hint);
    ImGui::SetNextItemWidth(-1.0f);
    ImGui::InputTextWithHint("##input", hint, s, n);
    ImGui::PopID();
}

void Copy(const char* s) {
    ImGui::SetClipboardText(s);
}

// Each mission has its own file, touched once a second while it runs: the newest is played.
const D1Mission* Mission() {
    static D1Mission mission;
    static bool have = false;
    static auto looked = std::chrono::steady_clock::time_point{};
    const auto now = std::chrono::steady_clock::now();
    const char* folder = Setting("D1_MISSION_STATE");
    if (folder == nullptr || now - looked < std::chrono::seconds(1)) {
        return have ? &mission : nullptr;
    }
    looked = now;
    std::error_code ec;
    fs::path best;
    auto newest = fs::file_time_type::clock::now() - std::chrono::seconds(5);
    for (const auto& file : fs::directory_iterator(folder, ec)) {
        const auto at = file.last_write_time(ec);
        if (!ec && file.path().extension() == ".txt" && at >= newest) {
            newest = at;
            best = file.path();
        }
    }
    have = !best.empty() && d1_mission_parse(ReadWhole(best).c_str(), &mission) != 0;
    return have ? &mission : nullptr;
}

const char* Missions() {
    static const std::string list = [] {
        const char* folder = Setting("D1_MISSION_STATE");
        std::string text = folder ? ReadWhole(fs::path(folder) / "missions.list") : std::string{};
        std::erase(text, '\r');
        return text;
    }();
    return list.empty() ? nullptr : list.c_str();
}

int Ask(const char* command) {
    const char* path = Setting("D1_MISSION_CONTROL");
    if (path == nullptr) {
        return 0;
    }
    std::ofstream out(path, std::ios::binary | std::ios::app);
    out << "sandbox " << command << '\n';
    out.flush();
    LOG_INFO(Config, "D1 Tester: sandbox {}{}", command, out ? "" : ": not handed over");
    return static_cast<bool>(out);
}

std::FILE* Places(const char* mode) {
    const fs::path path =
        Common::FS::GetUserPath(Common::FS::PathType::UserDir) / "d1-places.txt";
#ifdef _WIN32
    return _wfopen(path.c_str(), *mode == 'r' ? L"r" : L"w");
#else
    return std::fopen(path.c_str(), mode);
#endif
}

int Position(float pos[3]) {
    return D1Teleport::ReadPlayer(pos, nullptr);
}

void Damage(int spared, int kills) {
    unhurt = spared != 0;
    one_hit = kills != 0;
    LOG_INFO(Config, "D1 Tester: {}, {}", spared ? "enemies can't hurt us" : "enemies hurt us",
             kills ? "one hit kills" : "our hits as they are");
}

int ReadGame(uint64_t at, void* out, size_t n) {
    return D1Teleport::ReadGame(at, out, n);
}

} // namespace

void Install() {
    if (!Available()) {
        return;
    }
    u8 before[sizeof(CallBefore)];
    if (!ReadGame(MemoryPatcher::g_eboot_address + HitFactor - sizeof(before), before,
                  sizeof(before)) ||
        std::memcmp(before, CallBefore, sizeof(before)) != 0 ||
        !InstallD1Detour(HitFactor, HitFactorSpan, OnHitFactor)) {
        LOG_ERROR(Config, "D1 Tester: the damage switches have no effect (unexpected code)");
    }
}

bool Available() {
    return Setting("D1_MISSION_STATE") != nullptr;
}

// The same camera as native/src/d1camera.c reads. shortcut: its place before the last shift of a
// few centimetres, which lies on the guest's stack; take that one if the names sit beside the enemy.
void SeenCamera(const u8* camera) {
    if (!d1_tester_overlay_on()) {
        return;
    }
    std::scoped_lock lock{view_mutex};
    std::memcpy(view.place, camera + 0x768, sizeof(view.place));
    std::memcpy(view.ahead, camera + 0x494, sizeof(view.ahead));
    std::memcpy(view.up, camera + 0x4A0, sizeof(view.up));
    std::memcpy(&view.fov, camera + 0x794, sizeof(view.fov));
}

void DrawOverlay() {
    if (!Available() || !d1_tester_overlay_on()) {
        return;
    }
    D1View now;
    {
        std::scoped_lock lock{view_mutex};
        now = view;
    }
    const ImVec2 size = ImGui::GetIO().DisplaySize;
    d1_tester_overlay(
        ReadGame, MemoryPatcher::g_eboot_address, Mission(), &now, size.x, size.y,
        [](float x, float y, const char* s) {
            const ImVec2 text = ImGui::CalcTextSize(s);
            const ImVec2 at{x - text.x / 2, y - text.y};
            auto* draw = ImGui::GetForegroundDrawList();
            draw->AddRectFilled(ImVec2(at.x - 4, at.y - 2), ImVec2(at.x + text.x + 4, y + 2),
                                IM_COL32(0, 0, 0, 160), 4.0f);
            draw->AddText(at, IM_COL32_WHITE, s);
        });
}

void Draw() {
    static const D1Tester page{
        .fold = Fold,
        .text = Text,
        .row = Row,
        .buttons = Buttons,
        .check = Check,
        .slider = Slider,
        .input = Input,
        .copy = Copy,
        .mission = Mission,
        .missions = Missions,
        .ask = Ask,
        .file = Places,
        .peek = ReadGame,
        .image = MemoryPatcher::g_eboot_address,
        .pos = Position,
        .go = D1Teleport::Go,
        .damage = Damage,
        .ammo = D1AmmoSynthesis::Fill,
    };
    d1_tester_page(&page);
}

} // namespace Core::D1TesterPage
