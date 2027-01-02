#!/usr/bin/env python3
# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
"""Add the live game's week to ps4/fixtures/56578/activities/live-weeks.tsv (run by .github/workflows/live-weeks.yml).

Usage: python3 -I tools/weeks/live_weeks.py

One request to a public page that shows the live week. The page has no date, so its Nightfall, story list, raid and Crucible
playlist must be the ones the table's own cycles give for this reset: a page that still shows last week is turned down by that.
Anything missing or unknown: nothing is written, exit 1. Standard library only.
"""
import html
import re
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TABLE = ROOT / "ps4/fixtures/56578/activities/live-weeks.tsv"
BOSSES = ROOT / "tools/script-host/tools/arena-gen/elder-weeks.tsv"
URL = "https://l0r3.dev/destiny1/weekly_reset.php"
WEEK = 7 * 86400
RESET = 1798534800  # Tuesday 29 December 2026, 09:00 UTC
NIGHTFALL, STRIKES, STORIES, ELDERS = "71,461,483,627", "320,505", "573,574,575,576,577", "333,334"
RAIDS, CRUCIBLE = "619,620,621,622,623,624,625,626", "357,358,359,361,366"

# The flags, found by their option sets: one modifier has the same tag in every list (activity-rule-programs.json).
MODIFIERS = {
    STRIKES: {"Airborne": 3436, "Berserk": 3437, "Arc Burn": 3438, "Brawler": 3440, "Catapult": 3441, "Chaff": 3442,
              "Fresh Troops": 3443, "Grounded": 3444, "Ironclad": 3445, "Juggler": 3446, "Lightswitch": 3447,
              "Match Game": 3448, "Exposure": 3449, "Small Arms": 3450, "Specialist": 3451, "Solar Burn": 3452,
              "Void Burn": 3453},
    STORIES: {"Arc Burn": 6832, "Solar Burn": 6833, "Void Burn": 6834, "Berserk": 6835, "Brawler": 6836,
              "Lightswitch": 6837, "Small Arms": 6838, "Specialist": 6839, "Juggler": 6840, "Grounded": 6841,
              "Chaff": 6843, "Fresh Troops": 6844, "Ironclad": 6845, "Match Game": 6846, "Exposure": 6847,
              "Airborne": 6848, "Catapult": 6849},
    ELDERS: {"Airborne": 5478, "Berserk": 5479, "Brawler": 5480, "Catapult": 5481, "Chaff": 5482, "Fresh Troops": 5483,
             "Grounded": 5488, "Ironclad": 5489, "Juggler": 5490, "Exposure": 5491, "Small Arms": 5492,
             "Specialist": 5493, "Solar Burn": 5494, "Trickle": 5495},
}
BONUSES = {"Grenade Kill Bonus": 5484, "Melee Kill Bonus": 5485, "Precision Kill Bonus": 5486, "Super Kill Bonus": 5487}
# The page's words for a round, and the faction's name and number in elder-weeks.tsv.
ROUNDS = {"Pilot Servitor or Keksis The Betrayed": ("Fallen", 1), "Overmind Minotaur or Seditious Mind": ("Vex", 2),
          "Sylok The Defiled or Wretched Knight": ("Hive", 3), "ValAruun or Noruusk": ("Cabal", 4)}
FIRST_BOSSES = 5452


def need(ok, why):
    if not ok:
        raise ValueError(why)


def sections(page):
    """[(title, [(name, text)])]: a title is bold, its lines read `name: text`."""
    out = []
    for part in re.split(r"<b>", page)[1:]:
        title, _, rest = part.partition("</b>")
        lines = [" ".join(html.unescape(re.sub(r"<[^>]*>", "", ln)).split()) for ln in re.split(r"<br\s*/?>", rest)]
        out.append((" ".join(html.unescape(title).split()), [tuple(s.strip() for s in (ln + ":").split(":")[:2]) for ln in lines if ln]))
    return out


def expected(table, group, kind, reset):
    """What the table's own weeks say is on at `reset`."""
    rows = [f for f in (ln.split("\t") for ln in table.splitlines()) if f[:2] == [group, kind]]
    return rows[(reset - int(rows[0][2])) // WEEK % len(rows)][4]


def rows(page, table, reset):
    found = sections(page)

    def section(title):
        hits = [(t, lines) for t, lines in found if t == title or t.startswith(title + ":")]
        need(len(hits) == 1, f"{len(hits)} sections {title!r}")
        t, lines = hits[0]
        return t[len(title) + 1:].strip(), lines

    def heroic(title, group, count):
        name, lines = section(title)
        names = [n for n, _ in lines if not n.startswith("(")]
        need(names[:1] == ["Heroic"], f"{title}: {names} does not begin with Heroic")
        return name, known(title, names[1:], MODIFIERS[group], count)

    def known(title, names, flags, count):
        need(len(set(names)) == len(names) == count and all(n in flags for n in names), f"{title}: {names} is not {count} known names")
        return names

    strike, lines = section("Weekly Nightfall")
    nightfall = (strike, {n for n, _ in lines if not n.startswith("(")})
    want, _, mods = expected(table, NIGHTFALL, "cycle", reset).partition(": ")
    need(nightfall == (want, set(mods.split(", "))), f"Nightfall: {nightfall}, this week has {want}: {mods} (not updated yet?)")
    _, strikes = heroic("Heroic Strikes", STRIKES, 3)
    story, stories = heroic("Weekly Story Playlist", STORIES, 2)
    crucible = [n for n, _ in section("Weekly Crucible Playlist")[1]]
    for group, got in ((STORIES, [story]), (RAIDS, [section("Weekly Featured Raid")[0]]), (CRUCIBLE, crucible)):
        want = expected(table, group, "list", reset)
        need(got == [want], f"{got}, this week has {want!r}")

    _, lines = section("Challenge of the Elders")
    lines = [ln for ln in lines if not ln[0].startswith("(")]
    bosses = [v for n, v in lines if n.startswith("Round ")]
    need([n for n, _ in lines[-3:]] == [f"Round {i} Boss" for i in (1, 2, 3)] and len(bosses) == 3 and all(b in ROUNDS for b in bosses),
         f"Elders: bosses {bosses}")
    names = [n for n, _ in lines[:-3]]
    bonus = known("Elders' bonus", [n for n in names if n in BONUSES], BONUSES, 1)
    elders = known("Elders", [n for n in names if n not in BONUSES], MODIFIERS[ELDERS], 2)
    order = ",".join(str(ROUNDS[b][1]) for b in bosses)
    weeks = [ln.split("\t") for ln in BOSSES.read_text(encoding="utf8").splitlines() if ln[:1].isdigit()]
    # Five orders are there twice, with the other boss of a faction; the page names both bosses, so the first is taken.
    place = next((int(w[0]) for w in weeks if w[1] == order), None)
    need(place is not None, f"Elders: no week has the bosses {bosses}")

    day = time.strftime("%Y-%m-%d", time.gmtime(reset))

    def row(group, flags, what):
        return "\t".join((group, "week", str(reset), ",".join(map(str, sorted(flags))), f"{day}: {what}"))

    return [
        row(STRIKES, [MODIFIERS[STRIKES][m] for m in strikes], ", ".join(strikes)),
        row(STORIES, [MODIFIERS[STORIES][m] for m in stories], ", ".join(stories)),
        row(ELDERS, [FIRST_BOSSES + place, BONUSES[bonus[0]], *(MODIFIERS[ELDERS][m] for m in elders)],
            f"{', '.join(elders + bonus)}; {', '.join(ROUNDS[b][0] for b in bosses)}"),
    ]


def main():
    table = TABLE.read_text(encoding="utf8")
    reset = RESET + (int(time.time()) - RESET) // WEEK * WEEK
    if f"\tweek\t{reset}\t" in table:
        print("This week is in the table.")
        return
    try:
        request = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0 (compatible; weekly-reset-reader)"})
        with urllib.request.urlopen(request, timeout=60) as answer:
            page = answer.read(1 << 20).decode("utf8")
        new = rows(page, table, reset)
    except (OSError, ValueError) as e:
        sys.exit(f"Nothing added: {e}")
    TABLE.write_text(table.rstrip("\n") + "\n" + "\n".join(new) + "\n", encoding="utf8", newline="\n")
    print("\n".join(new))


if __name__ == "__main__":
    main()
