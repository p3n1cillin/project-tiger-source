# SPDX-License-Identifier: GPL-2.0-or-later
"""A fireteam that grows with you (lab/crucible-bots/bodylab/growing.py): levels, finds and gear by the local server's own tables."""
import os
import random
import re
import struct
import sys
import tempfile
import unittest
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'lab', 'crucible-bots', 'bodylab'))
import gear  # noqa: E402
import growing  # noqa: E402
from growing import Fireteam, Growing  # noqa: E402

REWARDS = os.path.join(ROOT, 'ps4', 'd1-server', 'crates', 'd1-responder', 'src', 'rewards')


def source(name):
    with open(os.path.join(REWARDS, name), encoding='utf-8') as f:
        return f.read()


class TheServersNumbers(unittest.TestCase):
    """These are written down twice, there and here: a change there has to come here too."""

    def number(self, name, text):
        return int(re.search(rf'const {name}: u32 = (\d+);', text)[1])

    def test_chances(self):
        ph = source('placeholders.rs')
        self.assertEqual(growing.LOW_LEVEL_CHANCE, self.number('LOW_LEVEL_ENGRAM_PER_MILLE', ph))
        self.assertEqual(growing.LOW_LEVEL_MAX, self.number('LOW_LEVEL_MAX', source('loot.rs')))
        rows = re.search(r'const ACTIVITY_ENGRAM_PER_MILLE: .*? = &\[(.*?)\];', ph)[1]
        tiers = {'Rare': growing.RARE, 'Legendary': growing.LEGENDARY, 'Exotic': growing.EXOTIC}
        self.assertEqual(growing.CHANCES, tuple((tiers[t], int(n)) for t, n in re.findall(r'\(Tier::(\w+), (\d+)\)', rows)))

    def test_light(self):
        ph, light = source('placeholders.rs'), source('light.rs')
        self.assertEqual((growing.SPREAD, growing.SLOW_ZONE, growing.SLOW_ZONE_UP),
                         tuple(self.number(n, ph) for n in ('SPREAD_ABOVE_BASIS', 'SLOW_ZONE', 'SLOW_ZONE_UP_PER_MILLE')))
        self.assertEqual(growing.LIGHT_CAP, self.number('LIGHT_CAP', light))
        caps = dict(re.findall(r'Tier::(\w+) => Some\(\((\d+), "light.decode_cap', light))
        self.assertEqual(growing.DECODE_CAP, {growing.RARE: int(caps['Rare']), growing.LEGENDARY: int(caps['Legendary']), growing.EXOTIC: int(caps['Exotic'])})

    def test_strikes_and_enemies(self):
        ph = source('placeholders.rs')
        self.assertEqual(growing.STRIKE_ENGRAMS, tuple(map(int, re.search(r'const STRIKE_RARE_ENGRAMS: .*? = \((\d+), (\d+)\);', ph).groups())))
        self.assertEqual(growing.STRIKE_LEGENDARY, int(re.search(r'const STRIKE_LEGENDARY_ENGRAMS: usize = (\d+);', ph)[1]))
        kinds = re.search(r'const STRIKE_TYPES: .*? = \[(.*?)\];', source('tables.rs'))[1]
        self.assertEqual(growing.STRIKES, tuple(int(n.replace('_', '')) for n in kinds.split(',')))
        self.assertEqual(growing.OF_KILLS, self.number('KILL_DROP_OF', ph))
        rare, legendary = self.number('KILL_DROP_RARE', ph), self.number('KILL_DROP_LEGENDARY', ph)
        self.assertIn('const LOW_KILL_DROP_UNCOMMON: u32 = KILL_DROP_RARE + KILL_DROP_LEGENDARY;', ph)
        self.assertEqual((dict(growing.KILLS), dict(growing.LOW_KILLS)), ({growing.RARE: rare, growing.LEGENDARY: legendary}, {growing.UNCOMMON: rare + legendary}))

    def test_levels(self):
        self.assertEqual([growing.level_of(n) for n in (0, 899, 900, 4999, 5000, 10 ** 7)], [1, 1, 2, 2, 3, 40])
        for level in range(1, 41):
            self.assertEqual(growing.level_of(growing.xp_for(level)), level)
            self.assertEqual(growing.level_of(growing.xp_for(level) - 1), max(1, level - 1))


class Grow(unittest.TestCase):
    def test_somebody_new_begins_with_plain_things_of_their_level(self):
        for level in (1, 5, 12, 20, 40):
            for cls in range(3):
                who = Growing(f'n{level}', cls).begin(level)
                self.assertEqual(who.level, level)
                self.assertIn('primary', who.wearing())
                for t in who.m['bag']:
                    i = growing.items()[t['item']]
                    self.assertTrue(i.tier <= growing.UNCOMMON and i.needs <= level and i.cls in (3, cls), (level, t))

    def test_at_level_1_they_have_what_you_were_made_with(self):
        """The server's starting kit and the first mission's rifle. (The tables let a rifle of 25 drop at level 1, where that one hits for 5.)"""
        for cls in range(3):
            who = Growing('x', cls).begin(1, locked={'special', 'heavy'})
            self.assertEqual(sorted(t['item'] for t in who.m['bag']), sorted(growing.kit(cls)))
            self.assertEqual(set(who.wearing()), {'primary', *gear.ARMOUR})
            self.assertEqual(who.guns(), ((growing.KHVOSTOV, 5), None, None))
            self.assertTrue(all(growing.items()[h].cls in (3, cls) for h in growing.kit(cls)))
            early = Growing('x', cls).begin(1, locked=set(gear.WEAPONS))
            self.assertEqual(early.guns(), (None, None, None), 'you have not found it yet')

    def test_nobody_begins_with_a_gun_far_above_yours(self):
        for level in range(1, 41):
            for n in range(12):
                who = Growing(f'p{n}', n % 3).begin(level)
                self.assertLessEqual(max(g[1] for g in who.guns() if g), growing.PLAIN * gear.attack(level), (level, n))

    def test_what_is_not_open_for_you_is_not_open_for_them(self):
        who = Growing('x', 0).begin(3, locked={'special', 'heavy'})
        for _ in range(30):
            who.earn(500, locked={'special', 'heavy'})
        self.assertEqual(who.guns()[1:], (None, None))
        who.earn(20000)
        self.assertIsNotNone(who.guns()[1])

    def test_everybody_grows_and_nobody_breaks_a_rule(self):
        for n in range(12):
            who = Growing(f'p{n}', n % 3).begin(1)
            light = [who.light]
            for _ in range(90):
                _, said = who.earn(4500)
                worn = who.wearing()
                for s, p in worn.items():
                    self.assertFalse(gear.why_not(p, who.level, gear.CLASSES[who.cls]))
                    self.assertEqual(s, p.slot)
                for group in (gear.WEAPONS, gear.ARMOUR):
                    self.assertLessEqual(sum(p.exotic for s, p in worn.items() if s in group), 1)
                self.assertLessEqual(max(sum(p.slot == s for p in who.pieces()) for s in gear.SLOTS), growing.KEEP)
                self.assertTrue(set(who.m['worn']) <= {t['id'] for t in who.m['bag']})
                light.append(who.light)
            self.assertEqual(who.level, 40)
            self.assertGreater(light[-1], 120)
            self.assertLess(light[-1], growing.LIGHT_CAP + 1)
            self.assertTrue(all(b >= a * (1 - 2 * gear.TRADE) - 1 for a, b in zip(light, light[1:])), light)

    def test_a_fireteam_is_nobodys_better(self):
        """What they find is what the server would give you there: never above the item's own band below level 40."""
        rng = random.Random(3)
        for n in range(300):
            who = Growing(f'f{n}', n % 3).begin(rng.randint(1, 39))
            for t in who.find(rng):
                i = growing.items()[t['item']]
                if i.tier <= growing.RARE:
                    self.assertEqual(growing.band_light(i.hash, t['light'], who.level) or t['light'], t['light'])
                self.assertLessEqual(t['light'], growing.DECODE_CAP.get(i.tier, 400))

    def test_the_same_name_and_the_same_past_give_the_same(self):
        one, two = (Growing('Same', 1).begin(4) for _ in range(2))
        for _ in range(12):
            one.earn(3000), two.earn(3000)
        self.assertEqual(one.m, two.m)


RESTORATION, DARK_BEYOND, DEVILS_LAIR = 166, 174, 302


class WhatAnActivityLeaves(unittest.TestCase):
    """The first clear of a mission of the first campaign, a strike, and an enemy (rewards::mission_gear, loot.strike_engrams, rewards::enemy_drops)."""

    def test_a_mission_gives_its_weapon_and_the_classs_armour_once(self):
        for cls in range(3):
            who = Growing('x', cls).begin(2, locked={'special', 'heavy'})
            _, given = growing.missions()[RESTORATION]
            found, _ = who.earn(0, did=(RESTORATION,))
            self.assertEqual([t['item'] for t in found], [given[0], given[1 + cls]])
            self.assertEqual([t['light'] for t in found], [growing.band_light(t['item'], gear.attack(2), 2) for t in found])
            again = [t for n in range(40) for t in who.earn(0, did=(606,))[0]]                   # (the same mission by its other number)
            self.assertFalse({t['item'] for t in again} & {given[0]}, 'once')
            self.assertTrue(0 < len(again) < 40, 'and then what any other activity leaves')

    def test_a_mission_that_nobody_wrote_the_items_of_gives_plain_ones_of_the_level(self):
        for level, tier in ((8, growing.COMMON), (14, growing.COMMON), (15, growing.UNCOMMON), (30, growing.UNCOMMON)):
            for n in range(20):
                who = Growing(f'p{n}', n % 3).begin(level)
                gun, armour = [growing.items()[t['item']] for t in who.earn(0, did=(DARK_BEYOND,))[0]]
                self.assertEqual((gun.tier, armour.tier), (tier, tier))
                self.assertIn(gun.slot, ('primary', 'special'))
                self.assertIn(armour.slot, ('head', 'arms', 'chest', 'legs'))
                self.assertIn(gun.hash, growing.band_pool(tier, gun.slot, who.cls, level))
                self.assertTrue(armour.fits(who.cls))

    def test_a_strike_leaves_two_to_five(self):
        self.assertIn(DEVILS_LAIR, growing.strikes())
        for level, tier in ((8, growing.UNCOMMON), (30, growing.RARE)):
            many = {sum(growing.items()[t['item']].tier == tier for t in Growing(f'p{n}', n % 3).begin(level).find(random.Random(n), DEVILS_LAIR)) for n in range(60)}
            self.assertEqual(many, {2, 3, 4, 5})

    def test_their_own_enemies_leave_something_now_and_then(self):
        for level, tiers in ((3, {growing.UNCOMMON}), (30, {growing.RARE, growing.LEGENDARY})):
            who = Growing('x', 0).begin(level)
            found = who.loot(random.Random(5), 20 * growing.OF_KILLS)
            self.assertTrue(20 * 46 * 0.85 < len(found) < 20 * 46 * 1.15, len(found))
            self.assertEqual({growing.items()[t['item']].tier for t in found}, tiers)
        self.assertEqual(Growing('x', 0).begin(3).loot(random.Random(5), 0), [])


class FromLevel1To5(unittest.TestCase):
    """A new Guardian and three companions play the first campaign from its beginning. What drops, how strong it is and what experience a mission pays are the server's
    tables; that nobody gets any from enemies here makes it the slowest way there is."""

    def setUp(self):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.enterContext(mock.patch.dict(os.environ, CB_GROWING_FILE=os.path.join(d.name, 'growing.json'), CB_GROWING='1'))

    def played(self, cls):
        """[(mission, {name: its bag before}, {name: its bag after})], as matchbots.py, phantom.py and brainsrun.py have it, up to level 5."""
        names, xp, done, out = ('Anya', 'Bex', 'Corin'), 0, {}, []
        shut = lambda: {'heavy'} if str(RESTORATION) in done else {'special', 'heavy'}        # (it gives a special weapon, and what you pick up opens its slot)
        team = lambda: {n: Growing(n, g.cls, g.m) for n, g in Fireteam(growing.home()).of.items()}
        for index, name, gets in growing.campaign():
            growing.set_out(names, (xp, growing.level_of(xp), gear.CLASSES[cls], shut(), dict(done)))
            before = team()
            xp, done[str(index)] = xp + gets, 1
            growing.came_home(names, you=(xp, growing.level_of(xp), gear.CLASSES[cls], shut(), dict(done)))
            out.append((name, before, team(), growing.level_of(xp)))
            if growing.level_of(xp) >= 5:
                return out

    def test_every_mission_and_what_is_in_their_hands_after_it(self):
        for cls in range(3):
            story = self.played(cls)
            self.assertEqual([(name, level) for name, _, _, level in story],
                             [('A Guardian Rises', 2), ('Restoration', 2), ('The Dark Within', 3), ('The Warmind', 4), ('The Last Array', 4), ('The Dark Beyond', 5)])
            for name in ('Anya', 'Bex', 'Corin'):
                hits = [after[name].guns()[0][1] for _, _, after, _ in story]
                self.assertEqual(story[0][1][name].guns()[0], (growing.KHVOSTOV, 5), 'the rifle they begin with')
                self.assertEqual(hits, sorted(hits), 'never a weaker one')
                self.assertGreaterEqual(hits[2], 17, 'The Dark Within gives a rifle of 17 at level 3')
                self.assertGreaterEqual(hits[3], 22, 'The Warmind one of 22 at level 4')
                self.assertNotIn(growing.KHVOSTOV, [after[name].guns()[0][0] for _, _, after, _ in story[2:]])
                for _, _, after, level in story:
                    who = after[name]
                    for p in who.wearing().values():
                        self.assertFalse(gear.why_not(p, level, gear.CLASSES[cls]))
                        better = [q for q in who.pieces() if q.slot == p.slot and not gear.why_not(q, level, gear.CLASSES[cls]) and q.light * (1 - gear.TRADE) > p.light]
                        self.assertEqual(better, [], f'{name} has a better {p.slot} and does not wear it')

    def test_what_they_put_on_is_what_the_game_is_given(self):
        """phantom.dress from end to end, before The Dark Within and before the mission after it: gun, its Attack, and the armour of the character the bot gets."""
        import test_crucible_bots_looks as made_up
        dressing = made_up.Dressing('dress')
        dressing.setUp()
        ph = dressing.phantom
        story, seen = self.played(1), []
        for before in (story[2][1], story[3][1]):
            who = before['Anya']
            team = Fireteam(growing.home())
            team.of = before
            team.save()
            record, _, said = dressing.dress(1, name='Anya', CB_PEOPLE_GUNS='1')
            self.assertIn('Anya: 2 guns and 5 pieces of armour of their own', said)
            hash_, attack = who.guns()[0]
            _, content, weapon, model, _, stats = ph.item(hash_)
            self.assertEqual(struct.unpack_from('<HHH', record, ph.GEAR_AT + 6 * ph.GEAR_ENTRY + 8), (content, weapon, model))
            told = dict(struct.unpack_from('<BxxxI', record, ph.STATS_AT + 8 * k) for k in range(len(stats)))
            self.assertEqual(told[ph.ATTACK], attack)
            self.assertEqual(ph.worn(bytes(record[made_up.START:made_up.END]), made_up.START), growing.clothed('Anya', 1))
            seen.append((content, attack))
        self.assertNotEqual(*seen)
        self.assertEqual([attack for _, attack in seen][0], 5)
        self.assertGreaterEqual(seen[1][1], 17)


class Kept(unittest.TestCase):
    def test_it_is_all_there_the_next_time(self):
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, 'growing.json')
            team = Fireteam(path)
            team.join('Anya', 0, 1), team.join('Bex', 2, 1)
            for _ in range(20):
                team.after(['Anya'], 4000)
            again = Fireteam(path)
            self.assertEqual({n: str(g) for n, g in again.of.items()}, {n: str(g) for n, g in team.of.items()})
            self.assertGreater(again.of['Anya'].level, again.of['Bex'].level)
            self.assertEqual(again.of['Anya'].guns(), team.of['Anya'].guns())

    def test_who_was_away_has_been_to_the_vendors(self):
        team = Fireteam()
        was = team.join('Bex', 1, 3).light
        away = team.join('Bex', 1, 25)
        self.assertGreater(away.light, was)
        for slot, p in Growing('Anya', 1).begin(25).wearing().items():
            self.assertGreaterEqual(away.wearing()[slot].light, 0.9 * p.light, f'{slot}: as good as what somebody has who begins there')
        kept = dict(away.m, bag=list(away.m['bag']))
        self.assertEqual(team.join('Bex', 1, 25).m, kept, 'once')

    def test_who_was_away_is_not_left_behind_and_a_broken_file_is_nobody(self):
        team = Fireteam()
        team.join('Bex', 1, 3)
        self.assertEqual(team.join('Bex', 1, 17).level, 17)
        self.assertEqual(team.join('Bex', 1, 5).level, 17)
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, 'growing.json')
            with open(path, 'w', encoding='utf-8') as f:
                f.write('{"people": ')
            self.assertEqual(Fireteam(path).of, {})


class Together(unittest.TestCase):
    """From setting out to coming home, with a save that is told (you: experience, level, class, locked slots, activities finished)."""

    def setUp(self):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        was = {k: os.environ.get(k) for k in ('CB_GROWING_FILE', 'CB_GROWING')}
        self.addCleanup(lambda: [os.environ.pop(k, None) if v is None else os.environ.__setitem__(k, v) for k, v in was.items()])
        os.environ.update(CB_GROWING_FILE=os.path.join(d.name, 'growing.json'), CB_GROWING='1')

    def test_they_begin_with_you_and_get_what_you_get(self):
        start = (0, 1, 'Hunter', {'special', 'heavy'}, 0)
        self.assertEqual(len(growing.set_out(['Anya', 'Bex'], start)), 2)
        self.assertEqual([g[1] for g in growing.carried('Anya')], [growing.Fireteam(growing.home()).of['Anya'].wearing()['primary'].light])
        said = growing.came_home(['Anya', 'Bex'], you=(6000, 3, 'Hunter', set(), 1))
        self.assertTrue(all('level 3' in line for line in said), said)
        self.assertEqual(growing.Fireteam(growing.home()).of['Bex'].level, 3)
        self.assertGreater(len(growing.carried('Bex')), 1, 'the special slot is open now')

    def test_after_the_first_mission_nobody_is_in_new_things_from_head_to_foot(self):
        """You have the rifle and the kit still (a save of that moment: level 2, 1420 experience, everything at 5). They have that too, and what they found."""
        names = [f'{n}{k}' for k in range(10) for n in ('Anya', 'Bex', 'Corin')]
        growing.set_out(names, (0, 1, 'Titan', set(gear.WEAPONS), 0))
        growing.came_home(names, you=(1420, 2, 'Titan', {'special', 'heavy'}, 2))
        new = []
        for who in growing.Fireteam(growing.home()).of.values():
            self.assertEqual(who.level, 2)
            new.append(sum(t['item'] not in growing.kit(who.cls) for t in who.m['bag']))
        self.assertLessEqual(max(new), 1)
        self.assertIn(1, new)
        growing.set_out(names, (growing.xp_for(5), 5, 'Titan', set(), 6))
        for who in growing.Fireteam(growing.home()).of.values():
            self.assertGreaterEqual(min(p.light for p in who.wearing().values()), 10, 'and at level 5 it was time for something else')

    def test_a_slot_that_has_opened_since(self):
        """The first mission begins without a rifle: they carry yours, and their own the next time, also when you gave the mission up."""
        growing.set_out(['Anya'], (0, 1, 'Titan', set(gear.WEAPONS), 0))
        self.assertEqual(growing.carried('Anya'), [], 'nothing of their own, which is not the same as nobody')
        self.assertEqual(growing.came_home(['Anya'], you=(0, 1, 'Titan', {'special', 'heavy'}, 0)), [])
        growing.set_out(['Anya'], (0, 1, 'Titan', {'special', 'heavy'}, 0))
        self.assertEqual(growing.carried('Anya'), [(growing.KHVOSTOV, 5)])

    def test_a_slot_you_opened_without_a_new_level(self):
        """What you pick up opens its slot, in the middle of a level. A companion with nothing for it carried yours in it."""
        at = growing.xp_for(3)
        growing.set_out(['Anya'], (at, 3, 'Titan', {'special', 'heavy'}, {}))
        self.assertEqual(len(growing.carried('Anya')), 1)
        growing.set_out(['Anya'], (at, 3, 'Titan', {'heavy'}, {}))
        self.assertEqual(len(growing.carried('Anya')), 2)
        had = growing.Fireteam(growing.home()).of['Anya'].m
        growing.set_out(['Anya'], (at, 3, 'Titan', {'heavy'}, {}))
        self.assertEqual(growing.Fireteam(growing.home()).of['Anya'].m, had, 'once')

    def test_the_save_says_what_was_finished(self):
        was = {'164': 1, '166': 1}
        self.assertEqual(growing.finished_since(was, {**was, '166': 2, '168': 1}), [166, 168])
        self.assertEqual(growing.finished_since(was, was), [])
        self.assertEqual((growing.finished_since(2, {**was, '168': 1}), growing.finished_since(2, was)), ([None], []), 'a file that only has their number')
        growing.set_out(['Anya'], (900, 2, 'Titan', {'special', 'heavy'}, {'164': 1}))
        line, = growing.came_home(['Anya'], you=(2700, 2, 'Titan', {'heavy'}, {'164': 1, '166': 1}), kills={'Anya': 12})
        self.assertIn(f'{growing.missions()[RESTORATION][1][0]:08X}', line)

    def test_your_save_is_asked_what_you_finished(self):
        class Items:
            PADLOCK_SUBS, PADLOCK_COMPLETIONS = {2: 0, 3: 1, 4: 2}, 0
            read_store = lambda self: {}
            character = lambda self, rec: ('0x101', {'summary': {'xp': 2700, 'level': 2}, 'completions': {'164': {'count': 1}, '166': {'count': 2}}})
            current_profile = lambda self, rec: bytes((2, 2, 0))
            guardian_class = lambda self, profile: 'Hunter'
        bag = gear.Bag.__new__(gear.Bag)
        bag.m = Items()
        self.assertEqual(bag.you(), (2700, 2, 'Hunter', {'heavy'}, {'164': 1, '166': 2}))

    def test_their_armour_is_for_a_body_of_their_class(self):
        growing.set_out(['Anya'], (0, 1, 'Hunter', set(gear.WEAPONS), {}))
        pieces, shader = growing.clothed('Anya', 1)
        self.assertEqual((sorted(pieces), shader), (sorted(growing.kit(1)[1:]), None))
        self.assertIsNone(growing.clothed('Anya', 2))
        self.assertIsNone(growing.clothed('Bex', 1))
        with mock.patch.dict(os.environ, CB_GROWING='0'):
            self.assertIsNone(growing.clothed('Anya', 1))

    def test_what_you_left_before_its_end_leaves_nothing_to_find(self):
        growing.set_out(['Anya'], (0, 20, 'Titan', set(), 4))
        for n in range(1, 40):
            growing.set_out(['Anya'], (n * 10, 20, 'Titan', set(), 4))
            growing.came_home(['Anya'], you=(n * 10 + 10, 20, 'Titan', set(), 4))
        self.assertEqual(len(growing.Fireteam(growing.home()).of['Anya'].m['bag']), len(growing.DROPS))

    def for_each(self):
        """A folder as at home, without CB_GROWING_FILE: (folder, function that says which Guardian plays)."""
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        env = mock.patch.dict(os.environ, LOCALAPPDATA=d.name, CB_GROWING_FILE='', CB_GROWING_OF='')
        env.start()
        self.addCleanup(env.stop)
        return os.path.join(d.name, 'matchmaking-bots'), lambda whose: os.environ.__setitem__('CB_GROWING_OF', whose)

    def level(self, name='Anya'):
        return growing.Fireteam(growing.home()).of[name].level

    def test_another_guardian_begins_with_companions_of_their_own(self):
        """Who came to level 40 with one of yours is no company for the next one at level 1."""
        folder, plays = self.for_each()
        plays('0x101')
        growing.set_out(['Anya'], (growing.xp_for(40), 40, 'Titan', set(), 90))
        plays('0x111')
        growing.set_out(['Anya'], (0, 1, 'Hunter', set(), 0))
        self.assertEqual(self.level(), 1)
        growing.came_home(['Anya'], you=(1420, 2, 'Hunter', set(), 1))
        self.assertEqual(self.level(), 2)
        plays('0x101')
        self.assertEqual(self.level(), 40, 'and with the first one they are who they were')
        self.assertEqual(sorted(os.listdir(folder)), ['growing-0x101.json', 'growing-0x111.json'])

    def test_a_new_guardian_in_the_place_of_the_old_one_is_another(self):
        folder, plays = self.for_each()
        plays('0x101')
        growing.set_out(['Anya'], (growing.xp_for(40), 40, 'Titan', set(), 90))
        growing.set_out(['Anya'], (0, 1, 'Titan', set(), 0))
        self.assertEqual(self.level(), 1)
        self.assertEqual(growing.Fireteam(growing.home() + '.before').of['Anya'].level, 40, 'set aside, not thrown away')
        growing.came_home(['Anya'], you=(growing.xp_for(3), 3, 'Titan', set(), 2))
        had = growing.Fireteam(growing.home()).of['Anya'].m['bag']
        growing.set_out(['Anya'], (growing.xp_for(3), 3, 'Titan', set(), 2))
        self.assertEqual(growing.Fireteam(growing.home()).of['Anya'].m['bag'], had, 'the same Guardian: the same Anya')

    def test_nobody_is_above_the_level_you_have(self):
        """What tells one Guardian from the next: xp_for and level_of agree, and they earn what you earn."""
        self.assertEqual([growing.level_of(growing.xp_for(n)) for n in range(1, 41)], list(range(1, 41)))

    def test_the_file_there_was_for_the_whole_pc_goes_to_the_guardian_it_fits(self):
        folder, plays = self.for_each()
        growing.set_out(['Anya'], (growing.xp_for(20), 20, 'Titan', set(), 30))
        self.assertEqual(os.listdir(folder), ['growing.json'])
        had = growing.Fireteam(growing.home()).of['Anya'].m['bag']
        plays('0x111')
        growing.set_out(['Anya'], (0, 1, 'Hunter', set(), 0))
        self.assertEqual(self.level(), 1)
        plays('0x101')
        growing.set_out(['Anya'], (growing.xp_for(21), 21, 'Titan', set(), 31))
        now = growing.Fireteam(growing.home()).of['Anya']
        self.assertEqual((now.level, [t for t in had if t not in now.m['bag']]), (21, []), 'their bag from before')
        self.assertEqual(sorted(os.listdir(folder)), ['growing-0x101.json', 'growing-0x111.json'])

    def test_the_save_says_whose_they_are(self):
        class Items:
            def read_store(self):
                return {'characters': {'0x101': {}, '0x111': {}}, 'playing': '0x111'}

            def character(self, rec):
                return rec['playing'], rec['characters'][rec['playing']]
        bag = gear.Bag.__new__(gear.Bag)
        bag.m = Items()
        with mock.patch.object(gear, 'Bag', return_value=bag):
            self.assertEqual(growing.whose(), '0x111')
        with mock.patch.object(gear, 'Bag', side_effect=OSError('no save')):
            self.assertEqual(growing.whose(), '')

    def test_the_programs_of_a_match_are_told_whose_they_are(self):
        """matchbots.py sets them out, and phantom.py and brainsrun.py, programs of their own, look in the same file."""
        folder, _ = self.for_each()
        import matchbots
        env = {}
        with mock.patch.multiple(matchbots, PEOPLE=['people'], mod_cfg=lambda: {'growing': True}, say=lambda m: None), \
                mock.patch.object(growing, 'whose', return_value='0x111'), mock.patch.object(growing, 'yours', return_value=(0, 1, 'Hunter', set(), 0)):
            matchbots.invite(env, 3, 'pve', lambda i: 0)
        self.assertEqual((env['CB_GROWING'], env['CB_GROWING_OF']), ('1', '0x111'))
        with mock.patch.dict(os.environ, env):
            self.assertTrue(all(growing.carried(name) for name in env['CB_PEOPLE'].split(',')), env['CB_PEOPLE'])

    def test_an_activity_counts_once(self):
        growing.set_out(['Anya'], (0, 1, 'Titan', set(), 0))
        self.assertTrue(growing.came_home(['Anya'], you=(900, 2, 'Titan', set(), 1)))
        self.assertEqual(growing.came_home(['Anya'], you=(900, 2, 'Titan', set(), 1)), [])

    def test_off_and_unknown_and_no_save(self):
        growing.set_out(['Anya'], (0, 1, 'Titan', set(), 0))
        self.assertIsNone(growing.carried('Bex'))
        os.environ['CB_GROWING'] = '0'
        self.assertIsNone(growing.carried('Anya'))
        was, growing.yours = growing.yours, lambda: None
        self.addCleanup(setattr, growing, 'yours', was)
        self.assertEqual((growing.set_out(['Anya']), growing.came_home(['Anya'])), ([], []))


if __name__ == '__main__':
    unittest.main()
