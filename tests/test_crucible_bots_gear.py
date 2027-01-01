# SPDX-License-Identifier: GPL-2.0-or-later
"""What a bot or your own AI-played Guardian wears out of what it has (lab/crucible-bots/bodylab/gear.py)."""
import os
import subprocess
import sys
import tempfile
import unittest

LAB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'lab', 'crucible-bots', 'bodylab')
sys.path.insert(0, LAB)
import gear  # noqa: E402
from gear import Piece  # noqa: E402


def gun(id, light, slot='primary', type='Auto Rifle', **more):
    return Piece(id, slot, light, name=str(id), type=type, **more)


class Session(unittest.TestCase):
    def test_the_save_is_that_of_the_session_the_bots_play_in(self):
        """matchbots.py is told where the sessions are in a word of its own; the item manager has another for it, and would look elsewhere."""
        with tempfile.TemporaryDirectory() as d:
            run, store = os.path.join(d, 'staging', 'full-game', 'run'), os.path.join(d, 'store')
            os.makedirs(run), os.makedirs(store)
            with open(os.path.join(run, 'server.env'), 'w', encoding='utf-8') as f:
                f.write(f'D1_STORE=1\nD1_STORE_DIR={store}\n')
            save = os.path.join(store, 'account-1.json')
            with open(save, 'w', encoding='utf-8') as f:
                f.write('{}')
            env = {k: v for k, v in os.environ.items() if not k.startswith('D1_')}
            env.update(D1_RUN_STAGING=os.path.join(d, 'staging'), D1_ITEM_MANAGER_DATA=os.path.join(d, 'data'), D1_ITEM_MANAGER_NO_FETCH='1', PYTHONDONTWRITEBYTECODE='1')
            code = "import os, sys, gear; gear.same_session(); sys.path.insert(0, os.path.join(gear.REPO, 'tools', 'item_manager')); import item_manager; print(item_manager.store_file())"
            for more, there in (({}, True), ({'D1_STAGING': os.path.join(d, 'elsewhere')}, False)):
                got = subprocess.run([sys.executable, '-c', code], cwd=LAB, env={**env, **more}, capture_output=True, text=True)
                self.assertEqual(os.path.normcase(got.stdout.strip()) == os.path.normcase(save), there, got.stderr[-600:])


class Numbers(unittest.TestCase):
    def test_attack_is_the_games_curve(self):
        # the points of stat-curves.json, one between two of them, and the item's own quality in tenths of a level
        self.assertEqual([gear.attack(n) for n in (0, 1, 20, 40, 60)], [3, 5, 100, 200, 400])
        self.assertEqual(gear.attack(30), 150)
        self.assertEqual(gear.attack(40, 50), 250)

    def test_light_is_weighed_and_an_empty_slot_counts_as_nothing(self):
        whole = {s: Piece(s, s, 300) for s in gear.SLOTS}
        self.assertEqual(sum(gear.WEIGHT.values()), 50)
        self.assertEqual(gear.light(whole), 300)
        del whole['heavy']
        self.assertEqual(gear.light(whole), 264)


class Best(unittest.TestCase):
    def ids(self, pieces, level=40, **more):
        return {s: p.id for s, p in gear.best(pieces, level, **more).items()}

    def test_the_stronger_gun_goes_on(self):
        self.assertEqual([p.id for p in gear.changes([gun('old', 100, worn=True), gun('new', 140), gun('weak', 60)], 40)], ['new'])

    def test_nobody_changes_for_a_point_or_two(self):
        self.assertEqual(gear.changes([gun('old', 199, worn=True), gun('new', 200)], 40), [])

    def test_nearly_as_strong_the_gun_for_the_place_is_taken_but_not_a_weak_one(self):
        bag = [gun('rifle', 200, type='Scout Rifle', worn=True), gun('cannon', 196, type='Hand Cannon'), gun('toy', 90, type='Hand Cannon')]
        self.assertEqual(self.ids(bag, where='long'), {'primary': 'rifle'})
        self.assertEqual(self.ids(bag, where='close'), {'primary': 'cannon'})
        self.assertEqual(self.ids([bag[0], bag[2]], where='close'), {'primary': 'rifle'})

    def test_what_is_above_the_level_or_for_another_class_stays_in_the_bag(self):
        bag = [gun('mine', 20, worn=True), gun('later', 100, needs=20), Piece('robe', 'chest', 90, cls='Warlock'), Piece('plate', 'chest', 30, cls='Titan')]
        self.assertEqual(self.ids(bag, level=5, cls='Titan'), {'primary': 'mine', 'chest': 'plate'})
        self.assertEqual(self.ids(bag, level=20, cls='Titan')['primary'], 'later')

    def test_a_slot_that_is_not_open_is_left_alone(self):
        bag = [gun('rifle', 20, worn=True), gun('sniper', 30, 'special', 'Sniper Rifle'), gun('rocket', 30, 'heavy', 'Rocket Launcher')]
        self.assertEqual(self.ids(bag, locked={'special', 'heavy'}), {'primary': 'rifle'})

    def test_one_exotic_weapon_where_it_gains_the_most(self):
        bag = [gun('p', 300), gun('P', 310, tier=6), gun('h', 200, 'heavy'), gun('H', 320, 'heavy', tier=6), gun('s', 300, 'special')]
        self.assertEqual(self.ids(bag), {'primary': 'p', 'special': 's', 'heavy': 'H'})

    def test_an_exotic_weapon_and_an_exotic_helmet_go_together(self):
        bag = [gun('P', 310, tier=6), Piece('helm', 'head', 310, tier=6), Piece('hat', 'head', 300), Piece('gloves', 'arms', 330, tier=6), Piece('g', 'arms', 200)]
        self.assertEqual(self.ids(bag), {'primary': 'P', 'head': 'hat', 'arms': 'gloves'})

    def test_only_exotics_leave_the_other_slot_empty(self):
        self.assertEqual(self.ids([gun('P', 100, tier=6), gun('H', 200, 'heavy', tier=6)]), {'heavy': 'H'})

    def test_the_exotic_comes_off_before_the_other_goes_on(self):
        bag = [gun('P', 300, tier=6, worn=True), gun('p', 305), gun('h', 200, 'heavy', worn=True), gun('H', 400, 'heavy', tier=6)]
        self.assertEqual([p.id for p in gear.changes(bag, 40)], ['p', 'H'])

    def test_an_exotic_nothing_can_replace_stays_on(self):
        self.assertEqual(gear.changes([gun('P', 100, tier=6, worn=True), gun('H', 400, 'heavy', tier=6)], 40), [])
        self.assertEqual(gear.changes([gun('P', 100, 'special', tier=6, worn=True), gun('H', 400, 'heavy', tier=6)], 40, locked={'special'}), [])

    def test_every_change_keeps_the_servers_rules(self):
        import random
        rng = random.Random(1)
        for _ in range(400):
            bag = [Piece(n, rng.choice(gear.SLOTS), rng.randint(5, 400), type=rng.choice(gear.FITS['medium']), tier=rng.choice((3, 4, 5, 6)), needs=rng.choice((0, 0, 20, 40)))
                   for n in range(24)]
            worn = {}
            for group in (gear.WEAPONS, gear.ARMOUR, ('ghost',), ('artifact',)):          # (something the server let somebody put on)
                for s in group:
                    can = [p for p in bag if p.slot == s and p.needs <= 30 and not (p.exotic and any(q.exotic and q.slot in group for q in worn.values()))]
                    if can:
                        worn[s] = rng.choice(can)
            for p in worn.values():
                p.worn = True
            before = gear.light(worn)
            for p in gear.changes(bag, 30, where=rng.choice((None, 'close', 'boss'))):
                self.assertLessEqual(p.needs, 30)
                worn[p.slot] = p
                for group in (gear.WEAPONS, gear.ARMOUR):
                    self.assertLessEqual(sum(q.exotic for s, q in worn.items() if s in group), 1)
            self.assertGreaterEqual(gear.light(worn), before * (1 - gear.TRADE) - 1)


class FakeBag:
    def __init__(self, pieces, no=()):
        self.pieces, self.no, self.state, self.level = pieces, set(no), 1, 40

    def changed(self):
        return self.state

    def read(self):
        return self.pieces, self.level, None, set()

    def wear(self, piece):
        if piece.id in self.no:
            raise RuntimeError('no')
        for p in self.pieces:
            if p.slot == piece.slot:
                p.worn = p.id == piece.id
        self.state += 1


class Dressing(unittest.TestCase):
    def setUp(self):
        self.t, self.said = 0.0, []

    def play(self, bag, seconds, calm=lambda t: True, where=None, d=None):
        d = d or gear.Dresser(bag, self.said.append, lambda: self.t)
        on = []
        for _ in range(int(seconds * 2)):
            self.t += 0.5
            d.now(calm(self.t), where)
            got = d.step()
            on += [(self.t, got.id)] if got else []
        return on, d

    def test_one_after_the_other_and_then_it_is_done(self):
        on, _ = self.play(FakeBag([gun('p', 10, worn=True), gun('P', 50), gun('s', 10, 'special', worn=True), gun('S', 60, 'special')]), 60)
        self.assertEqual([i for _, i in on], ['P', 'S'])
        self.assertGreaterEqual(on[0][0], gear.Dresser.CALM_S)
        self.assertGreaterEqual(on[1][0] - on[0][0], gear.Dresser.SOON_S)
        self.assertEqual(len(self.said), 2)

    def test_nobody_changes_in_a_fight(self):
        bag = FakeBag([gun('p', 10, worn=True), gun('P', 50)])
        self.assertEqual(self.play(bag, 60, calm=lambda t: t % 3 < 2)[0], [])
        self.assertEqual([i for _, i in self.play(bag, 60, calm=lambda t: self.t > 90)[0]], ['P'])

    def test_what_is_found_on_the_way_goes_on(self):
        bag = FakeBag([gun('p', 10, worn=True)])
        on, d = self.play(bag, 20)
        self.assertEqual(on, [])
        bag.pieces.append(gun('found', 80))
        bag.state += 1
        self.assertEqual([i for _, i in self.play(bag, 20, d=d)[0]], ['found'])

    def test_what_is_refused_is_not_asked_for_again_until_something_changes(self):
        bag = FakeBag([gun('p', 10, worn=True), gun('P', 50), gun('h', 10, 'heavy', worn=True), gun('H', 50, 'heavy')], no={'P'})
        on, d = self.play(bag, 90)
        self.assertEqual([i for _, i in on], ['H'])
        self.assertLessEqual(sum('not now' in s for s in self.said), 2, self.said)

    def test_a_place_with_other_needs_is_looked_at_again(self):
        bag = FakeBag([gun('scout', 200, type='Scout Rifle', worn=True), gun('auto', 199, type='Auto Rifle')])
        on, d = self.play(bag, 20, where='long')
        self.assertEqual(on, [])
        self.assertEqual([i for _, i in self.play(bag, 20, where='close', d=d)[0]], ['auto'])


class Table(unittest.TestCase):
    def test_the_levels_are_the_servers(self):
        needs = gear._needs()
        self.assertGreater(len(needs), 6000)
        self.assertEqual({0, 20, 40} - set(needs.values()), set())


if __name__ == '__main__':
    unittest.main()
