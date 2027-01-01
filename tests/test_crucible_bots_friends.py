# SPDX-License-Identifier: GPL-2.0-or-later
"""Friends nobody plays (lab/crucible-bots/bodylab/friends.py): who is on and what they do, whether they come, and what passes between the tool and the local
server. Offline: no game, no server, no private input. The server's side is tested in d1-responder's bot_friends.rs."""
import collections
import contextlib
import io
import json
import math
import os
import random
import re
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
BODYLAB = ROOT / 'lab' / 'crucible-bots' / 'bodylab'
sys.path.insert(0, str(BODYLAB))
import friends  # noqa: E402
import people  # noqa: E402
import session  # noqa: E402

NOON = time.mktime((2026, 12, 23, 12, 0, 0, 0, 0, -1))      # a Wednesday
WHAT = friends.activities()


def person(name='Ann', kind='grinder', hours=(0, 24), **memory):
    p = people.Person(name, kind, memory)
    p.hours = hours
    return p


def some(*persons, seed=1):
    return friends.Friends(persons, random.Random(seed), WHAT, [1512])


class TheList(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.home = os.path.join(folder.name, 'people.json')

    def met(self, times):
        people._write(self.home, {'version': 1, 'people': {n: {'matches': t, 'with_you': t, 'last': 1} for n, t in times.items()}})

    def test_who_you_have_played_with_then_new_ones(self):
        r = people.Roster(self.home)
        first = [p.name for p in r.friends(random.Random(1))]
        self.assertEqual((len(first), len(set(first))), (people.FRIENDS, people.FRIENDS))
        self.assertEqual({p.kind for p in r.friends()}, set(people.KINDS))
        self.assertEqual([p.name for p in people.Roster(self.home).friends(random.Random(2))], first, 'the same people the next day')
        strangers = [n for n in people.NAMES['casual'] if n not in first][:3]
        self.met(dict(zip(strangers, (9, 7, 5))))
        now = [p.name for p in people.Roster(self.home).friends(random.Random(3))]
        self.assertEqual(now, strangers + first[:people.FRIENDS - 3], 'whom you play with most comes before whom you never met')
        self.met(dict.fromkeys(people.NAMES['sweat'][:20], 3))
        met = [n for n in (p.name for p in people.Roster(self.home).friends(random.Random(4))) if n in people.NAMES['sweat'][:20]]
        self.assertGreaterEqual(len(met), people.FRIENDS_MET)
        self.assertLess(len(met), people.FRIENDS, 'there is always room for new ones')

    def test_whoever_you_invited_sits_beside_you_first(self):
        r = people.Roster(self.home)
        a, b, c = [p.name for p in r.people][:3]
        who = r.cast(range(1, 3), lambda i: 0, 'pve', invited=[a])
        self.assertEqual((who[1].p.name, len({w.p.name for w in who.values()})), (a, 2))
        who = r.cast(range(1, 12), lambda i: i % 2, 'pvp', invited=[a, b, c, 'Nobody'])
        self.assertEqual([who[i].p.name for i in (2, 4, 6)], [a, b, c], 'all of them on your side')
        self.assertEqual((sorted(who), len({w.p.name for w in who.values()})), (list(range(1, 12)), 11))
        who = r.cast(range(1, 3), lambda i: i % 2, 'pvp', invited=[a, b, c])
        self.assertEqual(who[2].p.name, a, 'no more than there is room for')
        self.assertNotEqual(who[1].p.name, a)


class TheirDay(unittest.TestCase):
    def test_their_hours_decide_who_is_on(self):
        f = some(person('Ann', hours=(9, 6)), person('Bo', hours=(20, 6)))
        f.step(NOON)
        self.assertEqual({n: x.online for n, x in f.all.items()}, {'Ann': True, 'Bo': False})
        on = [f.all['Bo'].on_at(NOON + 60 * m) for m in range(24 * 60)]
        self.assertEqual(sum(on), 6 * 60)
        start = next(m for m in range(24 * 60) if on[m] and not on[m - 1])
        self.assertEqual(start, math.ceil((8 * 3600 + f.all['Bo'].late_s) / 60), 'and late by their own minutes')
        self.assertAlmostEqual(f.all['Ann'].left_s(NOON), 3 * 3600 + f.all['Ann'].late_s, delta=1)

    def test_everybody_does_what_they_like_and_not_for_ever(self):
        for kind in people.KINDS:
            f = some(person('Ann', kind))
            did, changes, now = collections.Counter(), 0, NOON
            for _ in range(24 * 60 * 4):
                was = f.all['Ann'].index, f.all['Ann'].till
                f.step(now)
                a = f.all['Ann']
                did[a.kind] += 1
                changes += (a.index, a.till) != was
                if a.kind is None:
                    self.assertIsNone(a.index)
                else:
                    self.assertIn((a.index, a.name), WHAT[a.kind])
                    if a.kind == 'crucible':
                        self.assertIn(a.name, friends.MODES.get(kind, friends.MODES[None]))
                now += 60
            self.assertTrue(set(did) <= {None, *friends.LIKES[kind]}, kind)
            self.assertGreater(changes, 100, kind)
            self.assertGreater(did[None], 24 * 60 * 4 * 0.03, 'in orbit between two things')
        f = some(person('Ann', 'sweat'))
        did = collections.Counter()
        for m in range(24 * 60 * 4):
            f.step(NOON + 60 * m)
            did[f.all['Ann'].kind] += 1
        self.assertEqual(did.most_common(1)[0][0], 'crucible', 'over four days a sweat is there more than anywhere else')

    def test_trials_are_for_the_weekend(self):
        days = set()
        f = some(person('Ann', 'sweat'))
        for m in range(0, 24 * 60 * 14, 5):
            f.step(NOON + 60 * m)
            a = f.all['Ann']
            if a.name == 'Trials of Osiris' and a.till - (NOON + 60 * m) > 8 * 60:      # (just begun)
                days.add(time.localtime(NOON + 60 * m).tm_wday)
        self.assertTrue(days and days <= set(friends.TRIALS_DAYS), days)

    def test_what_they_do_is_in_the_games_table_by_that_name(self):
        rows = {r[0]: r[2] for r in session.world_table()}
        self.assertTrue(all(WHAT[k] for k in friends.DOING))
        for kind, all_ in WHAT.items():
            for index, name in all_:
                self.assertEqual(rows[index], name)
        self.assertIn('Patrol the Cosmodrome', [n for _, n in WHAT['patrol']])
        self.assertIn('Control', [n for _, n in WHAT['crucible']])
        self.assertNotIn('Rusted Lands', [n for _, n in WHAT['crucible']], 'a map is nothing one does')


class Invitations(unittest.TestCase):
    def share(self, make, name='Ann', n=400, now=NOON):
        """How often they come, and the waits."""
        yes, waits = 0, []
        for seed in range(n):
            f = make(seed)
            f.step(now)
            at, comes, why = f.invited(name, now)
            yes += comes
            waits.append(at - now)
            self.assertEqual(bool(why), not comes)
        return yes / n, waits

    def test_who_knows_you_comes_more_gladly(self):
        shares = {kind: [self.share(lambda s: some(person('Ann', kind, with_you=w), seed=s))[0] for w in (0, 20)] for kind in ('sweat', 'casual')}
        for kind, (stranger, friend) in shares.items():
            self.assertGreater(friend, stranger + 0.1, kind)
            self.assertTrue(0.1 < stranger < 0.9, (kind, stranger))

    def test_an_answer_takes_as_long_as_a_person_does(self):
        _, waits = self.share(lambda s: some(person('Ann'), seed=s))
        self.assertGreaterEqual(min(waits), 3.0)
        self.assertLessEqual(max(waits), 45.0 + 120.0)
        self.assertGreater(len({round(w) for w in waits}), 20)

    def test_whoever_is_about_to_go_seldom_comes(self):
        late = NOON + friends.Friend(person('Ann'), []).late_s
        go = lambda s: some(person('Ann', hours=(6, 7)), seed=s)              # until one o'clock and their minutes
        self.assertLess(self.share(go, now=late + 3500)[0] + 0.2, self.share(go, now=late - 7200)[0])

    def test_after_a_no_another_one_is_likely(self):
        f = some(person('Ann', 'sweat'))
        f.step(NOON)
        f.all['Ann'].kind = None
        before = f.chance('Ann', NOON)[0]
        f.all['Ann'].no_t = NOON
        self.assertLess(f.chance('Ann', NOON + 60)[0], before / 2)
        self.assertEqual(f.chance('Ann', NOON + friends.SAID_NO_S + 1)[0], before)

    def test_only_who_is_on_and_not_with_you_can_be_asked(self):
        f = some(person('Ann'), person('Off', hours=(20, 2)), *(person(f'P{i}') for i in range(6)))
        f.step(NOON)
        self.assertIsNone(f.invited('Off', NOON))
        self.assertIsNone(f.invited('Nobody', NOON))
        f.come('Ann', NOON)
        self.assertIsNone(f.invited('Ann', NOON), 'on the way already')
        for i in range(friends.MOST - 1):
            f.come(f'P{i}', NOON)
        self.assertEqual(f.invited('P5', NOON)[1:], (False, 'your fireteam is full'))


class YourFireteam(unittest.TestCase):
    def test_they_come_stay_and_go_when_the_evening_is_over(self):
        f = some(person('Ann', hours=(9, 6)))
        f.step(NOON)
        f.come('Ann', NOON, NOON + 10)
        self.assertEqual((f.step(NOON + 9), f.listed('7')['fireteam']), ([], []))
        self.assertEqual(f.step(NOON + 10), ['Ann comes to you'])
        self.assertEqual((f.listed('7')['fireteam'], f.fireteam()), (['Ann'], []), 'the server has to have them first')
        f.there['Ann'] = 8
        self.assertEqual(f.fireteam(), ['Ann'])
        end = f.team['Ann']
        self.assertGreater(end, NOON + 45 * 60 - 1)
        self.assertLess(end, NOON + 6 * 3600)
        self.assertEqual(f.step(end + 1, playing=True), [], 'nobody leaves in the middle of something')
        self.assertTrue(f.all['Ann'].online, 'nor goes off')
        self.assertIn('Ann has had enough for today, and leaves', f.step(end + 2))
        self.assertEqual(f.listed('7')['fireteam'], [])

    def test_who_plays_with_you_does_what_you_do(self):
        f = some(person('Ann'), person('Bo', hours=(20, 2)))
        f.step(NOON)
        f.with_you = {'Bo'}, 207
        f.step(NOON + 1)
        shown = {r['name']: r for r in f.listed('7')['friends']}
        self.assertEqual((shown['Bo']['online'], shown['Bo']['activity']), (True, 207), 'on, whatever their hours')
        self.assertEqual(shown['Ann']['activity'], f.all['Ann'].index)


class BetweenTheFiles(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.dir = Path(folder.name)
        self.file, self.asked, self.wish = self.dir / 'friends.json', self.dir / 'friends-asked.jsonl', self.dir / 'wish.txt'
        self.said = []

    def keeper(self, **k):
        both = [person('Ann', 'sherpa', with_you=99), person('Bo', hours=(20, 2))]
        keep = friends.Keeper(lambda: friends.Friends(both, random.Random(3), WHAT), self.said.append, wish=str(self.wish), **k)
        keep.use(str(self.file))
        return keep

    def server(self, what, now=NOON, run='7', **row):
        with open(self.asked, 'a', encoding='utf-8') as f:
            f.write(json.dumps({'what': what, 'at': int(now * 1000), 'run': run, **row}) + '\n')

    def shown(self):
        return json.loads(self.file.read_text(encoding='utf-8'))

    def test_without_a_server_that_asks_for_them_nothing_is_written(self):
        keep = self.keeper()
        keep.step(NOON)
        keep.use(None)
        keep.step(NOON + 1)
        self.assertEqual(os.listdir(self.dir), [])
        self.assertEqual(keep.fireteam(), [])

    def test_an_invitation_all_the_way(self):
        keep = self.keeper()
        self.server('started')
        keep.step(NOON)
        self.assertEqual((self.shown()['run'], self.shown()['fireteam']), ('7', []))
        self.server('invited', name='Ann', id='X')
        self.server('invited', name='Bo', id='Y')
        keep.step(NOON + 1)
        self.assertTrue(any('you invited Ann' in s for s in self.said), self.said)
        self.assertFalse(any('Bo' in s for s in self.said[1:]), 'who is off can not be asked')
        t = NOON + 1
        while not self.shown()['fireteam'] and t < NOON + 200:
            t += 1
            keep.step(t)
        self.assertEqual(self.shown()['fireteam'], ['Ann'])
        self.assertGreater(t, NOON + 3)
        self.assertIn('friends: Ann says yes', self.said)
        self.assertEqual(keep.fireteam(), [], 'not before the server has them')
        self.server('joined', name='Ann', number=8, now=t)
        keep.step(t + 1)
        self.assertEqual((keep.fireteam(), keep.numbers()), (['Ann'], {8: 'Ann'}))
        self.server('removed', name='Ann', now=t)
        keep.step(t + 2)
        self.assertEqual((keep.fireteam(), self.shown()['fireteam']), ([], []))

    def test_a_new_server_starts_with_nobody_and_a_tool_started_again_does_not(self):
        keep = self.keeper()
        self.server('started')
        keep.step(NOON)
        keep.friends.come('Ann', NOON)
        keep.step(NOON + 1)
        self.assertEqual(self.shown()['fireteam'], ['Ann'])
        for what in ('joined', 'removed', 'joined'):
            self.server(what, name='Ann', number=8)
        again = self.keeper()
        again.step(NOON + 2)
        self.assertEqual(self.shown()['fireteam'], ['Ann'], 'the same server: still with you, though you once took them out')
        self.assertEqual(again.fireteam(), ['Ann'])
        self.asked.unlink()
        self.server('started', run='8')
        again.step(NOON + 3)
        self.assertEqual((self.shown()['run'], self.shown()['fireteam']), ('8', []))

    def test_the_file_is_kept_young_and_an_old_invitation_is_let_be(self):
        keep = self.keeper()
        self.server('started')
        self.server('invited', name='Ann', id='X', now=NOON - 3600)
        keep.step(NOON)
        self.assertFalse(any('you invited' in s for s in self.said))
        os.utime(self.file, (1, 1))
        for name in ('Ann', 'Bo'):
            keep.friends.all[name].till = NOON + 9e9
        self.file.unlink()
        keep.step(NOON + friends.HEARTBEAT_S - 5)
        self.assertFalse(self.file.exists(), 'nothing new')
        keep.step(NOON + friends.HEARTBEAT_S + 1)
        self.assertTrue(self.file.exists())

    def test_an_invitation_from_just_before_the_tool_was_there_is_answered(self):
        self.server('started', now=NOON - 9)
        self.server('invited', name='Ann', id='Y', now=NOON - 5)
        self.keeper().step(NOON)
        self.assertTrue(any('you invited Ann' in s for s in self.said), self.said)

    def test_what_you_say_in_a_terminal(self):
        keep = self.keeper()
        self.server('started')
        keep.step(NOON)
        self.wish.write_text('come Ann\n', encoding='utf-8')
        keep.step(NOON + 1)
        self.assertEqual(self.shown()['fireteam'], ['Ann'])
        self.wish.write_text('leave all\n', encoding='utf-8')
        keep.step(NOON + 2)
        self.assertEqual(self.shown()['fireteam'], [])
        self.assertFalse(self.wish.exists())

    def test_the_server_and_the_tool_mean_the_same(self):
        rust = (ROOT / 'ps4/d1-server/crates/d1-responder/src/bot_friends.rs').read_text(encoding='utf-8')
        fields = re.findall(r'^    (\w+):', re.search(r'struct Friend \{(.*?)\n\}', rust, re.S)[1], re.M)
        row = some(person('Ann')).listed('7')
        self.assertEqual(set(row['friends'][0]), set(fields))
        self.assertEqual(set(row) - {'version'}, set(re.findall(r'^    (\w+):', re.search(r'struct List \{(.*?)\n\}', rust, re.S)[1], re.M)))
        self.assertEqual(int(re.search(r'const MOST: usize = (\d+);', rust)[1]), people.FRIENDS)
        self.assertEqual(int(re.search(r'const FIRETEAM: usize = (\d+);', rust)[1]), friends.MOST + 1)
        self.assertGreater(int(re.search(r'const STALE: Duration = Duration::from_secs\((\d+)\);', rust)[1]), 2 * friends.HEARTBEAT_S)
        self.assertIn('friends-asked.jsonl', rust)
        for what in ('started', 'invited', 'joined', 'left', 'removed', 'over'):
            self.assertIn(f'"{what}"', rust)

    def test_where_the_live_servers_read_them(self):
        (self.dir / 'server.env').write_text('D1_MP=1\nD1_BOT_FRIENDS=' + str(self.file) + '\n', encoding='utf-8')
        self.assertEqual(session.server_setting('D1_BOT_FRIENDS', str(self.dir)), str(self.file))
        self.assertIsNone(session.server_setting('D1_BOT_CARDS', str(self.dir)))
        (self.dir / 'server.env').write_text('D1_BOT_FRIENDS=\n', encoding='utf-8')
        self.assertIsNone(session.server_setting('D1_BOT_FRIENDS', str(self.dir)), 'off, as the profiles have it')
        for profile in ('baseline.env', 'full-game.env'):
            self.assertIn('\nD1_BOT_FRIENDS=\n', (ROOT / 'ps4/profiles' / profile).read_text(encoding='utf-8'))


class InOrbit(unittest.TestCase):
    def test_they_are_in_the_roster_in_orbit_and_out_of_it_before_anything_else(self):
        now, put, said = [None], [], []
        o = friends.Orbit(lambda: now[0], lambda who: put.append(dict(who)), said.append)
        ann = {8: 'Ann'}
        for at, state in enumerate((None, 'bootflow:start', 'setup:orbit_loading', 'setup:orbit', 'setup:orbit', 'setup:activity_session_creation', 'activity:in_world',
                                    'setup:orbit')):
            now[0] = state
            o.step(ann, at)
        self.assertEqual(put, [ann, {}, ann])
        o.step({8: 'Ann', 9: 'Bo'}, 10)
        o.step({}, 11)
        self.assertEqual(put[3:], [{8: 'Ann', 9: 'Bo'}, {}])
        now[0] = 'bootflow:media_check'                                    # the game was started again
        o.step(ann, 12)
        now[0] = 'setup:orbit'
        o.step(ann, 13)
        self.assertEqual(put[5:], [ann])

    def test_they_are_told_when_you_pick_another_destination(self):
        picked, put = [b'none'], []
        o = friends.Orbit(lambda: 'setup:orbit', lambda who: put.append(dict(who)), lambda s: None, lambda: picked[0])
        ann = {8: 'Ann'}
        for now in range(5):
            o.step(ann, now)
        self.assertEqual(put, [ann], 'nothing new: the game is left alone')
        picked[0] = b'the Moon'
        for now in (5, 5.25, 5.5, 7):
            o.step(ann, now)
        self.assertEqual(put, [ann, ann])
        for picked[0] in (b'Mars', b'Venus', b'Mercury'):
            o.step(ann, 8.0)
        self.assertEqual(len(put), 3, 'at most once a second')

    def test_it_gives_up_when_the_game_does_not_let_it(self):
        tried, said = [], []

        def put(who):
            tried.append(who)
            raise SystemExit('The game is not running.')
        o = friends.Orbit(lambda: 'setup:orbit', put, said.append)
        for now in range(200):
            o.step({8: 'Ann'}, now)
        self.assertEqual((len(tried), len(said)), (3, 3))
        self.assertIn('given up', said[-1])


class InTheMatches(unittest.TestCase):
    def test_whoever_came_along_is_the_first_bot_and_stays_until_it_is_over(self):
        import matchbots
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        guest = people.Roster(None).people[-1].name

        class Keep:
            told = []

            def fireteam(self):
                return [guest]

            def playing(self, names=None, index=None):
                self.told.append((names, index))
        env = {}
        with mock.patch.object(people, 'home', return_value=os.path.join(folder.name, 'people.json')), mock.patch.object(matchbots, 'PEOPLE', ['people']), \
                mock.patch.object(matchbots, 'FRIENDS', [Keep()]), mock.patch.object(matchbots, 'OUT', os.path.join(folder.name, 'log.txt')), \
                mock.patch.object(session, 'launched', return_value=(0x09FA9D74, None, 'a test')), contextlib.redirect_stdout(io.StringIO()) as out:
            matchbots.with_friends(matchbots.invite, env, 2, 'pve', lambda i: 0)
        who = env['CB_PEOPLE'].split(',')
        self.assertEqual((who[0], len(who)), (guest, 2))
        self.assertIn('invited)', out.getvalue())
        self.assertEqual(Keep.told, [((), None), (who, 93), (None, None)], 'the row of Patrol the Cosmodrome, by its hash')


if __name__ == '__main__':
    unittest.main()
