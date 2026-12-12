// SPDX-FileCopyrightText: Copyright 2026 D1 Reimagined contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Project Tiger launcher - the live mission status, the pure parts (see mission_status.h).
#include "mission_status.h"

#include "d1l/json.h"
#include "update.h"

namespace d1l {
namespace {

bool knownStatus(std::string_view s) { return s == "works" || s == "issues" || s == "broken" || s == "crash" || s == "untested"; }

// Plain text: control characters (and DEL) dropped, at most kMissionStatusNoteMax characters (UTF-8 sequences are never cut in the middle).
std::string cleanNote(const std::string& in) {
    std::string out;
    std::size_t chars = 0;
    for (const char ch : in) {
        const unsigned char c = static_cast<unsigned char>(ch);
        if (c < 0x20 || c == 0x7f) continue;
        const bool continuation = (c & 0xC0) == 0x80;
        if (!continuation) {
            if (chars == kMissionStatusNoteMax) break;
            ++chars;
        } else if (out.empty()) {
            continue;  // a stray continuation byte at the start
        }
        out += ch;
    }
    return out;
}

}  // namespace

std::string missionStatusUrl(std::string_view releaseUrl, std::string_view override) {
    std::string url;
    if (!override.empty()) {
        url = std::string(override);
    } else {
        const std::size_t scheme = releaseUrl.find("://");
        if (scheme == std::string_view::npos) return {};
        const std::size_t end = releaseUrl.find_first_of("/?#", scheme + 3);
        url = std::string(releaseUrl.substr(0, end)) + kMissionStatusPath;
    }
    return urlAllowed(url) ? url : std::string();
}

MissionStatusMap parseMissionStatus(std::string_view text) {
    MissionStatusMap out;
    if (text.empty() || text.size() > kMissionStatusMaxBytes) return out;
    Json doc;
    std::string error;
    if (!Json::parse(text, doc, error) || !doc.isObject()) return out;
    const Json* version = doc.find("version");
    if (!version || version->type() != Json::Type::Number || version->asString() != "1") return out;
    const Json* missions = doc.find("missions");
    if (!missions || !missions->isObject()) return out;
    for (const auto& [key, value] : missions->members()) {
        int index = 0;
        if (!parseActivityIndex(key, index) || !value.isObject()) continue;
        const Json* status = value.find("status");
        if (!status || !status->isString() || !knownStatus(status->asString())) continue;
        const Json* note = value.find("note");
        out[index] = {status->asString(), note && note->isString() ? cleanNote(note->asString()) : std::string()};
    }
    return out;
}

std::string missionStatusLabel(const MissionStatus& s) {
    const auto with = [&](const char* word) { return std::string("(") + word + (s.note.empty() ? "" : ": " + s.note) + ")"; };
    if (s.status == "works") return "(works)";
    if (s.status == "untested") return "(untested)";
    if (s.status == "issues") return with("issues");
    if (s.status == "broken") return with("broken");
    if (s.status == "crash") return with("crashes");
    return {};
}

std::string missionMarker(const Activity& a, const MissionStatusMap* live) {
    if (live) {
        const auto it = live->find(a.index);
        if (it != live->end()) {
            std::string label = missionStatusLabel(it->second);
            if (!label.empty()) return label;
        }
    }
    return labMarker(a);
}

}  // namespace d1l
