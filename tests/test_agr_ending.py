# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
"""The end of A Guardian Rises in the schedule a person plays (agr-steps-hand-played.txt)."""
from pathlib import Path
import unittest

MISSION = Path(__file__).parents[1] / 'ps4/fixtures/56578/mission'
HANGAR = '0x062dd95d'


def steps():
    """[(when, list, the rest)] of the schedule."""
    lines = (l.split('#')[0].split() for l in (MISSION / 'agr-steps-hand-played.txt').read_text(encoding='utf-8').splitlines())
    return [(f[1], f[3], f[4:]) for f in lines if f]


def rows(name):
    """{(group, kind, index): image or None} of a list."""
    parts = (l.split('#')[0].split() for l in (MISSION / name).read_text(encoding='utf-8').splitlines())
    return {(p[0], p[1], int(p[2])): bytes.fromhex(p[6]) if len(p) > 6 else None for p in parts if len(p) >= 5}


class Ending(unittest.TestCase):
    def test_the_ship_over_the_arena_is_gone_before_the_film(self):
        """The film has a ship of its own: one left standing in the hangar is seen beside it (#1888)."""
        lists = [name for _, name, _ in steps()]
        move = next(i for i, (_, _, rest) in enumerate(steps()) if '105' in rest)
        for ship in (2, 3):  # o_ship, o_ship_wires
            before, gone = (rows(lists[i])[(HANGAR, '0x4', ship)] for i in (move - 1, move))
            self.assertEqual((before[8], gone[8]), (1, 0))
            self.assertGreater(gone[0], before[0], 'a deleted object is a new incarnation, as delete_object() writes it')
            self.assertFalse(any((rows(n).get((HANGAR, '0x4', ship)) or bytes(9))[8] for n in lists[move:]))


if __name__ == '__main__':
    unittest.main()
