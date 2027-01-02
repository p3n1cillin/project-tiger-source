# SPDX-License-Identifier: GPL-2.0-or-later
"""A bot that stands in a wall gets out (lab/crucible-bots/bodylab/brain.py). Offline: the game is made up."""
import sys
import unittest
from pathlib import Path
from unittest import mock

BODYLAB = Path(__file__).resolve().parents[1] / 'lab' / 'crucible-bots' / 'bodylab'
sys.path.insert(0, str(BODYLAB))
try:
    import brain
    import firetest
finally:
    sys.path.remove(str(BODYLAB))

WALL = (63.5, 39.5, 1.9)


class Standing(unittest.TestCase):
    def after(self, seconds, spot=(70.0, 39.5, 2.2), stuck=0, to=WALL):
        bot, nav = mock.Mock(i=6, errors={}), mock.Mock()
        nav.near_spot.return_value = spot
        with mock.patch.dict(brain.STILL, clear=True), mock.patch.object(brain, 'NAV', nav), \
                mock.patch.object(firetest, 'teleport') as put, mock.patch.object(firetest, 'drop') as drop:
            self.assertIsNone(brain.get_unstuck(None, bot, 100.0, WALL))
            bot.errors['stuck'] = stuck
            did = brain.get_unstuck(None, bot, 100.0 + seconds, to)
            return did, put.call_count, drop.call_count

    def test_it_is_put_on_floor_close_by(self):
        self.assertEqual(self.after(41), ('put on floor close by', 1, 0))

    def test_not_before_its_time_and_not_one_that_walks(self):
        self.assertEqual(self.after(39), (None, 0, 0))
        self.assertEqual(self.after(41, to=(66.0, 39.5, 1.9)), (None, 0, 0))

    def test_without_floor_only_one_that_tried_to_walk_starts_again(self):
        self.assertEqual(self.after(41, spot=None), (None, 0, 0))
        self.assertEqual(self.after(41, spot=None, stuck=5), ('kill plane', 0, 1))


if __name__ == '__main__':
    unittest.main()
