# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
"""Offline checks for the companion. No client, network or local character required."""
import importlib.util
import json
import tempfile
from pathlib import Path
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('server_fill', ROOT / 'lab/crucible-bots/bodylab/server_fill.py')
fill = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(fill)


class Assignment(unittest.TestCase):
    def setUp(self):
        self.data = json.loads((ROOT / 'ps4/fixtures/56578/activities/crucible.json').read_text(encoding='utf8'))
        self.modes = self.data['modes']

    def test_every_playlist_and_migration(self):
        for playlist in self.data['playlists']:
            mode = next(m for m in self.modes if m['id'] == playlist['mode'])
            n = mode['max_players'] - 1
            row = dict(mode=mode['id'], count=n, leader=True, round_id=1)
            self.assertEqual(fill.assignment({'pvp_fill': row}, self.modes), (1, mode, n, ()))
            row['leader'] = False
            self.assertEqual(fill.assignment({'pvp_fill': row}, self.modes), (1, mode, 0, ()))

    def test_a_match_the_server_leaves_partly_empty(self):
        mode = next(m for m in self.modes if m['id'] == 'control')
        row = dict(mode='control', count=5, leader=True, round_id=1, sides=[1, 0, 1, 0, 1])
        self.assertEqual(fill.assignment({'pvp_fill': row}, self.modes), (1, mode, 5, (1, 0, 1, 0, 1)))

    def test_watcher_starts_once_then_yields_to_new_leader(self):
        mode = next(m for m in self.modes if m['id'] == 'trials')
        lead, follow = (4, mode, 5, (1, 0, 1, 0, 1)), (4, mode, 0, ())
        app = Mock(CRUCIBLE=ROOT / 'ps4/fixtures/56578/activities/crucible.json',
                   MOD='.', HERE='.', NO_WINDOW={})
        app.newest_watcher.side_effect = [True] * 5 + [False]
        app.client.return_value = ('activity:in_world', 'pvp_factory')
        app.mode_env.return_value = {'CB_MODE': mode['id']}
        app.py.return_value = (0, '')
        with patch.object(fill.time, 'sleep'), patch.object(fill.subprocess, 'Popen') as start, \
                patch.object(fill, 'current', side_effect=[None, lead, lead, lead, follow, None]):
            start.return_value.poll.return_value = None
            with patch.object(fill, 'stop') as stop:
                fill.watch(app)
        start.assert_called_once()
        self.assertEqual(start.call_args.kwargs['env']['CB_SIDES'], '1,0,1,0,1')
        self.assertIn('people', start.call_args.args[0], 'with a person\'s reaction and hand')
        app.ensure_places.assert_called_with('pvp_factory', 'default')
        self.assertEqual([c.args[1] for c in stop.call_args_list].count(start.return_value), 1)
        self.assertEqual([call.args for call in app.py.call_args_list], [
            ('together.py', 'join'), ('together.py', 'join'), ('bodylab.py', '--attach', '--do', 'bots:5'),
            ('together.py', 'release'), ('together.py', 'join')])

    def test_who_joins_or_leaves_changes_one_bot_and_not_all(self):
        mode, other = (next(m for m in self.modes if m['id'] == i) for i in ('control', 'clash'))
        five, four = (6, mode, 5, (1, 0, 1, 0, 1)), (6, mode, 4, (1, 0, 1, 0))
        follow = (6, mode, 0, ())
        orders = lambda rows: self.orders([r for r in rows for _ in (0, 1)])        # (asked twice where bots are placed)
        put = lambda n: ('bodylab.py', f'bots:{n}')
        out = ('together.py', 'release')
        self.assertEqual(orders([five, four, five]), [put(5), put(4), put(5)])
        self.assertEqual(orders([five, (7, mode, 5, ())]), [put(5), out, put(5)], 'another match')
        self.assertEqual(orders([five, (6, other, 5, ())]), [put(5), out, put(5)])
        self.assertEqual(self.orders([five, five, four, follow, follow]), [put(5), out], 'another PC has them now: none stays behind')
        self.assertEqual(self.orders([five, five, None]), [put(5), out], 'over, or the people fill it')

    def orders(self, rows):
        """What the watcher asks for about the bots while the server says these, one after the other."""
        app = Mock(CRUCIBLE=ROOT / 'ps4/fixtures/56578/activities/crucible.json', MOD='.', HERE='.', NO_WINDOW={})
        left = list(rows)
        app.newest_watcher.side_effect = lambda: bool(left)
        app.client.return_value = ('activity:in_world', 'pvp_factory')
        app.mode_env.return_value = {}
        app.py.return_value = (0, '')
        with patch.object(fill.time, 'sleep'), patch.object(fill.subprocess, 'Popen') as start, patch.object(fill, 'stop'), \
                patch.object(fill, 'current', side_effect=lambda *_: left.pop(0) if left else None):
            start.return_value.poll.return_value = None
            fill.watch(app)
        return [(c.args[0], c.args[-1]) for c in app.py.call_args_list if c.args[-1] != 'join']

    def test_a_game_lets_the_bots_in_before_it_joins_their_match(self):
        app = Mock(CRUCIBLE=ROOT / 'ps4/fixtures/56578/activities/crucible.json')
        app.newest_watcher.side_effect = [True] * 4 + [False]
        app.client.side_effect = [('orbit', None)] + [('setup:matchmaking', None)] * 3
        app.py.side_effect = [(1, 'not yet'), (0, '')]
        with patch.object(fill.time, 'sleep'), patch.object(fill, 'current', return_value=None):
            fill.watch(app)
        self.assertEqual([c.args for c in app.py.call_args_list], [('together.py', 'join')] * 2)      # again after a no, and then once

    def test_a_lone_player_gets_past_the_team_pick_once(self):
        app = Mock(CRUCIBLE=ROOT / 'ps4/fixtures/56578/activities/crucible.json')
        app.newest_watcher.side_effect = [True] * 5 + [False]
        app.client.return_value = ('setup:matchmaking', None)
        app.team_pick_refused.side_effect = [False, True]
        app.py.return_value = (0, '')
        app.past_team_pick.side_effect = lambda search, since: search.update(mm_done=True)
        clock = iter([0, 2, 2, 2, 20, 20, 20, 31, 31, 31, 33, 33, 33, 35, 35, 35])
        with patch.object(fill.time, 'sleep'), patch.object(fill.time, 'time', lambda: next(clock)), patch.object(fill, 'current', return_value=None):
            fill.watch(app)
        app.past_team_pick.assert_called_once()
        self.assertEqual(app.team_pick_refused.call_count, 2)     # not asked in the first 30 s, nor once it is done

    def test_a_game_that_refuses_is_said_once_and_what_the_server_said_outlives_a_new_start(self):
        mode = next(m for m in self.modes if m['id'] == 'trials')
        app = Mock(CRUCIBLE=ROOT / 'ps4/fixtures/56578/activities/crucible.json')
        app.newest_watcher.side_effect = [True] * 3 + [False]
        app.client.return_value = ('activity:in_world', 'pvp_factory')
        app.py.return_value = (1, 'bots: not as expected')
        with patch.object(fill.time, 'sleep'), patch.object(fill, 'current', return_value=(4, mode, 5, ())) as current:
            fill.watch(app)
        self.assertEqual([c.args[0] for c in app.say.call_args_list if 'not as expected' in c.args[0]],
                         ['The game cannot take the bots of match 4 yet: bots: not as expected'])
        self.assertEqual({c.args[1] for c in current.call_args_list}, {fill.BEGAN})

    def test_the_brains_end_themselves_and_only_a_deaf_one_is_ended(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(fill.time, 'sleep'):
            app, child, asked = Mock(HERE=folder), Mock(), Path(folder) / 'brain-control.txt'
            child.poll.side_effect = lambda: 0 if asked.exists() else None
            fill.stop(app, child)
            self.assertEqual(asked.read_text(), 'stop')
            child.terminate.assert_not_called()
            child.poll.side_effect = lambda: None
            fill.stop(app, child, wait=-1)
            child.terminate.assert_called_once()
            fill.stop(app, None)

    def test_it_ends_with_the_game(self):
        app = Mock(CRUCIBLE=ROOT / 'ps4/fixtures/56578/activities/crucible.json')
        app.running.return_value = False
        with patch.object(fill.time, 'sleep'), patch.object(fill.time, 'time', side_effect=[0, 30, 61]):
            fill.watch(app)
        self.assertEqual(app.running.call_count, 2)

    def test_invalid_and_legacy_status_never_start_bots(self):
        row = dict(mode='trials', count=5, leader=True, round_id=4)
        for status in (None, {}, [], {'pvp_fill': 1}):
            self.assertIsNone(fill.assignment(status, self.modes))
        for bad in (dict(mode='unknown'), dict(leader=1), dict(count=True), dict(count=6),
                    dict(count=-1), dict(count='2'), dict(round_id=None), dict(sides=[2]), dict(sides='1')):
            self.assertIsNone(fill.assignment({'pvp_fill': row | bad}, self.modes))


if __name__ == '__main__':
    unittest.main()
