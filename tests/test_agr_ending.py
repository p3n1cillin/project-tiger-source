# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
"""The end of A Guardian Rises in the schedule a person plays (agr-steps-hand-played.txt)."""
from pathlib import Path
import runpy
import struct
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
    def test_schedule_and_generated_lists_agree(self):
        tool = MISSION.parents[3] / 'tools/ps4_setup/d1-agr-encounters.py'
        generated = dict(runpy.run_path(str(tool))['build']())
        scheduled = [n for _, n, _ in steps() if n.startswith(('agr-flight-', 'agr-hangar-'))]
        self.assertEqual(list(dict.fromkeys(n for _, n, _ in steps() if n in generated)), list(generated))
        self.assertTrue(set(scheduled) <= generated.keys())
        for name, text in generated.items():
            self.assertEqual((MISSION / name).read_text(encoding='utf8'), text, name)

    def test_each_breach_dialogue_start_is_sent_once(self):
        starts = {n: [] for n in (9, 10, 14, 15, 17, 18)}
        for _, name, _ in steps():
            image = rows(name)
            for n in starts:
                cue = image.get(('0x3c2f5ed5', '0x5', n))
                if cue and cue[4] != 255:
                    starts[n].append(name)
        self.assertEqual(list(starts.values()), [[f'agr-{s}.txt'] for s in
                         ('wall-done', 'b-light-armed', 'b-light-up', 'b-system', 'b-coming', 'b-get-weapon2-c')])

    def test_ghost_is_one_named_actor_until_the_rifle(self):
        bundle = '0xfc0e45a3'
        for phase in ('light-up', 'ghost-flight', 'system', 'lamps', 'coming', 'get-weapon2-c', 'got-weapon-c'):
            image = rows('agr-b-' + phase + '.txt')
            active = phase != 'got-weapon-c'
            self.assertEqual(image[bundle, '0x1', 94][48:50], bytes(2))
            actor = image[bundle, '0x2', 95]
            self.assertEqual((actor[0], actor[4], actor[6]), (1, 255, 1) if active else (2, 0, 0))
            cue = image[bundle, '0x28', 125]
            self.assertEqual(len(cue), 48)
            self.assertEqual(struct.unpack_from('<III', cue),
                             (0x9b1d6a71 if active and phase != 'light-up' else 0x811c9dc5,
                              0x811c9dc5, int(active and phase != 'light-up')))

    def test_scatter_and_chase_continue_existing_performances(self):
        group = '0xfc0e45a3'
        sequence = [(t, n, rows(n)) for t, n, _ in steps() if n.startswith('agr-b-')]
        cast = [line.split() for line in (MISSION / 'agr-nests.tsv').read_text().splitlines()
                if line and not line.startswith('#')]
        self.assertEqual(len(cast), 14)
        self.assertEqual({int(r[1]) for r in cast}, set(range(126, 141)) - {138})
        elapsed = -1
        for t, phase, image in sequence:
            if phase == 'agr-b-graveyard.txt':
                break
            if phase == 'agr-b-light-up.txt':
                elapsed = 0
            elif t.startswith('+'):
                elapsed = round(elapsed + float(t[1:]), 2)
            removed = phase == 'agr-b-got-weapon-c.txt'
            for actor, machine, _, _, delay in cast:
                member = image[group, '0x2', int(actor)]
                self.assertEqual((member[0], member[6]), (2, 0) if removed else (1, 1))
                state = image[group, '0x28', int(machine)]
                key, _, generation, count, target, cue = struct.unpack_from('<6I', state)
                self.assertEqual(generation, int(not removed))
                self.assertEqual(count, int(not removed and elapsed >= int(delay)))
                if count:
                    self.assertEqual((target, cue), (key, 0xc9b0910d))
            if elapsed >= 0 and not removed:
                ghost = image[group, '0x28', 125]
                self.assertEqual(struct.unpack_from('<I', ghost, 8)[0], int(elapsed > 0))
                if phase == 'agr-b-ghost-flight.txt':
                    self.assertEqual(elapsed, 1)
                if phase == 'agr-b-system.txt':
                    self.assertEqual(elapsed, 7.8)
                self.assertEqual(struct.unpack_from('<III', ghost, 12),
                                 (1, 0x9b1d6a71, 0x7a3e66d9) if elapsed >= 21 else (0, 0, 0))

    def test_highway_objects_are_created_once(self):
        for name in ('agr-step3t.txt', 'agr-highway-line.txt', 'agr-highway-nag.txt', 'agr-wall-done.txt'):
            image = rows(name)
            for n in range(6, 28):
                self.assertEqual(image['0xecf574b5', '0x4', n][:9], struct.pack('<IIB', 1, 0, 1))

    def test_four_flights_with_independent_orders_and_two_drops(self):
        group = '0x9243dffb'
        waves = [rows(n) for _, n, _ in steps() if n.startswith('agr-flight-')]
        # Pilot 5 can disappear on departure before reporting the final command.
        gate = next(t for t, n, _ in steps() if n == 'agr-flight-second-drop.txt')
        self.assertEqual(gate, '&0x9243dffb:11/1/4/0|0')
        for pilot, incoming, drop, leaving, passengers in [
            (5, 1, 2, 3, [14]), (7, 3, 5, 6, []), (9, 3, 5, 6, []), (11, 3, 5, 6, [15, 16])
        ]:
            key = (group, '0x2', pilot)
            path = 76 + pilot - 5
            self.assertIsNone(waves[incoming - 1][key])
            for wave in waves:
                self.assertEqual(wave[group, '0x1', pilot - 1][44:50], struct.pack('<IH', 1, 0))
            for at, cookie, atoms in [(incoming, 1, [0, 9, 3, 7]), (leaving, 2, [7, 3, 9])]:
                a = waves[at][key]
                self.assertEqual(len(a), 2312)
                self.assertEqual(struct.unpack_from('<IHHI', a, 80), (int(group, 0), 56, path, 0))
                self.assertEqual(struct.unpack_from('<III', a, 176), (cookie, 0, len(atoms)))
                for i, kind in enumerate(atoms):
                    pos = 192 + 64 * i
                    self.assertEqual(a[pos], kind)
                    if kind in (0, 3):
                        self.assertEqual(struct.unpack_from('<IHH', a, pos + 16),
                                         (int(group, 0), 56, path + cookie - 1))
            a = waves[drop][key]
            self.assertEqual(a[0x8c0], len(passengers))
            for i, n in enumerate(passengers):
                self.assertEqual(struct.unpack_from('<IHH', a, 0x8c4 + i * 8), (int(group, 0), 1, n))
                self.assertEqual(waves[drop - 1][group, '0x1', n][48], 0)
                self.assertEqual(waves[drop][group, '0x1', n][117], 3)
            self.assertEqual(waves[-1][key][:7], bytes([2, 0, 0, 0, 0, 0, 0]))
            self.assertFalse(any(waves[-1][key][176:]))

    def test_hangar_reinforcements_and_trigger_recovery(self):
        waves = [(t, rows(n)) for t, n, _ in steps() if n.startswith('agr-hangar-')]
        self.assertIn('0x062dd95d/0x1d/16', waves[1][0])
        self.assertIn('0x062dd95d/0x1d/17', waves[1][0])
        self.assertEqual(waves[3][0], '+13.1')
        self.assertEqual(waves[2][1][HANGAR, '0x3', 4][0], 1)
        for index in (11, 12):
            self.assertEqual(waves[2][1][HANGAR, '0x1', index][:8], struct.pack('<IHH', int(HANGAR, 0), 3, 4))
            self.assertNotEqual(waves[1][1][HANGAR, '0x1', index][:8], waves[2][1][HANGAR, '0x1', index][:8])
        for n, phase, counts in [(5, 0, (1, 1)), (8, 1, (1,)), (9, 1, (1,)), (10, 1, (1,)),
                                 (11, 2, (3,)), (12, 2, (1, 2))]:
            for i, (_, wave) in enumerate(waves):
                data = wave[HANGAR, '0x1', n]
                self.assertEqual(struct.unpack_from('<' + 'H' * data[44], data, 48),
                                 counts if i == phase or (n >= 11 and i < phase) else (0,) * len(counts))

    def test_divide_flare_and_gantry_precede_the_ketch(self):
        waves = [rows(name) for _, name, _ in steps() if name.startswith('agr-flight-')]
        for index in (0, 2):
            states = [wave[('0x9243dffb', '0x4', index)] for wave in waves]
            self.assertEqual([v[8] for v in states], [1] + [0] * 9)
            self.assertGreater(states[1][0], states[0][0])
        film = [wave[('0x9243dffb', '0x6', 22)] for wave in waves]
        self.assertEqual([v and v[8] for v in film], [None, 1, 1] + [0] * 7)

    def test_entrance_squads_do_not_gate_the_ship(self):
        cleared = next(when for when, name, _ in steps() if name == 'agr-hangar-cleared.txt')
        self.assertEqual(cleared.split('|')[0], '!0x062dd95d:8,9,10+11,12')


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
