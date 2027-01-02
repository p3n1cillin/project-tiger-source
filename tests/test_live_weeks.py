# SPDX-License-Identifier: GPL-2.0-or-later
"""tools/weeks/live_weeks.py: the live week's page becomes the table's rows, or nothing."""
import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("live_weeks", ROOT / "tools/weeks/live_weeks.py")
lw = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lw)

# The page's form, with the names of 29 December 2026.
PAGE = """<br><b>DESTINY 1 WEEKLY RESET</b><br><br><b>Weekly Nightfall: The Nexus</b> (Light380)<br>Epic: a<br>Berserk: b<br>Small Arms: c
<br>Fresh Troops: d<br>Match Game: e<br><br><b>Heroic Strikes: SIVA Crisis Heroic</b> (Light350)<br>Heroic: a    <br>Arc Burn: b    <br>
Exposure: c<br>Catapult: d<br><br><b>Weekly Featured Raid: Vault of Glass</b> (Light390)<br>Heroic: a<br><br>
<b>Weekly Story Playlist: The Iron Lords</b> (Light380)<br>Heroic: Heroic<br>Match Game: Match Game<br>Airborne: Airborne<br><br>
<b>Challenge of the Elders</b> (Light390)<br> Berserk: a<br>Juggler: b<br>Super Kill Bonus: c<br>
Round 1 Boss: Pilot Servitor or Keksis The Betrayed<br>Round 2 Boss: Sylok The Defiled or Wretched Knight<br>
Round 3 Boss: Overmind Minotaur or Seditious Mind<br><br><b>Prison of Elders</b> (Level 32)<br>x<br><br><b>Prison of Elders</b> (Level 34)<br>y<br>
<br><b>Weekly Crucible Playlist</b>    <br>Mayhem Rumble<br><br></p>"""


class LiveWeeks(unittest.TestCase):
    def setUp(self):
        self.table = lw.TABLE.read_text(encoding="utf8")

    def test_the_known_week_gives_the_rows_made_by_hand(self):
        got = [r.split("\t")[:4] for r in lw.rows(PAGE, self.table, lw.RESET)]
        hand = [ln.split("\t")[:4] for ln in self.table.splitlines() if f"\tweek\t{lw.RESET}\t" in ln]
        self.assertEqual(len(hand), 3)
        self.assertEqual(got, hand)

    def test_anything_else_gives_nothing(self):
        for old, new in (("Exposure: c", "Angry: c"), ("Exposure: c", "Arc Burn: c"), ("Exposure: c<br>", ""), ("The Nexus", "The Will of Crota"),
                         ("Vault of Glass", "Crota's End"), ("Mayhem Rumble", "Doubles"), ("Super Kill Bonus: c", "x: c"),
                         ("Round 2 Boss: Sylok The Defiled", "Round 2 Boss: Skolas"), ("Challenge of the Elders", "Court of Oryx"), (PAGE, "")):
            with self.subTest(old=old[:30], new=new), self.assertRaises(ValueError):
                lw.rows(PAGE.replace(old, new), self.table, lw.RESET)
        with self.assertRaisesRegex(ValueError, "not updated yet"):
            lw.rows(PAGE, self.table, lw.RESET + lw.WEEK)


if __name__ == "__main__":
    unittest.main()
