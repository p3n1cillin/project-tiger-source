# SPDX-License-Identifier: GPL-2.0-or-later
"""The bots in a mode of rounds (lab/crucible-bots/bodylab: rounds.py, and run_team in brain.py): everybody stands when a round begins, and who falls lies there.
Without a game."""
import copy
import json
import os
import sys
import tempfile
import types
import unittest
import warnings
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
BODYLAB = ROOT / 'lab' / 'crucible-bots' / 'bodylab'
with mock.patch.object(sys, 'path', [str(BODYLAB), *sys.path]):
    import actions
    import brain
    import firetest
    import hostlog
    import phantom
    import rounds

HOST = '2026-12-30T19:18:40.468385Z  INFO conn{s=0 p=?}: d1_activity_host::pvp_driver: \u2b50 crucible: host 0xd1a0000000000001 '


def body(i):
    return (40.0 * i, 0.0, 0.0)


class Folder(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        self.log = self.folder / 'activity-host.log'
        self.log.write_bytes(b'')

    def host(self, text, end='\n'):
        with open(self.log, 'ab') as f:
            f.write((HOST + text + end).encode())


class WhatTheHostSays(Folder):
    def test_a_round_begins_and_is_over(self):
        r = rounds.Rounds('elimination', self.log)
        self.assertFalse(r.look(0.0))
        self.assertIsNone(r.on)
        self.host('round 1 begins')
        self.assertTrue(r.look(1.0))
        self.assertEqual((r.on, r.since), (True, 1.0))
        self.assertFalse(r.look(2.0))
        for winner in ('Some(0)', 'None'):
            self.host(f'round 1 to {winner}')
            self.assertFalse(r.look(r.since + 3.0))
            self.assertIs(r.on, False)

    def test_one_that_began_before_the_bots_program(self):
        self.host('round 3 to Some(1)')
        self.host('round 4 begins')
        self.host('lifetime 2 -> 3')
        self.assertTrue(rounds.Rounds('trials', self.log).look(5.0))

    def test_half_a_line_and_a_new_log(self):
        r = rounds.Rounds('elimination', self.log)
        r.look(0.0)
        self.host('round 1 be', end='')
        self.assertFalse(r.look(1.0))
        with open(self.log, 'ab') as f:
            f.write(b'gins\n')
        self.assertTrue(r.look(2.0))
        self.log.write_bytes(b'')
        self.assertFalse(r.look(3.0))
        self.host('round 1 to None')
        r.look(4.0)
        self.assertIs(r.on, False)

    def test_a_hosted_match_tells_it_in_the_status_file(self):
        status = self.folder / 'discord-status.json'
        def says(**row):
            status.write_text(json.dumps({'details': 'x', 'pvp_fill': {'round_id': 7, **row}}), encoding='utf-8')
        with mock.patch.dict(os.environ, CB_SERVER_FILL='1', D1_DISCORD_STATUS_FILE=str(status)):
            r = rounds.Rounds('trials')
            self.assertFalse(r.look(0.0))
            self.assertIsNone(r.on)
            says()
            self.assertFalse(r.look(1.0))
            says(round=1, playing=True)
            self.assertTrue(r.look(2.0))
            self.assertFalse(r.look(3.0), 'said once')
            says(round=1)
            self.assertFalse(r.look(4.0))
            self.assertIs(r.on, False)
            says(round=2, playing=True)
            self.assertTrue(r.look(5.0))
            log = hostlog.HostLog()
            says(goals=[-1, 1, 0])
            self.assertEqual([m['goals'] for m in brain.ZONES_SAID.finditer(log.new()) if m['goals']], [b'-1, 1, 0'])
            self.assertEqual(log.new(), b'')

    def test_who_is_on_which_side_in_a_shared_match(self):
        with mock.patch.dict(os.environ, CB_SIDES='1,0,1'), mock.patch.dict(brain.SIDES, clear=True), mock.patch.object(brain, 'FOLLOW', False):
            self.addCleanup(brain.OTHERS.clear)
            brain.seat_sides([2, 3, 4], [0, 1])
            self.assertEqual([brain.team_of(i) for i in range(5)], [0, 0, 1, 0, 1])
            self.assertEqual(brain.OTHERS, [1])

    def test_other_modes_and_no_log(self):
        self.host('round 1 begins')
        self.assertFalse(rounds.Rounds('clash', self.log).look(1.0))
        self.assertIsNone(rounds.Rounds('clash', self.log).fate(1.0, 0.5))
        r = rounds.Rounds('elimination', self.folder / 'none.log')
        self.assertFalse(r.look(1.0))
        self.assertIsNone(r.fate(1.0, 0.5))

    def test_a_log_that_has_gone_quiet_is_not_believed(self):
        """Else nobody would ever get a body again."""
        r = rounds.Rounds('elimination', self.log)
        self.host('round 5 to Some(0)')
        r.look(0.0)
        self.assertEqual(r.fate(100.0, 1.0), rounds.WAITS)
        r.look(rounds.BREAK_S + 1.0)
        self.assertIsNone(r.fate(rounds.BREAK_S + 1.0, 1.0))

    def test_the_modes_are_those_nobody_comes_back_in(self):
        modes = json.loads((ROOT / 'ps4/fixtures/56578/activities/crucible.json').read_text(encoding='utf-8'))['modes']
        self.assertEqual(sorted(rounds.MODES), sorted(m['id'] for m in modes if m.get('rounds') and not m['rounds'].get('respawn')))


class WhatIsDue(Folder):
    def test_who_stands_who_lies_who_waits(self):
        r = rounds.Rounds('elimination', self.log)
        self.host('round 2 begins')
        r.look(100.0)
        self.assertEqual(r.fate(101.0, 90.0), rounds.STANDS)
        self.assertEqual(r.fate(100.0, 100.0), rounds.STANDS)                       # nobody had built it a body yet
        self.assertEqual(r.fate(130.0, 120.0), rounds.LIES)
        self.assertEqual(r.fate(109.0, 103.0, placed=102.0), rounds.STANDS)         # dropped to begin somewhere else
        self.assertIsNone(r.fate(100.0 + rounds.START_S, 90.0))                     # (the others' turn, as everywhere)
        self.host('round 2 to Some(1)')
        r.look(150.0)
        self.assertEqual(r.fate(151.0, 120.0), rounds.WAITS)


class LiesThere(unittest.TestCase):
    def setUp(self):
        for name, value in (('BOT_DOWN', {}), ('YOU_DOWN', {}), ('BOT_REVIVES', dict(brain.BOT_REVIVES)), ('team_of', lambda i: i % 2)):
            p = mock.patch.object(brain, name, value)
            p.start()
            self.addCleanup(p.stop)

    def lies(self, i, poses, now=50.0):
        return brain.lies_there(i, now, {1: body(1), 3: body(3), 5: body(5)}, poses, [1, 2, 3, 4, 5], lambda m: None)

    def test_the_nearest_of_its_side_comes_from_however_far(self):
        self.assertTrue(self.lies(1, {0: body(0), 1: None, 2: body(1), 3: body(3), 4: body(4), 5: body(5)}))
        self.assertEqual(brain.BOT_DOWN[1]['reviver'], 3)

    def test_another_one_when_that_one_falls(self):
        self.lies(1, {1: None, 3: body(3), 5: body(5)})
        self.assertTrue(self.lies(1, {1: None, 3: None, 5: body(5)}))
        self.assertEqual(brain.BOT_DOWN[1]['reviver'], 5)
        self.assertTrue(self.lies(1, {1: None, 3: None, 5: None}))
        self.assertIsNone(brain.BOT_DOWN[1]['reviver'])

    def test_who_goes_to_you_or_to_another_goes_on(self):
        brain.YOU_DOWN['reviver'] = 3
        self.lies(1, {1: None, 3: body(3), 5: body(5)})
        self.assertEqual(brain.BOT_DOWN[1]['reviver'], 5)
        self.lies(3, {1: None, 3: None, 5: body(5)})
        self.assertIsNone(brain.BOT_DOWN[3]['reviver'])

    def test_until_it_is_got_up(self):
        self.lies(1, {1: None, 3: body(3)})
        brain.BOT_DOWN[1]['done'] = 60.0
        self.assertFalse(self.lies(1, {1: None, 3: body(3)}))

    def test_nobody_knows_where_it_fell(self):
        self.assertTrue(brain.lies_there(1, 50.0, {}, {3: body(3)}, [1, 3], lambda m: None))
        self.assertEqual(brain.BOT_DOWN, {})


class Gone:
    """A game whose memory cannot be read: every guard, hook and reader of the bots' program says so and is left out."""
    base = 0

    def __getattr__(self, name):
        raise OSError(name)


class Acts:
    data, p, ticks = 0, mock.Mock(), staticmethod(lambda: 0)

    def __init__(self, game, bots):
        pass

    def los_results(self, n):
        raise OSError('nothing answers')

    call = lambda self, *a, **k: 0
    set = install = uninstall = on = off = los_request = lambda self, *a, **k: None


class Match(Folder):
    """The bots' whole program (run_team) through a match. The times are those of a match on The Anomaly, 30 December 2026: a round is over, 2 s later the world is
    built again, 17 s after that the next begins."""

    def play(self, mode, events, secs, bots=(1, 2, 3, 4, 5)):
        """events: [(second, what, who)]. Leaves (second, player, up or down) in self.seen, and (second, who, what) of what the host was told in self.reports."""
        self.now, self.bodies = 0.0, {i: body(i) for i in (0, *bots)}
        self.seen, self.said, self.falls = [], [], {}
        events, control = sorted(events), self.folder / 'control.txt'
        self.reports = []

        def sleep(s):
            self.now += max(s, 0.01)
            while events and events[0][0] <= self.now:
                _, what, who = events.pop(0)
                if what == 'host':
                    self.host(who)
                elif what == 'world gone':
                    for i in [i for i, b in self.bodies.items() if b]:
                        self.change(i, None)
                elif what == 'falls' and self.bodies.get(who):
                    self.change(who, None)
                elif what == 'you stand':
                    self.change(0, body(0))
                elif what == 'got up' and who in brain.BOT_DOWN:
                    brain.BOT_DOWN[who]['done'] = self.now
            for i in [i for i, t in self.falls.items() if t <= self.now]:
                del self.falls[i]
                self.change(i, None)
            if control.exists():
                self.reports += [(round(self.now, 1), *line.split()[1:]) for line in control.read_text().splitlines() if line.startswith('crucible-bot-report')]
                control.unlink()

        clock = types.SimpleNamespace(time=lambda: 1000.0 + self.now, sleep=sleep, strftime=lambda *a: '', monotonic=lambda: self.now, localtime=lambda *a: None)
        # (all that the program writes goes to this test's own folder)
        self.enterContext(mock.patch.dict(os.environ, CB_MODE=mode, CB_CONTROL='', LOCALAPPDATA=str(self.folder), XDG_DATA_HOME=str(self.folder)))
        self.enterContext(mock.patch.object(sys, 'path', [str(BODYLAB), *sys.path]))
        self.enterContext(warnings.catch_warnings(action='ignore', category=ResourceWarning))
        import spawnmap
        patches = [(spawnmap, 'FILE', str(self.folder / 'spawnmap.json')), (brain, '_gen_path', lambda name: str(self.folder / name)),
(brain, 'time', clock), (brain, 'HERE', str(self.folder)), (brain, 'MEM', str(self.folder / 'memory.json')), (brain, 'MAP_KEY', 'nowhere'),
                   (brain, 'team_of', lambda i: i % 2), (brain, '_game_log', lambda: ('activity:in_world', 'nowhere', 1)), (brain, 'game_closed', lambda g: False),
                   (brain, '_control_file', lambda: str(control)), (brain, 'GOD_ON', False), (brain, 'EYE_TICK', False), (brain, 'BOT_DOWN', {}), (brain, 'YOU_DOWN', {}),
                   (brain, 'match_join', lambda *a, **k: None), (brain, 'PVE_ONLY', False), (brain, 'PVE', False), (brain, 'FOLLOW', False),
                   (brain.Brain, 'step', lambda b, now: None), (brain, 'SC', copy.deepcopy(brain.SC)), (brain, 'WHO', {}), (actions, 'Actions', Acts), (actions, 'pose', lambda g, i: self.bodies.get(i) and (self.bodies[i], 0.0)),
                   (firetest, 'drop', lambda g, i: self.falls.setdefault(i, self.now + 1.0)), (firetest, 'unlocalize', lambda g, i: False),
                   (phantom, 'undressed', lambda g, i: i in self.bare), (phantom, 'dress', lambda g, i, say: self.bare.discard(i)),
                   (phantom, 'spawn_body', lambda g, i, say, offset=None, at=None, call=None: self.change(i, body(i))), (hostlog, 'path', lambda: str(self.log))]
        for where, name, value in patches:
            self.enterContext(mock.patch.object(where, name, value))
        brain.run_team(Gone(), list(bots), self.said.append, secs=secs, hz=10)
        return self.seen

    def change(self, i, place):
        self.bodies[i] = place
        self.seen.append((round(self.now, 1), i, place is not None))

    def stood(self, since, till):
        """{bot: the seconds after `since` at which it got a body, before `till`}"""
        out = {}
        for t, i, up in self.seen:
            if up and i and since <= t < till:
                out.setdefault(i, []).append(round(t - since, 1))
        return out


ROUNDS = [(30.0, 'falls', 3), (45.0, 'falls', 1), (60.0, 'falls', 5), (60.5, 'host', 'round 1 to Some(0)'), (62.5, 'world gone', None), (79.5, 'you stand', None),
          (79.5, 'host', 'round 2 begins'), (95.0, 'falls', 2), (110.0, 'falls', 4)]


class InAMatch(Match):
    bare = frozenset()          # (who has lost what a body is made from)

    def test_who_falls_lies_there_and_all_stand_when_the_next_round_begins(self):
        self.host('round 1 begins')
        self.play('elimination', ROUNDS, 140.0)
        self.assertEqual(self.stood(20.0, 79.5), {}, 'nobody comes back in a round, nor before the next')
        self.assertEqual(sorted(self.stood(79.5, 140.0)), [1, 2, 3, 4, 5])
        self.assertTrue(all(len(t) == 1 and t[0] < 8.0 for t in self.stood(79.5, 140.0).values()), self.stood(79.5, 140.0))
        died = [(t, int(who, 16) & 0xFF) for t, who, what in self.reports if what == str(brain.INC_PLAYER_DIED)]
        self.assertEqual([i for _, i in died], [3, 1, 5, 2, 4], 'each fall once, and not the world that is built again')

    def test_in_other_modes_they_come_back_as_before(self):
        self.play('skirmish', [(30.0, 'falls', 3), (45.0, 'falls', 1)], 80.0)
        self.assertEqual(sorted(self.stood(20.0, 80.0)), [1, 3])

    def test_a_bot_the_game_has_undressed_is_dressed_before_it_comes_back(self):
        self.bare = {3}
        self.play('skirmish', [(30.0, 'falls', 3), (45.0, 'falls', 1)], 80.0)
        self.assertEqual(self.bare, set())
        self.assertEqual(sorted(self.stood(20.0, 80.0)), [1, 3])

    def test_a_bot_that_is_got_up_is_told_to_the_host(self):
        self.host('round 1 begins')
        self.play('elimination', [(30.0, 'falls', 3), (40.0, 'got up', 3)], 60.0)
        self.assertEqual(sorted(self.stood(40.0, 60.0)), [3])
        self.assertEqual([what for _, who, what in self.reports if who == f'{brain.BOT_ID | 3:#x}'], [str(brain.INC_PLAYER_DIED), str(brain.INC_PLAYER_RESURRECTED)])

    def test_nothing_is_known_of_the_rounds(self):
        """The match's host is another machine: as it was."""
        self.play('elimination', [(30.0, 'falls', 3)], 80.0)
        self.assertEqual(sorted(self.stood(30.0, 80.0)), [3])


if __name__ == '__main__':
    unittest.main()
