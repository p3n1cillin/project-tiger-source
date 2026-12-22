// SPDX-FileCopyrightText: Copyright 2026 D1 Reimagined contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Project Tiger launcher - typed JSON bridge contract between the Win32 C++ core and the
// WebView2 React UI (DESIGN-WEBVIEW2-UI.md §3). Portable (std only, no Windows calls), unit tested.
//
// Secrets: relay URLs (wss://) and unmasked tester keys (d1t_...) MUST NEVER cross this boundary
// from C++ into JS. Incoming key submissions move one way (setup/save-key) and are never echoed.
#pragma once

#include <cstdint>
#include <filesystem>
#include <optional>
#include <string>
#include <string_view>
#include <vector>

#include "d1l/hosted.h"

namespace d1l {

enum class BridgePhase { Checking, Updating, Failed, Restarting, Done };
enum class BridgeStep { Download, Verify, Unpack, Install, Restart };

struct UpdateSnapshot {
    BridgePhase phase = BridgePhase::Checking;
    BridgeStep step = BridgeStep::Download;
    std::uint64_t done = 0;
    std::uint64_t total = 0;
    std::string target;
    std::string failure;
};

struct InitSnapshot {
    std::string version;
    std::string releaseLabel;
    bool testerMode = false;
    Servers serversMode = Servers::Hosted;
};

enum class ActionType { Invalid, UiReady, UpdateRetry, WindowClose, OpenExternal, Play, Friends, TestTool, SetLanguage, HomeOpen };

struct BridgeAction {
    ActionType type = ActionType::Invalid;
    std::string target;  // OpenExternal: "discord" | "logs-folder" | "data-folder"; Play: "ours" | "this-pc" | "test";
                         // HomeOpen: "settings" | "setup" | "report-send" | "report-save" | "activities" | "known-issues";
                         // TestTool: "teleport" (D1_TELEPORT) | "items" (open the item manager); Friends: "refresh" | "request" | "accept" | "decline" | "remove"
    std::string session; // Play on "test" only: "orbit" | "mission1" | "tower", or "test-together" (hosted "test" only) (Our servers and This PC always start the shared set / Orbit)
    int activity = 0;      // Play on "test" with session mission1: the activity index (1-65535), 0 for none
    bool enabled = false;  // TestTool "teleport": the new state of the toggle
    int language = 1;      // SetLanguage: a PS4 system language id (kLanguageIds)
    std::string name;    // Friends (not refresh): a valid Guardian name (accountNameOk)
    std::string error;   // non-empty when Invalid
};

// Map d1_update phase/step/state values into a redacted bridge UpdateSnapshot.
UpdateSnapshot snapshotFromUpdate(BridgePhase phase, BridgeStep step, std::uint64_t done, std::uint64_t total,
                                  std::string_view target, std::string_view failure);

// True if `text` contains no secret markers (wss:// URLs or full unmasked d1t_... keys).
bool bridgeTextRedacted(std::string_view text);

// Scrubs accidental secret substrings before serializing text to the WebView2 UI.
std::string sanitizeBridgeText(std::string_view raw);

// Serialize HostMessage envelopes as UTF-8 JSON for CoreWebView2::PostWebMessageAsJson.
std::string encodeInitMessage(const InitSnapshot& init);
std::string encodeUpdateStateMessage(const UpdateSnapshot& state);

// The game language ids this copy of the game has data for, ascending; nullopt: not known, and the page offers every shipped language.
using GameLanguages = std::optional<std::vector<int>>;

// The base game's and the update's packages folders, with their modification times: what a scan reads, and what tells that it is out of date.
struct PackageDirs {
    std::filesystem::path base, update;
    std::optional<std::filesystem::file_time_type> baseTime, updateTime;
    bool operator==(const PackageDirs&) const = default;
};
// `update` empty: <game>-UPDATE, as linux/d1-launcher.py game_package_dirs. Two stat calls.
PackageDirs packageDirs(const std::filesystem::path& game, const std::filesystem::path& update);
// As linux/d1_ui_bridge.py package_languages: the locale in each .pkg file's header. nullopt unless the base folder was fully read (missing,
// unlistable, no package in it, or one of its packages unreadable); an unreadable update folder or file only adds no language. Slow on a
// cold disk: not on the UI thread.
GameLanguages packageLanguages(const PackageDirs& dirs);

// The last scan's answer, one scan at a time. A failed scan is an answer too (nullopt), so those folders are not read again until they change.
struct GameLanguageCache {
    std::optional<PackageDirs> scanned, scanning;
    GameLanguages result;
    // The answer for `dirs`, nullopt while there is none. `start`: the caller must scan `dirs` now and hand the answer to finish().
    GameLanguages get(const PackageDirs& dirs, bool& start);
    void finish(GameLanguages languages);
};

// The home screen's info panels. An empty string is "not available": the UI says so and nothing is invented.
struct InfoSnapshot {
    std::string rotation, players, status, news;
    bool teleport = false;  // D1_TELEPORT in the launcher settings (Test tools toggle)
    int language = 1;       // D1_LAUNCHER_LANGUAGE in the launcher settings: the game language id (1 = English when none is saved)
    std::string setup;          // the Setup button's text ("Setup", or "Setup  N of N" once the checks ran); "" outside a tester release
    std::string setupState;     // the Setup status pill's text ("Setup needed", "Ready: our servers"...); ""
    std::string setupNext;      // the Setup step Play runs first (d1l::nextStepLabel); "" when Play can start the game
    std::string setupHint;      // that step's hint
    std::string activitiesWhy;  // why Missions & strikes is off, in a sentence; "" when it is on
    GameLanguages languages;    // left out of the message while unknown
};
std::string encodeInfoMessage(const InfoSnapshot& info);

// The site's public info endpoints (same origin as /api/notice), polled at most once a minute. siteApiUrl is "" for an address that may not
// be fetched (update.h urlAllowed).
constexpr const char* kPlayersOnlinePath = "/api/players-online";
constexpr const char* kRotationPath = "/api/rotation";
constexpr std::size_t kInfoMaxBytes = 16 * 1024;
std::string siteApiUrl(std::string_view releaseUrl, std::string_view path);
// {"online":N,"in_activity":null|N} -> "N players online"; "" when the answer is not that shape (a missing/invalid "online").
std::string playersOnlineText(std::string_view json);
// {"week_start":"<iso>","items":[{"kind","name"}]} -> "Kind: Name; Kind: Name"; with no items "Rotation not published yet (week of YYYY-MM-DD)"
// (the date part is left out when week_start has no leading date). "" when the answer is not that shape.
std::string rotationText(std::string_view json);

// The friends answer as a "state/friends" message: HTTP `status` and `body` of GET/POST <site>/api/friends (status 0: no connection). A 200 with
// the documented shape gives {friends:[{name,online}],incoming:[],outgoing:[],error:""}; anything else gives {error:"<text>"} only (the UI keeps
// the lists it has). Names that are not valid Guardian names are dropped; the error text is cleaned (cleanServerMessage) and redacted.
std::string encodeFriendsMessage(int status, std::string_view body);
// The JSON body of a friends POST: {"name":"<name>"}.
std::string friendsRequestBody(std::string_view name);

// Format byte count concisely ("12.4 MB", "850 KB", etc.) for bridge payloads.
std::string formatBridgeBytes(std::uint64_t bytes);

// Parse and strictly validate a ClientAction JSON payload sent from JS via postMessage.
BridgeAction parseClientAction(std::string_view jsonText);

}  // namespace d1l
