# SPDX-License-Identifier: GPL-2.0-or-later
"""The item maker's other vehicles (lab/item-maker/vehicles.py): only what is loaded and can be called goes into the Guardian's record, and his sparrow comes back."""
import struct
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'lab' / 'item-maker'))
import making  # noqa: E402
import vehicles as v  # noqa: E402

BASE, NEED, OWN = 0x400000, 0x80801234, 0x6003
SPARROW, PIKE, LAME, CRATE = 0x80A7E001, 0x80A7E002, 0x80A7E003, 0x80A7E004      # one package
SPARROWS, PIKES, LAMES = 0x11, 0x22, 0x33


class Memory:
    """The game as far as this looks: one package of objects, one of parts, the Guardian's own record."""

    def __init__(self):
        self.b, self.top = {}, 0x10000000
        chain, self.pages, players, player = self.room(16), self.room(64 * 0x4000), self.room(16), self.room(0x3000)
        self.put(BASE + v.POOLS, 'Q', chain)
        self.put(chain, 'QQ', self.pages, 64)
        need = self.room(4)
        self.put(BASE + v.PART, 'Q', need)
        self.put(need, 'I', NEED)
        self.put(BASE + v.PLAYERS, 'Q', players)
        self.put(players + 8, 'Q', player)
        self.put(player + v.OWN, 'I', OWN)
        self.kinds = self.package(SPARROW, 0x2000)
        self.package(0x80A80000, 0x1000)
        self.part(0x80A80001, NEED)
        self.part(0x80A80002, 0x80809999)
        for tag, sort, part, kind in ((SPARROW, SPARROWS, 0x80A80001, 12), (PIKE, PIKES, 0x80A80001, 12), (LAME, LAMES, 0x80A80002, 12), (CRATE, 0x44, 0x80A80001, 14)):
            self.vehicle(tag, sort, part, kind)
        page = self.pages + 64 * (OWN >> 13)
        start = self.room(0x2000 * 8)
        self.put(page + 0x10, 'Q', start)
        self.put(page + 0x30, 'I', 0x1800)
        self.own = start + (OWN & 0x1FFF) * 0x1800
        self.put(self.own + 0x24, 'I', OWN)
        self.put(self.own + v.CALLS, 'I', SPARROW)

    def room(self, n):
        self.top += 0x1000000
        return self.top

    def put(self, at, fmt, *what):
        self.write(at, struct.pack('<' + fmt, *what))

    def write(self, at, data):
        for i, x in enumerate(data):
            self.b[at + i] = x

    def read(self, at, n):
        if at < 0x1000:
            raise OSError('nothing there')
        if n > 0x10000:                                              # the whole list of pages: only what is in it counts
            out = bytearray(n)
            for a, x in self.b.items():
                if at <= a < at + n:
                    out[a - at] = x
            return bytes(out)
        return bytes(self.b.get(at + i, 0) for i in range(n))

    some = read

    def u(self, at, fmt):
        return struct.unpack('<' + fmt, self.read(at, struct.calcsize('<' + fmt)))[0]

    def package(self, tag, stride):
        page = self.pages + 64 * ((tag >> 13) & 0x3FFF)
        table, kinds, count, start = self.room(0x40), self.room(0x100), self.room(0x20), self.room(0x100000)
        self.put(page + 0x10, 'QQ', start, table)
        self.put(page + 0x30, 'I', stride)
        self.put(table, 'QQI', count, kinds, 4)
        self.put(table + 0x28, 'I', v.NONE)
        self.put(count + 0x1C, 'H', 6)
        return kinds

    def at(self, tag):
        page = self.pages + 64 * ((tag >> 13) & 0x3FFF)
        return self.u(page + 0x10, 'Q') + (tag & 0x1FFF) * self.u(page + 0x30, 'I')

    def part(self, tag, what):
        self.put(self.at(tag) + 0x18, 'Q', 0x40)
        self.put(self.at(tag) + 0x40 + 0x14, 'I', what)

    def vehicle(self, tag, sort, part, kind):
        at = self.at(tag)
        self.put(at + 8, 'Q', 0x10)
        self.put(at + 0x20, 'QQ', 1, 0x88)
        self.put(at + v.KIND_NAME, 'I', sort)
        self.write(at + 0xA6, bytes([kind]))
        self.write(at + 0xAC, v.MARK)
        self.put(at + 0xC0, 'I', part)
        self.there(tag, True)

    def there(self, tag, yes):
        self.put(self.kinds + 4 * (tag & 0x1FFF), 'I', v.OBJECT if yes else v.NONE)

    def calls(self):
        return self.u(self.own + v.CALLS, 'I')


class Vehicles(unittest.TestCase):
    def setUp(self):
        self.m, self.on = Memory(), True
        self.v = v.Vehicles(lambda: self.on, lambda: (self.m, BASE))

    def again(self):
        self.v.looked = -99.0
        self.v.round()

    def test_it_offers_what_is_loaded_and_can_be_called(self):
        self.assertEqual(self.v.game, None)
        self.v.round()
        self.assertEqual(self.v.here, {SPARROWS: [SPARROW], PIKES: [PIKE]}, 'not the crate, nor the one without the part')
        self.assertEqual([x['id'] for x in self.v.state()['here']], [PIKES], 'his own sort is the first line of the list')
        for sort in (LAMES, 0x44, 5):
            with self.assertRaises(making.Wrong):
                self.v.choose(sort)
        self.assertEqual(self.m.calls(), SPARROW)

    def test_a_pick_goes_in_stays_in_and_comes_out(self):
        self.v.round()
        self.v.choose(PIKES)
        self.assertEqual(self.m.calls(), PIKE)
        other = SPARROW | 5                                         # he puts on another sparrow: the game writes its own
        self.m.vehicle(other, SPARROWS, 0x80A80001, 12)
        self.m.put(self.m.own + v.CALLS, 'I', other)
        self.v.round()
        self.assertEqual((self.m.calls(), self.v.sparrow), (PIKE, other))
        self.v.choose(None)
        self.assertEqual(self.m.calls(), other)

    def test_where_it_is_not_loaded_his_sparrow_comes(self):
        self.v.round()
        self.v.choose(PIKES)
        self.m.there(PIKE, False)
        self.v.round()
        self.assertEqual(self.m.calls(), SPARROW, 'at once, not with the next look around')
        self.again()
        self.assertEqual(self.v.state()['here'], [])
        self.m.there(PIKE, True)
        self.again()
        self.assertEqual(self.m.calls(), PIKE, 'back in the area')

    def test_the_switch_and_the_end_take_it_out(self):
        self.v.round()
        self.v.choose(PIKES)
        self.on = False
        self.again()
        self.assertEqual(self.m.calls(), SPARROW)
        self.on = True
        self.again()
        self.assertEqual(self.m.calls(), PIKE)
        self.v.end()
        self.assertEqual(self.m.calls(), SPARROW)

    def test_no_sparrow_no_world_no_game(self):
        self.v.round()
        self.v.choose(PIKES)
        self.m.put(self.m.own + v.CALLS, 'I', v.NONE)
        self.v.round()
        self.assertEqual(self.m.calls(), v.NONE, 'without a sparrow there is nothing to call')
        self.m.put(self.m.own + 0x24, 'I', 0)
        self.v.round()
        self.assertIn('world', self.v.state()['note'])

        def gone(*_):
            raise OSError('the game is not running')
        self.m.read = gone
        self.v.round()
        self.assertEqual((self.v.game, self.v.state()['note']), (None, 'the game is not running'))
        self.v.end()


if __name__ == '__main__':
    unittest.main()
