# SPDX-License-Identifier: GPL-2.0-or-later
"""A fireteam that begins when you begin: each of them has a level and a bag of their own, finds things beside you, and wears the best of it (gear.py).

    python growing.py                      who they are, and what they wear
    python growing.py try 1 40             a trial run without the game: a new Guardian and three others, the first campaign's missions and then more

  Growing      one of them: begin(), earn() after an activity, wear() before the next
  Fireteam     all of them, kept beside people.json in a file for each of your Guardians
  set_out      before an activity (matchbots.py, with "growing" in mod.json): who comes along on your side
  carried      what one of them has in their hands and how hard it hits, for whoever dresses them (phantom.py)
  clothed      the armour they wear, for the same
  came_home    after it (brainsrun.py): they get what you got

What they get follows the local server, so that nobody has it better or worse than you: the same tables (d1-responder, rewards/tables) say what drops at a level and
how strong it is, and the same chances apply, each of them rolled for on their own: a weapon and a piece of armour the first time somebody finishes a mission of the
first campaign, engrams after the others and more after a strike, and one now and then from an enemy of their own. Experience is what you got out of the activity:
whoever was with you did the same. Slots that are not open for you yet are not open for them either.

Ours are the numbers under "ours" below, and that somebody you meet later begins at your level. Nothing here reads or writes the game."""
import glob
import json
import os
import random
import sys

import gear

RESPONDER = os.path.join(gear.REPO, 'ps4', 'd1-server', 'crates', 'd1-responder')
TABLES = os.path.join(RESPONDER, 'src', 'rewards', 'tables')
FIXTURES = os.path.join(gear.REPO, 'ps4', 'fixtures', '56578')
BUCKETS = {1498876634: 'primary', 2465295065: 'special', 953998645: 'heavy', 3448274439: 'head', 3551918588: 'arms', 14239492: 'chest', 20886954: 'legs',
           1585787867: 'class item'}
DROPS = tuple(BUCKETS.values())                          # what an engram can be for (rewards::loot)
COMMON, UNCOMMON, RARE, LEGENDARY, EXOTIC = 2, 3, 4, 5, 6
# As the server has them (rewards::loot, rewards::placeholders, rewards::light; tests/test_crucible_bots_growing.py compares them)
LOW_LEVEL_MAX, LOW_LEVEL_CHANCE, CHANCES = 15, 400, ((RARE, 400), (LEGENDARY, 100), (EXOTIC, 10))        # of a thousand
LIGHT_CAP, DECODE_CAP, SPREAD, SLOW_ZONE, SLOW_ZONE_UP = 400, {RARE: 365, LEGENDARY: 390, EXOTIC: 400}, 4, 15, 500
STRIKES, STRIKE_ENGRAMS, STRIKE_LEGENDARY = (4110605575, 2374845592, 2889152536, 344644403, 575572995, 4164571395), (2, 5), 3       # activity types; how many engrams a strike leaves
KILLS, LOW_KILLS, OF_KILLS = ((LEGENDARY, 2), (RARE, 44)), ((UNCOMMON, 46),), 2046                    # what so many killed enemies leave (rewards::enemy_drops, D1_ENEMY_DROPS)
# ours
KEEP = 10                       # of a slot, the one that is worn among them: as many as the game has room for
TOP_LEVEL = 40
PLAIN = 1.5                     # nothing plain is so much stronger than what the level gives, as long as there is something else (the tables have a rifle of 25 for level 1)
SHOP_BELOW = 0.6                # what is weaker than this part of what a plain one of their level has, they replace at the vendors, as you would, ...
SHOP_AFTER = 3                  # ... but nothing so few levels old: from level 1 to 2 the number doubles, and they would come out of the first mission all in new things beside you


class Item:
    __slots__ = ('hash', 'tier', 'slot', 'kind', 'cls', 'low', 'high', 'needs')

    def __init__(self, f):
        self.hash, self.tier, self.slot = int(f[0]), int(f[1]), BUCKETS.get(int(f[2]))
        self.kind, self.cls, self.low, self.high, self.needs = int(f[3]), int(f[4]), int(f[10]), int(f[11]), int(f[13])

    def fits(self, cls):
        return self.cls in (3, cls)


_READ = {}


def _rows(name):
    with open(os.path.join(TABLES, name), encoding='utf-8') as f:
        return [line.rstrip('\n').split('\t') for line in f if line[:1].isdigit()]


def items():
    """{hash: Item}: every weapon and piece of armour that can be worn."""
    if 'items' not in _READ:
        _READ['items'] = {int(f[0]): Item(f) for f in _rows('items.tsv') if len(f) > 13 and int(f[2]) in BUCKETS and f[6] == '1' and f[5] == '1' and f[3] in ('2', '3')}
    return _READ['items']


def bands():
    """{hash: [(from level, least, most, by strikes)]}: what drops at which level, and how strong."""
    if 'bands' not in _READ:
        _READ['bands'] = {int(h): [(int(a), int(b), int(c), d != '0') for a, b, c, d in (x.split(':') for x in some.split(','))]
                          for h, some in _rows('drop_bands.tsv')}
    return _READ['bands']


def steps():
    """The experience each level takes, from the first on (the game's character_level)."""
    if 'steps' not in _READ:
        _READ['steps'] = next([int(n) for n in f[4].split(',')] for f in _rows('progressions.tsv') if f[1] == 'character_level')
    return _READ['steps']


def missions():
    """{activity index: (mission, what its first clear gives: the weapon and the armour of each class, or nothing for a roll)} (rewards::mission_gear)"""
    if 'missions' not in _READ:
        with open(os.path.join(FIXTURES, 'progression', 'mission-gear.tsv'), encoding='utf-8') as f:
            rows = [line.rstrip('\n').split('\t') for line in f if line[:1].isdigit()]
        _READ['missions'] = {int(a): (r[3], tuple(int(h, 16) for h in r[1].split() if h != 'roll')) for r in rows for a in r[0].split(',')}
    return _READ['missions']


def strikes():
    """The activity indices of the strikes."""
    if 'strikes' not in _READ:
        with open(os.path.join(RESPONDER, 'data', 'social', 'activities.tsv'), encoding='utf-8') as f:
            rows = [line.split('\t') for line in f if line[:1].isdigit()]
        _READ['strikes'] = {int(r[0]) for r in rows if int(r[4]) in STRIKES}
    return _READ['strikes']


def level_of(xp):
    """The level somebody with this experience has, up to TOP_LEVEL."""
    level = 0
    for step in steps():
        if xp < step:
            break
        xp, level = xp - step, level + 1
    return max(1, min(TOP_LEVEL, level))


KHVOSTOV = 481987224            # the rifle of the first mission


def kit(cls):
    """What a new Guardian of this class has: [item hash], the armour the server's kit gives at creation (starting-kit-retail.tsv: seen for a Warlock, inferred there for the others),
    and the first mission's rifle. Known: what the pieces are."""
    if ('kit', cls) not in _READ:
        with open(os.path.join(FIXTURES, 'items', 'item-content-index.tsv'), encoding='utf-8') as f:
            hashes = {int(r[1]): int(r[0], 16) for r in (line.split('\t') for line in f if line.startswith('0x'))}
        with open(os.path.join(FIXTURES, 'characters', 'starting-kit-retail.tsv'), encoding='utf-8') as f:
            row = next(line.split('\t')[1] for line in f if line.startswith(f'{cls}\t'))
        some = [hashes[int(x.split(':')[1])] for x in row.strip().split(',')]
        _READ['kit', cls] = [KHVOSTOV] + [h for h in some if h in items() and items()[h].slot in gear.ARMOUR]
    return _READ['kit', cls]


def xp_for(level):
    """The least experience of a level."""
    return sum(steps()[:level])


def band_pool(tier, slot, cls, level):
    """What a Common, Uncommon or Rare one for `slot` can be at `level`: the highest band the level reaches (rewards::engrams::band_pool)."""
    if (tier, slot, cls) not in _READ:
        of = ((h, items().get(h), some) for h, some in bands().items())
        _READ[tier, slot, cls] = [(h, b) for h, i, some in of if i and i.tier == tier and i.slot == slot and i.fits(cls) for b in some]
    rows = _READ[tier, slot, cls]
    for strikes in (True, False):
        reached = [b[0] for _, b in rows if b[3] == strikes and b[0] <= level]
        if reached:
            return sorted(h for h, b in rows if b[3] == strikes and b[0] == max(reached))
    lowest = min(((b[0], b[3]) for _, b in rows), default=None)
    return sorted(h for h, b in rows if (b[0], b[3]) == lowest)


def full_pool(tier, slot, cls):
    """What a Legendary or an Exotic one can be: those that reach the highest Light (rewards::engrams::candidate_pool without the guide's lists)."""
    return sorted(i.hash for i in items().values() if i.tier == tier and i.slot == slot and i.fits(cls) and i.high >= LIGHT_CAP)


def band_light(hash_, light, level):
    """`light` held to what the item drops with at `level`; None when nothing says."""
    some = [b for b in bands().get(hash_, ()) if b[0] <= level and b[2] > 0]
    if not some:
        return None
    _, least, most, _ = max(some, key=lambda b: (b[3], b[0]))
    return max(min(least, most), min(most, light))


def drop_light(rng, basis, tier, item):
    """The Light of a Rare, Legendary or Exotic drop for somebody whose best gear gives `basis` (rewards::light::roll_drop_light)."""
    cap = min(LIGHT_CAP, DECODE_CAP[tier], item.high or LIGHT_CAP)
    if cap <= item.low:
        return item.low
    base = max(min(basis, cap), item.low)
    if base >= cap:
        return cap
    up = min(base + SPREAD, cap)
    if base + SLOW_ZONE >= cap:
        return rng.randint(base + 1, up) if rng.randrange(1000) < SLOW_ZONE_UP else base
    return rng.randint(base, up)


def piece(thing, worn=()):
    """A thing of a bag as gear.py takes it."""
    i = items()[thing['item']]
    return gear.Piece(thing['id'], i.slot, thing['light'], f'{i.hash:08X}', '', i.tier, i.needs, None if i.cls == 3 else gear.CLASSES[i.cls], thing['id'] in worn)


class Growing:
    """Somebody who gets better by playing. m is all there is to keep."""

    def __init__(self, name, cls, m=None):
        self.name, self.cls, self.m = name, cls, m or {'xp': 0, 'next': 1, 'bag': [], 'worn': [], 'done': 0}

    @property
    def level(self):
        return level_of(self.m['xp'])

    def rng(self):
        return random.Random(f"growing:{self.name}:{self.m['done']}:{self.m['next']}")

    def begin(self, level=1, locked=()):
        """What somebody of this level has who has only just come: at level 1 what you were made with yourself (kit), later a plain one of what drops there for each slot that is open."""
        self.m['xp'] = xp_for(level)
        rng = self.rng()
        for hash_ in kit(self.cls) if level == 1 else ():
            self._keep(hash_, gear.attack(1))
        for slot in DROPS if level > 1 else ():
            if slot not in locked:
                self._plain(slot, rng)
        self.wear(locked=locked)
        return self

    def _plain(self, slot, rng):
        """A plain one for a slot, of what there is at their level; None when nothing is that low."""
        pool = [h for t in (COMMON, UNCOMMON) for h in band_pool(t, slot, self.cls, self.level) if items()[h].needs <= self.level]
        if not pool:
            return None
        usual = gear.attack(self.level)
        light = {h: band_light(h, usual, self.level) or usual for h in pool}
        hash_ = rng.choice([h for h in pool if light[h] <= PLAIN * usual] or pool)
        return self._keep(hash_, light[hash_])

    def shop(self, rng, locked=(), outgrown=True):
        """What the vendors are for: a plain one for every open slot that has nothing, or (outgrown) only what they have long outgrown."""
        best = {}
        for p in self.pieces():
            best[p.slot] = max(best.get(p.slot, 0), p.light)
        old = min(SHOP_BELOW * gear.attack(self.level), gear.attack(max(0, self.level - SHOP_AFTER))) if outgrown else 1
        return [t for t in (self._plain(s, rng) for s in DROPS if s not in locked and best.get(s, 0) < old) if t]

    def _keep(self, hash_, light):
        thing = {'id': self.m['next'], 'item': hash_, 'light': light}
        self.m['next'] += 1
        self.m['bag'].append(thing)
        slot = items()[hash_].slot
        same = [t for t in self.m['bag'] if items()[t['item']].slot == slot]
        if len(same) > KEEP:                              # (no room: the weakest that nobody wears goes, whatever it was)
            self.m['bag'].remove(min((t for t in same if t['id'] not in self.m['worn']), key=lambda t: (t['light'], items()[t['item']].tier, t['id'])))
        return thing

    def pieces(self):
        return [piece(t, self.m['worn']) for t in self.m['bag']]

    def wearing(self):
        return gear.now_worn(self.pieces())

    @property
    def light(self):
        return gear.light(self.wearing())

    def best_light(self):
        """The highest Light they could have: what the Light of new things is reckoned from (rewards::light::basis_for)."""
        return gear.light({s: max((p for p in self.pieces() if p.slot == s), key=lambda p: p.light) for s in {p.slot for p in self.pieces()}})

    def _engram(self, rng, tier):
        """One engram and what comes out of it: [thing], or nothing where there is nothing for their level."""
        slot = rng.choice(DROPS)
        pool = band_pool(tier, slot, self.cls, self.level) if tier <= RARE else full_pool(tier, slot, self.cls)
        pool = [h for h in pool if items()[h].needs <= self.level or tier <= RARE]
        if not pool:
            return []
        hash_ = rng.choice(pool)
        light = drop_light(rng, self.best_light(), tier, items()[hash_]) if tier >= RARE else gear.attack(self.level)
        if tier <= RARE:
            light = band_light(hash_, max(light, gear.attack(self.level)), self.level) or light
        return [self._keep(hash_, light)]

    def _mission(self, rng, name, given):
        """A mission of the first campaign, finished for the first time: a weapon and a piece of armour."""
        self.m.setdefault('missions', []).append(name)
        if given:
            hashes = given[0], given[1 + self.cls]
        else:
            tier, hashes = COMMON if self.level < LOW_LEVEL_MAX else UNCOMMON, []
            for slots in (('primary', 'special'), ('head', 'arms', 'chest', 'legs')):
                pools = [p for p in (band_pool(tier, s, self.cls, self.level) for s in slots) if p]
                hashes += [rng.choice(rng.choice(pools))] if pools else []
        usual = gear.attack(self.level)
        return [self._keep(h, band_light(h, usual, self.level) or usual) for h in hashes if h in items()]

    def find(self, rng, what=None):
        """What an activity leaves for them besides experience: [thing]. what: its index (missions, strikes); None: nobody knows."""
        name, given = missions().get(what, (None, ()))
        if name and name not in self.m.get('missions', ()):
            return self._mission(rng, name, given)
        rolls = ((UNCOMMON, LOW_LEVEL_CHANCE),) if self.level <= LOW_LEVEL_MAX else CHANCES
        if what in strikes():
            certain = rng.randint(*STRIKE_ENGRAMS)
            rolls = [one for tier, chance in rolls for one in ([(tier, 1000)] * certain if tier <= RARE else [(tier, chance)] * (STRIKE_LEGENDARY if tier == LEGENDARY else 1))]
        return [t for tier, chance in rolls if rng.randrange(1000) < chance for t in self._engram(rng, tier)]

    def loot(self, rng, kills):
        """What `kills` enemies of their own left: [thing]."""
        out = []
        for _ in range(kills):
            n = rng.randrange(OF_KILLS)
            for tier, count in LOW_KILLS if self.level <= LOW_LEVEL_MAX else KILLS:
                if 0 <= n < count:
                    out += self._engram(rng, tier)
                n -= count
        return out

    def earn(self, xp, locked=(), where=None, finished=True, did=(None,), kills=0):
        """After an activity: `xp` more, what they found (and bought, with a new level), and what of it they put on. (new things, [line])
        finished: False when it was left before its end; then there is nothing at its end to find. did: what was finished, by index. kills: enemies they got themselves."""
        before = self.level
        self.m['xp'] += max(0, int(xp))
        self.m['done'] += 1
        rng = self.rng()
        found, said = [t for what in did for t in self.find(rng, what)] if finished else [], []
        found += self.loot(rng, kills)
        if self.level > before:
            said, found = [f'level {self.level}'], found + self.shop(rng, locked)
        return found, said + self.wear(where, locked)

    def wear(self, where=None, locked=()):
        """Put on the best they have for `where` (gear.FITS); what they changed, one line each."""
        pieces = self.pieces()
        new = gear.changes(pieces, self.level, gear.CLASSES[self.cls], where, locked)
        said, slots = gear.says(pieces, new), {p.slot for p in new}
        self.m['worn'] = [p.id for p in pieces if p.worn and p.slot not in slots] + [p.id for p in new]
        return said

    def guns(self):
        """((item hash, Attack) or None for primary, special, heavy)"""
        worn, of = self.wearing(), {t['id']: t for t in self.m['bag']}
        return tuple((of[worn[s].id]['item'], worn[s].light) if s in worn else None for s in gear.WEAPONS)

    def __str__(self):
        return f"{self.name}, {gear.CLASSES[self.cls]}, level {self.level}, {self.light} Light, {len(self.m['bag'])} things"


class Fireteam:
    """Those who grow with you. path None: nothing is kept."""

    def __init__(self, path=None):
        self.path, self.of, self.you = path, {}, None              # (you: your experience and activities finished when you set out)
        try:
            with open(path, encoding='utf-8') as f:
                kept = json.load(f)
            self.of, self.you = {n: Growing(n, m.pop('cls'), m) for n, m in kept['people'].items()}, kept.get('you')
        except (OSError, TypeError, ValueError, KeyError):
            pass

    def join(self, name, cls, your_level=1, locked=()):
        """Somebody who comes along; at your level when they are new, and never left far behind for having been away: they have been to the vendors since."""
        who = self.of.get(name)
        if who is None:
            who = self.of[name] = Growing(name, cls).begin(your_level, locked)
            return who
        if who.level < your_level:
            who.m['xp'] = xp_for(your_level)
            who.shop(who.rng(), locked)
        who.shop(who.rng(), locked, outgrown=False)                # (a slot may have opened since, by what you picked up: with nothing for it they would carry yours)
        who.wear(locked=locked)
        return who

    def after(self, names, xp, locked=(), where=None, finished=True, did=(None,), kills=None):
        """An activity is over: {name: (found, said)} for those of `names` who were there. kills: {name: enemies they got themselves}"""
        out = {n: self.of[n].earn(xp, locked, where, finished, did, (kills or {}).get(n, 0)) for n in names if n in self.of}
        self.save()
        return out

    def save(self):
        if self.path:
            os.makedirs(os.path.dirname(self.path) or '.', exist_ok=True)
            with open(self.path + '.new', 'w', encoding='utf-8') as f:
                json.dump({'version': 1, 'you': self.you, 'people': {n: {'cls': g.cls, **g.m} for n, g in self.of.items()}}, f, indent=1)
            os.replace(self.path + '.new', self.path)


def home():
    """Beside people.json, which says who they are: a file for each of your Guardians (CB_GROWING_OF, from matchbots.py), as who came to level 40 with one begins again with the next.
    CB_GROWING_FILE: another file, for a test or a trial."""
    if os.environ.get('CB_GROWING_FILE'):
        return os.environ['CB_GROWING_FILE']
    import people
    whose = os.environ.get('CB_GROWING_OF', '')
    return os.path.join(os.path.dirname(people.home()), f'growing-{whose}.json' if whose else 'growing.json')


def whose():
    """Which of your Guardians plays; '' when the save does not say."""
    try:
        return gear.Bag(names=False).whose()
    except Exception:                                          # (yours() says why)
        return ''


def who_knows_you(level):
    """The Fireteam of your Guardian, who is at `level`. Nobody in it is ever above you: where somebody is, they knew another one, made in the same place before, and that file is
    set aside. growing.json was for the whole PC: it goes to the first of your Guardians it fits."""
    mine = home()
    shared = os.path.join(os.path.dirname(mine), 'growing.json')
    fits = lambda path: all(who.level <= level for who in Fireteam(path).of.values())
    if os.path.exists(mine):
        if not fits(mine):
            os.replace(mine, mine + '.before')
    elif not os.environ.get('CB_GROWING_FILE') and os.path.exists(shared) and fits(shared):
        os.replace(shared, mine)
    return Fireteam(mine)


def yours():
    """(experience, level, class, locked slots, activities finished: {index: times}) of your own Guardian on this PC's servers; None when there is no save to read."""
    try:
        return gear.Bag(names=False).you()
    except Exception as e:                                     # (the item manager says no in its own words; nobody grows, and the match goes on)
        print(f'growing: your save cannot be read ({e})')
        return None


def set_out(names, you=None):
    """You start something with `names` beside you: [line]. Who is new begins now, as a Guardian of your class: that is what a bot is in the game."""
    you = you or yours()
    if you is None:
        return []
    xp, level, cls, locked, done = you
    team = who_knows_you(level)
    for name in names:
        team.join(name, gear.CLASSES.index(cls) if cls in gear.CLASSES else 0, level, locked)
    team.you = [xp, done]
    team.save()
    return [str(team.of[n]) for n in names]


def _with_you(name):
    """Somebody who grows with you; None for everybody else, and while it is off (CB_GROWING)."""
    return Fireteam(home()).of.get(name) if os.environ.get('CB_GROWING') == '1' else None


def clothed(name, cls):
    """The armour of somebody who grows with you as a look (looks.py), with no shader: nobody finds one; None for everybody else, for a body of another class than their
    things are for, and as long as they have not something for each place, which a body needs. (How much it holds off is not told to the game: nobody has read where.)"""
    who = _with_you(name)
    if who is None or who.cls != cls:
        return None
    worn, of = who.wearing(), {t['id']: t['item'] for t in who.m['bag']}
    return (tuple(of[worn[s].id] for s in gear.ARMOUR), None) if all(s in worn for s in gear.ARMOUR) else None


def carried(name):
    """[(item hash, Attack)] of somebody who grows with you; None for everybody else, and while it is off (CB_GROWING)."""
    who = _with_you(name)
    return None if who is None else [g for g in who.guns() if g]          # (an empty list: no slot of theirs is open yet, and they carry what you carry)


def finished_since(was, done):
    """[index] of the activities finished between two looks at the save; [None] when only their number is known (an older file)."""
    if isinstance(was, dict) and isinstance(done, dict):
        return sorted(int(k) for k, n in done.items() if n > was.get(k, 0))
    many = lambda d: sum(d.values()) if isinstance(d, dict) else d
    return [None] if many(done) > many(was) else []


def came_home(names, match=False, you=None, kills=None):
    """It is over: `names` get the experience you got since set_out, and may have found something if it was played to its end: [line].
    match: a Crucible match, which the save does not count among the activities you finished. kills: {name: enemies they got themselves}"""
    team, you = Fireteam(home()), you or yours()
    if you is None or not team.you:
        return []
    xp, _, _, locked, done = you
    gained, did = xp - team.you[0], [None] if match else finished_since(team.you[1], done)
    team.you = None                                            # (counted once)
    if gained <= 0 and not did:
        team.save()
        return []
    return [f'{n}: ' + ('; '.join(said) or f'nothing better, {team.of[n].light} Light') for n, (_, said) in
            team.after(names, max(0, gained), locked, None, bool(did), did, kills).items()]


def campaign():
    """[(activity index, name, experience of its first clear)] of the first campaign as a new Guardian plays it: A Guardian Rises, then the missions that give something
    (activity-rewards.tsv, what this server pays; enemies come on top of it)."""
    with open(os.path.join(FIXTURES, 'progression', 'activity-rewards.tsv'), encoding='utf-8') as f:
        rows = {int(r[0]): r for r in (line.split('\t') for line in f if line[:1].isdigit())}
    seen, out = {'A Guardian Rises'}, [(164, 'A Guardian Rises', int(rows[164][3].rstrip('=')))]
    for index, (name, _) in sorted(missions().items()):
        if name not in seen and index in rows:
            seen.add(name)
            out.append((index, name, int(rows[index][3].split('/')[0].rstrip('!'))))
    return out


def main(args):
    if args[:1] == ['try']:
        first, last = (int(n) for n in args[1:3]) if len(args) > 2 else (1, 40)
        team, xp, n, way = Fireteam(), xp_for(first), 0, campaign() if first == 1 else []
        for k, name in enumerate(('Anya', 'Bex', 'Corin')):
            team.join(name, k, first)
        print('\n'.join(map(str, team.of.values())))
        while level_of(xp) < last and n < 500:
            what, title, gets = way[n] if n < len(way) else (None, 'another one', 3500)          # (ours: about what a story mission gives)
            n, gets = n + 1, gets + 1000                                                        # (ours: 50 enemies, D1_KILL_XP=20 each)
            xp += gets
            for name, (_, said) in team.after(team.of, gets, did=(what,), kills=dict.fromkeys(team.of, 25)).items():
                if said and (last <= 10 or level_of(xp) % 5 == 0):
                    print(f'  {n}. {title}, {name}: ' + '; '.join(said))
        print(f'after {n} activities, you level {level_of(xp)}:')
        print('\n'.join(map(str, team.of.values())))
        return 0
    files = [os.environ['CB_GROWING_FILE']] if os.environ.get('CB_GROWING_FILE') else sorted(glob.glob(os.path.join(os.path.dirname(home()), 'growing*.json')))
    for path in files:
        print(os.path.basename(path))
        for who in Fireteam(path).of.values():
            print(who)
            for slot, p in who.wearing().items():
                print(f'    {slot:<10} {p!r}')
    if not files:
        print('nobody yet')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
