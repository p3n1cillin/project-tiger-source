// SPDX-FileCopyrightText: Copyright 2026 D1 Reimagined contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Destiny.exe - the in-game report worker (see ingame_report_win.h).
#include "ingame_report_win.h"

#include <atomic>
#include <chrono>
#include <filesystem>
#include <mutex>
#include <thread>

#include "d1l/file_guard.h"
#include "d1l/ingame_report.h"
#include "event_log.h"
#include "win_util.h"

namespace d1_ingame {
namespace {

namespace fs = std::filesystem;
using d1lw::widen;

std::atomic<unsigned> generation{0};
std::mutex lock;
d1_upload::Inputs inputs;
d1l::SessionFacts facts;
bool published = false;
Paths current;

void removeFiles(const Paths& p) {
    std::error_code ec;
    for (const std::wstring* f : {&p.request, &p.result}) {
        if (!f->empty()) fs::remove(fs::path(*f), ec);
        if (!f->empty()) fs::remove(fs::path(*f + L".tmp"), ec);
    }
}

void writeResult(const Paths& p, unsigned gen, std::int64_t ms, bool ok, const std::string& id, const std::string& message) {
    if (generation.load() != gen) return;  // the session ended: nothing is left behind
    d1l::writeDurable(fs::path(p.result), d1l::inGameResultJson(ms, ok, id, message));
    if (generation.load() != gen) {  // it ended meanwhile
        std::error_code ec;
        fs::remove(fs::path(p.result), ec);
    }
    d1_events::write(std::wstring(L"in-game report result written: ") + (ok ? L"sent " + widen(id) : L"not sent: " + widen(message)));
}

void handle(const Paths& p, unsigned gen) {
    std::string text;
    const bool read = d1l::readFileBytes(fs::path(p.request), text);
    std::error_code ec;
    fs::remove(fs::path(p.request), ec);  // read, then deleted
    d1l::InGameRequest req;
    std::string error;
    if (!read || !d1l::parseInGameRequest(text, req, error)) {
        d1_events::write(L"in-game report request refused: " + widen(read ? error : std::string("unreadable")));
        writeResult(p, gen, req.requestedUnixMs, false, {}, "the request could not be read");
        return;
    }
    d1_events::write(L"in-game report requested (" + std::wstring(req.screenshotRequested ? L"with" : L"without") + L" screenshot, " +
                     (req.hasPosition ? L"with" : L"without") + L" position): sending as the Report a problem button does, the in-game press is the confirmation");
    std::string png;
    if (req.screenshotRequested && !p.screenshots.empty()) {
        if (!d1l::waitForScreenshot(fs::path(p.screenshots), req.requestedUnixMs, d1l::kInGameScreenshotWaitMs, png)) {
            png.clear();
            d1_events::write(L"in-game report: no screenshot written in time (or too large); sent without");
        }
    }
    d1_upload::Inputs in;
    d1l::SessionFacts f;
    bool have = false;
    {
        std::lock_guard<std::mutex> g(lock);
        in = inputs;
        f = facts;
        have = published;
    }
    if (!have) {
        writeResult(p, gen, req.requestedUnixMs, false, {}, "the launcher is not ready");
        return;
    }
    const d1_upload::InGameOutcome out = d1_upload::submitInGame(in, f, d1l::inGameDescription(req), png);
    writeResult(p, gen, req.requestedUnixMs, out.ok, out.id, out.message);
}

}  // namespace

void begin(const Paths& paths) {
    const unsigned gen = ++generation;
    {
        std::lock_guard<std::mutex> g(lock);
        current = paths;
        published = false;
    }
    if (paths.request.empty() || paths.result.empty()) return;
    removeFiles(paths);
    std::thread([paths, gen] {
        while (generation.load() == gen) {
            std::error_code ec;
            if (fs::exists(fs::path(paths.request), ec)) handle(paths, gen);
            for (int i = 0; i < 10 && generation.load() == gen; ++i) std::this_thread::sleep_for(std::chrono::milliseconds(100));
        }
    }).detach();
}

void publish(const d1_upload::Inputs& in, const d1l::SessionFacts& f) {
    std::lock_guard<std::mutex> g(lock);
    inputs = in;
    facts = f;
    published = true;
}

void end() {
    ++generation;
    Paths p;
    {
        std::lock_guard<std::mutex> g(lock);
        p = current;
    }
    removeFiles(p);
}

}  // namespace d1_ingame
