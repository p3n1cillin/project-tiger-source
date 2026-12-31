"""The trigger-driven Breach lists (tools/ps4_setup/d1-breach-waves.py) against the real base list."""
import importlib.util
from pathlib import Path
import struct
import unittest

ROOT = Path(__file__).parents[1]
SPEC = importlib.util.spec_from_file_location('breach_waves', ROOT / 'tools/ps4_setup/d1-breach-waves.py')
M = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(M)
BASE = (ROOT / 'ps4/fixtures/56578/mission/agr-b-graveyard.txt').read_text().splitlines(keepends=True)


def breach_rows(text):
    """{(kind, index): (tag, hex)} for the Breach rows that carry a state."""
    rows = {}
    for line in text.splitlines():
        p = line.split()
        if len(p) >= 7 and p[0].lower() == M.BREACH:
            rows[(p[1].lower(), int(p[2]))] = (p[5], p[6])
    return rows


def desired(hex_):
    b = bytes.fromhex(hex_)
    return struct.unpack_from('<h', b, 0x30)[0], struct.unpack_from('<I', b, 0x44)[0]


def entries(hex_):
    return struct.unpack_from('<I', bytes.fromhex(hex_), 0x2C)[0]


def command(hex_):
    """(cookie, pc, count, first atom kind, its end kind, its name hash) of a member A image."""
    b = bytes.fromhex(hex_)
    return struct.unpack_from('<III', b, 0xB0) + struct.unpack_from('<II', b, 0xC0) + (struct.unpack_from('<I', b, 0xD0)[0],)


class BreachWaves(unittest.TestCase):
    def setUp(self):
        self.lists = dict(M.build(BASE, gen=2, count=1))

    def test_one_list_per_trigger_plus_the_armed_one(self):
        self.assertEqual(list(self.lists), ['agr-bw-armed.txt'] + [f'agr-bw-{t}.txt' for t, _ in M.WAVES])

    def test_the_armed_list_arms_every_wave_and_places_only_the_opening(self):
        rows = breach_rows(self.lists['agr-bw-armed.txt'])
        for t, _ in M.WAVES:
            self.assertEqual(rows[('0x1d', t)], ('0x80800463', M.ARMED))
        live = sorted(i for (k, i), (_, h) in rows.items() if k == '0x1' and desired(h)[0] > 0)
        self.assertEqual(live, sorted(M.OPENING))

    def test_a_wave_places_its_squads_and_stops_the_earlier_ones_refilling(self):
        rows = breach_rows(self.lists['agr-bw-110.txt'])
        for i in (24, 38):
            self.assertEqual(desired(rows[('0x1', i)][1]), (0, 2))
            self.assertEqual(entries(rows[('0x1', i)][1]), 1, i)  # an explicit zero, not the default
        for i in M.OPENING + (21,):
            self.assertEqual(desired(rows[('0x1', i)][1]), (0, 2), i)
        self.assertEqual(rows[('0x1d', 108)][1], M.UNARMED)
        self.assertEqual(rows[('0x1d', 110)][1], M.UNARMED)
        self.assertEqual(rows[('0x1d', 111)][1], M.ARMED)
        self.assertNotIn(('0x1', 72), rows)

    def test_names_hash_with_fnv1(self):
        self.assertEqual(M.member_states.fnv1('enc_breach_m0'), int(M.BREACH, 16))  # the bundle's group
        self.assertEqual(M.member_states.action_hash('0x2AC3BDBA'), M.member_states.fnv1('act_fallen_vault_right'))

    def test_a_wave_enters_its_named_members(self):
        rows = breach_rows(self.lists['agr-bw-110.txt'])
        for sub, action in ((25, 'act_fallen_intro_vandal_drop'), (39, 'act_fallen_vault_right')):
            tag, hex_ = rows[('0x2', sub)]
            self.assertEqual(tag, M.member_states.TAG)
            self.assertEqual(command(hex_), (2, 0, 1, 1, 0, M.member_states.fnv1(action)))
            # the optional binding stays absent (a present one is looked up unguarded at 0x1BDCC1)
            self.assertEqual(bytes.fromhex(hex_)[0x50:0x5C].hex(), 'c59d1c81ff00ffffffffffff')
        self.assertNotIn(('0x2', 43), rows)  # dropdown e's member waits for trigger 111

    def test_entered_members_and_their_squads_carry_into_later_lists(self):
        first = breach_rows(self.lists['agr-bw-110.txt'])
        last = breach_rows(self.lists['agr-bw-107.txt'])
        for key in (('0x1', 38), ('0x2', 39), ('0x1', 24), ('0x2', 25)):
            self.assertEqual(first[key], last[key], key)

    def test_every_entrance_member_is_a_member_row_of_the_base(self):
        rows = {(p[1].lower(), int(p[2])) for p in (l.split() for l in BASE) if len(p) >= 5 and p[0].lower() == M.BREACH}
        placed = {s for _, squads in M.WAVES for s in squads}
        for squad, entered in M.ENTRANCES.items():
            self.assertIn(squad, placed)
            for sub, _ in entered:
                self.assertIn(('0x2', sub), rows)
        self.assertNotIn(61, {m for e in M.ENTRANCES.values() for m, _ in e})  # 2__dreg_c is never entered

    def test_no_entrances_keeps_the_squads_only_lists(self):
        rows = breach_rows(dict(M.build(BASE, gen=2, count=1, entrances=False))['agr-bw-110.txt'])
        for i in (24, 38):
            self.assertEqual(desired(rows[('0x1', i)][1]), (1, 2))
        self.assertFalse([k for k in rows if k[0] == '0x2'])

    def test_member_counts_squads_place_their_script_bodies(self):
        rows = breach_rows(self.lists['agr-bw-107.txt'])
        for i, bodies in M.MEMBER_COUNTS.items():
            self.assertEqual(desired(rows[('0x1', i)][1])[1], 2, i)
        self.assertEqual(desired(breach_rows(self.lists['agr-bw-116.txt'])[('0x1', 55)][1]), (2, 2))
        self.assertEqual(desired(rows[('0x1', 76)][1]), (3, 2))

    def test_every_squad_placed_in_the_last_list_has_one_entry(self):
        # No entry (+0x2C = 0) makes the client place its default again: a spent squad must not refill.
        rows = breach_rows(self.lists['agr-bw-107.txt'])
        for i in {s for _, squads in M.WAVES for s in squads}:
            self.assertEqual(entries(rows[('0x1', i)][1]), 1, i)
            if i != 76:  # the last wave's own squad is still live
                self.assertEqual(desired(rows[('0x1', i)][1]), (0, 2), i)

    def test_lists_change_only_breach_rows_and_the_ghosts_lines(self):
        for text in self.lists.values():
            got = text.splitlines()
            self.assertEqual(len(got), len(BASE))
            for a, b in zip(BASE, got):
                if a.split()[:1] != [M.BREACH] and a.split()[:3] not in [[M.DIALOGUE, '0x5', str(n)] for n in M.LINES.values()]:
                    self.assertEqual(a.rstrip('\n'), b)

    def test_the_ghost_speaks_at_the_bridge_and_at_the_way_out(self):
        def said(name):
            return {int(p[2]) for p in (l.split() for l in self.lists[name].splitlines()) if p[:2] == [M.DIALOGUE, '0x5'] and len(p) > 5}
        before = said('agr-bw-112.txt')
        self.assertEqual(said('agr-bw-113.txt') - before, {21})
        self.assertEqual(said('agr-bw-119.txt') - before, {21, 22, 41})
        self.assertNotIn(41, said('agr-bw-116.txt'))
        self.assertIn(41, said('agr-bw-106.txt'))
        self.assertLessEqual({36, 38, 40}, before)
        self.assertLessEqual({20, 23, 24}, before)  # after the rifle; the cache's and the mines' wait for their place

    def test_garage_fallback_volumes_and_objective_squad(self):
        early = breach_rows(self.lists['agr-bw-116.txt'])
        middle = breach_rows(self.lists['agr-bw-106.txt'])
        last = breach_rows(self.lists['agr-bw-107.txt'])
        self.assertEqual(desired(middle['0x1', 64][1]), (3, 2))
        for n in (117, 118):
            self.assertEqual(early['0x1d', n][1], M.ARMED if n == 117 else M.UNARMED)
            self.assertEqual(last['0x1d', n][1], M.UNARMED)
        self.assertEqual(middle['0x1d', 117][1], M.ARMED)
        self.assertEqual(middle['0x1d', 118][1], M.UNARMED)
        self.assertNotIn('/118', M.steps())
        for n, (task, influencer) in M.GARAGE.items():
            actor = bytes.fromhex(last['0x1', n][1])
            self.assertEqual(struct.unpack_from('<IHH', actor), (int(M.BREACH, 16), 3, 20))
            self.assertEqual(struct.unpack_from('<II', actor, 104), (influencer, task))
            self.assertEqual(bytes.fromhex(last['0x3', 20][1])[task], 1)

    def test_the_tripmines_beams_come_on_at_their_trigger_and_stay(self):
        def positions(name):
            rows = breach_rows(self.lists[name])
            return {i: struct.unpack_from('<iif', bytes.fromhex(rows[('0x4', i)][1]), 0x58) for i in range(11, 20)}
        self.assertEqual(set(positions('agr-bw-113.txt').values()), {(0, 0, 0.0)})
        self.assertEqual(set(positions('agr-bw-104.txt').values()), {(1, 0, 1.0)})
        self.assertEqual(positions('agr-bw-119.txt'), positions('agr-bw-104.txt'))

    def test_the_served_lists_are_this_tools(self):
        folder = ROOT / 'ps4/fixtures/56578/mission'
        door = (folder / 'breach-prop3-only.txt').read_text().splitlines(keepends=True)
        for name, text in M.build(M.overlay(BASE, door)):
            self.assertEqual((folder / name).read_text(), text, name)

    def test_the_garage_door_overlay_reaches_every_list(self):
        door = (ROOT / 'ps4/fixtures/56578/mission/breach-prop3-only.txt').read_text().splitlines(keepends=True)
        lists = dict(M.build(M.overlay(BASE, door), gen=2, count=1))
        for text in lists.values():
            self.assertEqual(breach_rows(text)[('0x4', 3)][0].lower(), '0x808007d9')

    def test_an_overlay_with_other_rows_is_refused(self):
        with self.assertRaises(SystemExit):
            M.overlay(BASE, BASE[1:])

    def test_the_steps_wait_on_each_trigger_in_route_order(self):
        hand = ROOT / 'ps4/fixtures/56578/mission/agr-steps-hand-played.txt'
        rows = [line for line in hand.read_text().splitlines() if ' agr-bw-' in line and line.startswith('164 ')]
        self.assertEqual(M.steps().splitlines(), rows)
        lines = M.steps(300).splitlines()
        self.assertEqual(lines[0], '164 +2 0x4786c0e0 agr-bw-armed.txt')
        self.assertEqual(lines[1], '164 ^0xfc0e45a3/0x1d/108|300 0x4786c0e0 agr-bw-108.txt')
        self.assertEqual(len(lines), len(M.WAVES) + 1)

    def test_no_schedule_moves_an_object_to_another_of_its_places(self):
        # +4 of an object row is which of its places it appears at, not a stamp.
        seen = 0
        for path in (ROOT / 'ps4/fixtures/56578').rglob('*.txt'):
            for line in path.read_text(encoding='utf-8', errors='replace').splitlines():
                p = line.split()
                if len(p) >= 7 and p[5].lower() == '0x808007d9':
                    seen += 1
                    self.assertEqual(p[6][8:16], '00000000', f'{path.name}: {p[0]} {p[1]} {p[2]}')
        self.assertGreater(seen, 100)


class HandPlayed(unittest.TestCase):
    """agr-steps-hand-played.txt, the schedule a person plays: what the Ghost says and when the lamps come on (#1520)."""
    FOLDER = ROOT / 'ps4/fixtures/56578/mission'
    LAMPS = ((M.BREACH, '0x4', 0), (M.BREACH, '0x4', 1), (M.BREACH, '0x4', 4))  # o_breach_control, o_breach_doors_lights (the plate before the rifle), o_breach_gating_lights

    def setUp(self):
        lines = [l.split('#')[0].split() for l in (self.FOLDER / 'agr-steps-hand-played.txt').read_text(encoding='utf-8').splitlines()]
        self.steps = [(f[1], self.rows(f[3]), f) for f in lines if f]

    def rows(self, name):
        parts = [l.split('#')[0].split() for l in (self.FOLDER / name).read_text(encoding='utf-8').splitlines()]
        return {(p[0].lower(), p[1].lower(), int(p[2])): p[6] for p in parts if len(p) >= 7}

    def first(self, line):
        """The step that starts a line of the Ghost's."""
        return next(i for i, (_, rows, _) in enumerate(self.steps) if (M.DIALOGUE, '0x5', line) in rows)

    def test_the_ghost_says_what_the_original_did_in_its_order(self):
        order = [3, 4, 9, 10, 14, 15, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32]  # seq_d_o1_10 ... seq_d_o5_30
        steps = [self.first(n) for n in order]
        self.assertEqual(steps, sorted(set(steps)), 'one line a step, in order')
        for n in (23, 24):  # the loot cache and the tripmines: held back by the client until the player is there
            started = self.first(n)
            there = next(i for i, (when, _, _) in enumerate(self.steps) if when.startswith(f'^{M.BREACH}/0x1d/113>96|'))
            self.assertLess(started, there)
            self.assertTrue(all((M.DIALOGUE, '0x5', n) in rows for _, rows, _ in self.steps[started:there + 4]), 'not taken back before')
        self.assertTrue(self.steps[self.first(4)][0].startswith('~'), 'the nudge is for who is still outside')

    def test_the_lamps_come_on_as_the_ghost_ends_and_the_rifle_is_there(self):
        def position(i, row):
            return struct.unpack_from('<iif', bytes.fromhex(self.steps[i][1][row]), 0x58)
        ghost = self.first(15)  # "Another one of these hardened military systems..."
        lamps = next(i for i, (_, _, fields) in enumerate(self.steps) if fields[3] == 'agr-b-lamps.txt')
        self.assertAlmostEqual(sum(float(t[1:]) for t, _, _ in self.steps[ghost+1:lamps+1]), 7.5)
        for row in self.LAMPS:
            self.assertEqual((position(ghost, row), position(lamps, row)), ((0, 0, 0.0), (1, 0, 1.0)))
        for _, rows, _ in self.steps[lamps:]:  # and nothing shuts the way again
            for row in self.LAMPS:
                self.assertIn(row not in rows or struct.unpack_from('<iif', bytes.fromhex(rows[row]), 0x58), (True, (1, 0, 1.0)))
        self.assertTrue(self.steps[ghost][0].startswith('^0x992bb471/0x1d/34|') and self.steps[ghost + 1][0].startswith('+'))
        self.assertFalse(any(word.startswith('incident=1851:') for _, _, words in self.steps for word in words))
        weapon = ('0x992bb471', '0x4', 6)
        pickup = next(i for i, (t, _, _) in enumerate(self.steps) if t == '^0x992bb471/0x1d/35|hold')
        self.assertEqual(bytes.fromhex(self.steps[pickup - 1][1][weapon])[8], 1)
        for _, image, _ in self.steps[pickup:]:
            if weapon in image:
                self.assertEqual(bytes.fromhex(image[weapon])[:9], struct.pack('<IIB', 2, 0, 0))
        table = (ROOT / 'ps4/fixtures/56578/mission/world-loot.tsv').read_text()
        self.assertFalse(any(l.startswith('164 ') for l in table.splitlines()))

    def test_no_door_stands_in_the_way_out_of_the_breach(self):
        """o_breach_doors_exit exists once its row has a body, and then it is shut: no list opens it, so none may make it."""
        for when, rows, _ in self.steps:
            self.assertNotIn((M.BREACH, '0x4', 2), rows, when)


if __name__ == '__main__':
    unittest.main()
