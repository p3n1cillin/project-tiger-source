# SPDX-License-Identifier: GPL-2.0-or-later
"""A bot's hand on something that can be used (lab/crucible-bots/bodylab/uses.py), on a made-up game: the part of a body that looks for things, with a tick that
does what 0x6B3AA0 does with the button. No game."""
import os
import struct
import sys
import types
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'lab', 'crucible-bots', 'bodylab'))
import goto  # noqa: E402
import uses  # noqa: E402

BASE, POOL, PLAYERS, PARTS = 0x400000, 0x10_0000_0000, 0x10_0001_0000, 0x10_0100_0000
NOBODY = struct.pack('<II', 0x811C9DC5, 0xFFFFFFFF)
GHOST = struct.pack('<II', 7, 0x1234)


class Game:
    """Three players; `right`: is it the program that was read."""

    def __init__(self, right=True):
        self.base, self.p, self.tracker, self.mem, self.alive = BASE, self, types.SimpleNamespace(pair=self.pair), {}, {GHOST}
        self.put(BASE + uses.SITE, uses.CODE if right else b'\x90' * 8)
        self.put(BASE + goto.PLAYER_POOL, struct.pack('<Q', POOL))
        self.put(POOL + 8, struct.pack('<Q', PLAYERS))
        for i in range(3):
            self.put(PLAYERS + i * uses.STRIDE + uses.SEEKER, struct.pack('<I', 0x100 + i))
            part = bytearray(0x210)
            for at in (uses.HELD, uses.DONE, uses.NEAR):
                part[at:at + 8] = NOBODY
            self.mem[PARTS + 0x1000 * i] = part

    def put(self, at, what):
        self.mem[at] = bytearray(what)

    def _of(self, at):
        start = max(a for a in self.mem if a <= at)
        return self.mem[start], at - start

    def read(self, at, n):
        block, k = self._of(at)
        if k + n > len(block):
            raise OSError('nothing there')
        return bytes(block[k:k + n])

    def write(self, at, what):
        block, k = self._of(at)
        block[k:k + len(what)] = what

    def u(self, at, kind='I'):
        return struct.unpack('<' + kind, self.read(at, struct.calcsize(kind)))[0]

    def pair(self, raw):
        if bytes(raw) not in self.alive:
            raise ValueError('gone')
        return 1

    def part(self, i):
        return self.mem[PARTS + 0x1000 * i]

    def tick(self, i, ms, near):
        """0x6B3AA0: what is near; with the button down it is held; long enough, and it is done."""
        part = self.part(i)
        part[uses.NEAR:uses.NEAR + 8] = GHOST if near else NOBODY
        part[uses.NEAR_NEED:uses.NEAR_NEED + 4] = struct.pack('<i', 2000)
        held = bytes(part[uses.HELD:uses.HELD + 8]) != NOBODY
        if not part[uses.BUTTON] or not near:
            part[uses.HELD:uses.HELD + 8], self.left = NOBODY, 2000
        elif not held:
            part[uses.HELD:uses.HELD + 8], self.left = GHOST, 2000
            part[uses.NEED:uses.NEED + 4] = struct.pack('<i', 2000)
        else:
            self.left -= ms
            if self.left <= 0:
                part[uses.USES:uses.USES + 4] = struct.pack('<I', struct.unpack_from('<I', part, uses.USES)[0] + 1)
                part[uses.HELD:uses.HELD + 8], part[uses.BUTTON + 1] = NOBODY, 1


class Uses(unittest.TestCase):
    def setUp(self):
        for known in (uses._SINCE, uses._DOWN, uses._KNOWN):
            known.clear()
        was = goto._object
        self.addCleanup(setattr, goto, '_object', was)
        goto._object = lambda p, base, handle: PARTS + 0x1000 * (handle - 0x100)
        self.t = 0.0

    def offer(self, game, i):
        return uses.offer(game, i, lambda: self.t)

    def test_the_prompt_is_what_the_part_has_near(self):
        game = Game()
        self.assertEqual(self.offer(game, 1), {'prompt': False, 'held': 0.0, 'count': 0, 'need': 0})
        game.tick(1, 50, near=True)
        self.assertEqual(self.offer(game, 1), {'prompt': True, 'held': 0.0, 'count': 0, 'need': 2000})
        self.assertFalse(self.offer(game, 2)['prompt'], "another bot's is not its own")
        game.alive.clear()
        self.assertFalse(self.offer(game, 1)['prompt'], 'the thing is gone, only its number is still there')

    def test_a_bot_holds_until_it_is_done_and_lets_go(self):
        game, held = Game(), 0.0
        for _ in range(60):
            game.tick(1, 50, near=True)
            self.t += 0.05
            held = max(held, self.offer(game, 1)['held'])
            self.assertTrue(uses.hold(game, 1, True))
            if self.offer(game, 1)['count']:
                break
        self.assertEqual(self.offer(game, 1)['count'], 1)
        self.assertGreater(held, 1.8)
        self.assertEqual(bytes(game.part(1)[uses.BUTTON:uses.BUTTON + 2]), b'\0\0', 'what has gone through is let go, as the game does it')
        self.assertEqual(bytes(game.part(2)[uses.BUTTON:uses.BUTTON + 2]), b'\0\0')

    def test_letting_go_in_between_begins_again(self):
        game = Game()
        for n in range(120):
            game.tick(1, 50, near=True)
            uses.hold(game, 1, n % 30 != 29)                 # (1.5 s at a time)
        self.assertEqual(self.offer(game, 1)['count'], 0)

    def test_nothing_is_written_for_who_holds_nothing(self):
        game = Game()
        game.write = lambda *a: self.fail('written')
        self.assertTrue(uses.hold(game, 1, False))

    def test_another_program_or_no_body(self):
        game = Game(right=False)
        self.assertIsNone(self.offer(game, 1))
        self.assertFalse(uses.hold(game, 1, True))
        uses._KNOWN.clear()
        game = Game()
        game.put(PLAYERS + uses.STRIDE + uses.SEEKER, b'\xff' * 4)
        self.assertIsNone(self.offer(game, 1))
        self.assertFalse(uses.hold(game, 1, True))
        self.assertTrue(uses.hold(game, 1, False))


class WhoeverCarriesYourIdentity(unittest.TestCase):
    """The game writes their button itself, each tick, out of their action: so it has to be in there (brain.py). Read in the source: the brain's step needs a game."""

    def test_the_button_is_in_the_action_as_well(self):
        with open(os.path.join(os.path.dirname(uses.__file__), 'brain.py'), encoding='utf-8') as f:
            step = f.read().split('uses.hold(self.g, self.i')[0][-3500:]
        self.assertRegex(step, r"& INTERACT and is_local\(self\.g, self\.i\):\n(?:\s+#.*\n)*\s+mv_\[SQUARE\] = int\(mv_\.get\(SQUARE, 0\)\) \| 2\n")


if __name__ == '__main__':
    unittest.main()
