# SPDX-License-Identifier: GPL-2.0-or-later
"""What a Guardian carries, and which of it to wear.

    python gear.py            what your Guardian wears and carries in the running session, and what it would change
    python gear.py wear       ... and does it (local servers only, through the item manager's own equip)
    python gear.py for close  the same for a place: close, medium, long, boss or adds (FITS)

The game's rules, as the local server has them (d1-responder, inventory_ops::equip): nothing above your level, nothing of another class, one exotic weapon
and one exotic piece of armour. A slot that is still locked (a new Guardian's special and heavy) takes a weapon and never shows it, so it is left alone.

What somebody would do is ours:
  - Attack first. What is weaker than the best by no more than TRADE may be worn instead when it is the better gun for the place, or is worn already:
    nobody changes a gun for one point of Attack.
  - An exotic goes where it gains the most over what one has otherwise.
  - Changing a special or heavy weapon costs its ammunition, so it is done with nobody near (calm).

  attack(level, quality)     Attack, Defense and Light of an item as the game works them out (stat-curves.json)
  Piece                      one thing somebody has
  best(pieces, level, ...)   {slot: Piece} to wear
  changes(pieces, ...)       what to put on, in an order in which the game never sees two exotics
  Bag                        your own Guardian's, out of the running session's save
  Dresser                    beside somebody who plays: looks whenever the save has changed, and puts on what is better as soon as it is calm"""
import json
import os
import sys
import threading
import time

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.environ.get('CB_APP_DIR') or os.path.normpath(os.path.join(HERE, '..', '..', '..'))          # (CB_APP_DIR: where the app's tables and tools are, when not here)
WEAPONS, ARMOUR = ('primary', 'special', 'heavy'), ('head', 'arms', 'chest', 'legs', 'class item')
SLOTS = WEAPONS + ARMOUR + ('ghost', 'artifact')
# the game's bucket of each slot (item_manager.BUCKETS), and what a slot weighs in a Guardian's Light, of 50 (d1-responder, rewards::light)
BUCKET = {2: 'primary', 3: 'special', 4: 'heavy', 7: 'head', 8: 'arms', 9: 'chest', 10: 'legs', 11: 'class item', 14: 'ghost', 36: 'artifact'}
WEIGHT = {**dict.fromkeys(WEAPONS, 6), **dict.fromkeys(('head', 'arms', 'chest', 'legs'), 5), **dict.fromkeys(('class item', 'ghost', 'artifact'), 4)}
EXOTIC = 6
CLASSES = ('Titan', 'Hunter', 'Warlock')
TRADE = 0.03            # of the best one's Attack: 6 of 200, 12 of 400
# Which types are for what: close is a corridor, long is a lane; boss: something large that holds still; adds: many small ones.
FITS = {
    'close': ('Hand Cannon', 'Auto Rifle', 'Pulse Rifle', 'Shotgun', 'Sidearm', 'Rocket Launcher'),
    'medium': ('Hand Cannon', 'Auto Rifle', 'Pulse Rifle', 'Scout Rifle', 'Shotgun', 'Fusion Rifle', 'Rocket Launcher', 'Machine Gun'),
    'long': ('Pulse Rifle', 'Scout Rifle', 'Sniper Rifle', 'Machine Gun', 'Rocket Launcher'),
    'boss': ('Scout Rifle', 'Pulse Rifle', 'Hand Cannon', 'Sniper Rifle', 'Rocket Launcher'),
    'adds': ('Auto Rifle', 'Hand Cannon', 'Pulse Rifle', 'Scout Rifle', 'Shotgun', 'Fusion Rifle', 'Machine Gun'),
}
_CURVE = []


def _curve():
    """The points (level, value) Attack, Defense and Light share, and those of quality (tenths of a level)."""
    if not _CURVE:
        with open(os.path.join(REPO, 'ps4', 'fixtures', '56578', 'items', 'stat-curves.json'), encoding='utf-8') as f:
            row = next(c for c in json.load(f)['data'] if c['index'] == 0)
        _CURVE.extend((row['points'], row['quality_points']))
    return _CURVE


def _along(points, x):
    if x <= points[0][0]:
        return points[0][1]
    for (a, va), (b, vb) in zip(points, points[1:]):
        if x < b:
            return va + (x - a) / (b - a) * (vb - va)
    return points[-1][1]


def attack(level, quality=0):
    """The number the game shows on an item of this level: Attack of a weapon, Defense of armour, and its Light. quality: the item's own, in tenths of a level."""
    points, qualities = _curve()
    return int(_along(points, level + _along(qualities, quality)))


class Piece:
    """One thing somebody has. light is its Attack or Defense; needs the level it asks for; cls None: for every class."""
    __slots__ = ('id', 'name', 'slot', 'type', 'tier', 'light', 'needs', 'cls', 'worn', 'at')

    def __init__(self, id, slot, light, name='', type='', tier=3, needs=0, cls=None, worn=False, at=None):
        self.id, self.slot, self.light, self.name, self.type = id, slot, light, name, type
        self.tier, self.needs, self.cls, self.worn, self.at = tier, needs, cls, worn, at

    @property
    def exotic(self):
        return self.tier == EXOTIC

    def __repr__(self):
        return f'{self.name or self.id} ({self.type or self.slot}, {self.light}{", exotic" if self.exotic else ""})'


def why_not(piece, level, cls=None):
    """Why somebody of this level and class cannot wear it; '' when they can."""
    if piece.needs > level:
        return f'level {piece.needs}'
    if piece.cls and cls and piece.cls != cls:
        return f'for a {piece.cls}'
    return ''


def _one(pieces, where, exotic):
    """The one to wear in a slot out of those of it, or None: the strongest, or one nearly as strong that fits the place, or is worn already."""
    some = [p for p in pieces if exotic or not p.exotic]
    if not some:
        return None
    top = max(p.light for p in some)
    near = [p for p in some if p.light >= top * (1 - TRADE)]
    fits = FITS.get(where, ())
    return max(near, key=lambda p: (p.type in fits, p.worn, p.light, p.tier, str(p.id)))


def best(pieces, level, cls=None, where=None, locked=()):
    """{slot: Piece}: what to wear out of `pieces`. locked: slots that are not open yet. where: what it is for (FITS), None: anything."""
    can = {s: [] for s in SLOTS}
    for p in pieces:
        if p.slot in can and p.slot not in locked and not why_not(p, level, cls):
            can[p.slot].append(p)
    out = {}
    for group in (WEAPONS, ARMOUR, ('ghost',), ('artifact',)):
        plain = {s: _one(can[s], where, False) for s in group}
        sets = [plain]
        # Things are only ever changed for others: a slot in use stays in use, and an exotic nothing can take the place of keeps every other one off.
        in_use = {p.slot: p for p in pieces if p.worn and p.slot in group}
        if group in (WEAPONS, ARMOUR) and not any(p.exotic and s in locked for s, p in in_use.items()):
            for s in group:                          # (with the exotic of one slot, and none in the others)
                rare = [p for p in can[s] if p.exotic]
                if rare:
                    sets.append({**plain, s: _one(can[s], where, True) if plain[s] else _one(rare, where, True)})
        sets = [ws for ws in sets if all(ws[s] or not can[s] for s in in_use)] or [plain]
        # The stronger set; of two alike the one that is worn, then the one with the exotic: that is what they are for.
        chosen = max(sets, key=lambda ws: (sum(WEIGHT[s] * p.light for s, p in ws.items() if p), sum(bool(p and p.worn) for p in ws.values()),
                                           any(p and p.exotic for p in ws.values())))
        out.update({s: p for s, p in chosen.items() if p})
    return out


def changes(pieces, level, cls=None, where=None, locked=()):
    """The pieces to put on, one after the other: whatever takes an exotic off comes before the one that puts an exotic on."""
    new = [p for p in best(pieces, level, cls, where, locked).values() if not p.worn]
    return sorted(new, key=lambda p: (p.exotic, SLOTS.index(p.slot)))


def light(worn):
    """A Guardian's Light in {slot: Piece}: the slots' own weights, an empty one counts as nothing."""
    return sum(WEIGHT[s] * p.light for s, p in worn.items() if s in WEIGHT) // sum(WEIGHT.values())


def now_worn(pieces):
    return {p.slot: p for p in pieces if p.worn and p.slot in SLOTS}


def says(pieces, new):
    """One line for each change: what comes off, what goes on, and what it is worth."""
    was = now_worn(pieces)
    out = []
    for p in new:
        old = was.get(p.slot)
        out.append(f'{p.slot}: {p!r}' + (f' for {old!r}, {p.light - old.light:+d}' if old else ', nothing there before'))
    return out


def _needs():
    """{item hash: level it asks for}: the same table the server refuses by (d1-responder, rewards/tables/items.tsv)."""
    path = os.path.join(REPO, 'ps4', 'd1-server', 'crates', 'd1-responder', 'src', 'rewards', 'tables', 'items.tsv')
    with open(path, encoding='utf-8') as f:
        rows = (line.rstrip('\n').split('\t') for line in f if line[:1].isdigit())
        return {int(r[0]): int(r[13]) for r in rows if len(r) > 13}


def same_session():
    """The item manager finds the running session by D1_STAGING, and the bots are told it as D1_RUN_STAGING (d1-native-run.py): so that both mean the same one. Before it is loaded."""
    if os.environ.get('D1_RUN_STAGING'):
        os.environ.setdefault('D1_STAGING', os.environ['D1_RUN_STAGING'])


class Bag:
    """What your own Guardian has in the running session on this PC. Reads its save the way the item manager does and equips through it: the server
    pushes the change to the game, as after an equip on the character screen, and keeps a copy of the save first."""

    def __init__(self, names=True):
        """names: load what the things are called and are, which the item manager may have to fetch the first time. you() needs none of it."""
        same_session()
        sys.path.insert(0, os.path.join(REPO, 'tools', 'item_manager'))
        import item_manager
        self.m = item_manager
        if names and not self.m.ITEMS:
            self.m.ITEMS.update(self.m.load_items())
        os.makedirs(self.m.W(self.m.WORK), exist_ok=True)          # (the page makes it when it starts; here nobody may have opened one)
        self.needs = _needs()
        self._known = {}

    def _level_and_quality(self, instance, element):
        import base64
        import struct
        known = self._known.get(instance)
        if known is None or known[0] != element:
            el = self.m.decode(self.m.ITEM_TAG, base64.b64decode(element), 'item', self.m.ELEMENT_BYTES)
            known = self._known[instance] = element, struct.unpack_from('<i', el, 0x18)[0], struct.unpack_from('<h', el, 0x20)[0]
        return known[1:]

    def read(self):
        """(pieces, level, class, locked slots)"""
        m = self.m
        rec = m.read_store()
        _, who = m.character(rec)
        profile = m.current_profile(rec)
        worn, elements = set(m.equipped(profile)) - {0}, {int(i['soid'], 16): i['element'] for i in who.get('items', [])}
        pieces, locked = [], set()
        for bucket, slot in BUCKET.items():
            first, count, _ = m.BUCKETS[bucket]
            sub = m.PADLOCK_SUBS.get(bucket)
            if sub is not None and profile[m.PADLOCK_COMPLETIONS + sub] != 2:
                locked.add(slot)
            for at in range(first, first + count):
                content, instance, _ = m.entry(profile, at)
                item = m.ITEMS.get(content)
                if content == 0xFFFF or not instance or not item or not item['equippable'] or instance not in elements:
                    continue
                level, quality = self._level_and_quality(instance, elements[instance])
                pieces.append(Piece(instance, slot, attack(level, quality), item['name'], item['type'], item['tier'], self.needs.get(int(item['hash'], 16), 0),
                                    item['cls'] if item['cls'] in CLASSES else None, instance in worn, at))
        return pieces, (who.get('summary') or {}).get('level') or 1, m.guardian_class(profile), locked

    def you(self):
        """(experience, level, class, locked slots, activities finished: {index: times}) of your Guardian: what the save says without looking into the bag."""
        m = self.m
        _, who = m.character(m.read_store())
        profile, summary = m.current_profile(self.m.read_store()), who.get('summary') or {}
        locked = {BUCKET[b] for b, sub in m.PADLOCK_SUBS.items() if profile[m.PADLOCK_COMPLETIONS + sub] != 2}
        done = {str(a): int(c.get('count', 0)) for a, c in (who.get('completions') or {}).items()}
        return int(summary.get('xp') or 0), summary.get('level') or 1, m.guardian_class(profile), locked, done

    def whose(self):
        """Which of your Guardians that is: the save's own number for them."""
        return self.m.character(self.m.read_store())[0]

    def changed(self):
        """Something that is different once the save has been written again; None when there is none."""
        try:
            at = os.stat(self.m.store_file())
        except (OSError, TypeError):
            return None
        return at.st_mtime_ns, at.st_size

    def wear(self, piece):
        """Equip it. True when the game has taken the change; Refused (item_manager's) says why not."""
        return bool(self.m.equip(piece.at).get('delivered', True))


class Dresser:
    """Keeps whoever plays in the best they have. The player says each step how things are (calm, where); the looking and the changing are done beside it,
    for both can take seconds. What was refused is not tried again until the bag has changed."""
    LOOK_S, CALM_S, SOON_S = 2.0, 3.0, 5.0       # s between two looks at the save; s it has to be calm; s to the next change (the server takes one at a time)

    def __init__(self, bag, say=print, clock=time.monotonic):
        self.bag, self.say, self.clock = bag, say, clock
        self.where, self._calm_since, self._seen, self._last, self._next, self._refused = None, None, None, None, 0.0, set()
        self.worn = 0                                              # how many things it has put on

    def now(self, calm, where=None):
        """From the one who plays, each step. calm: alive, nobody near, nothing being done. where: what the next minutes are for (FITS)."""
        if where != self.where:
            self.where, self._seen = where, None                   # (another place may want another gun)
        self._calm_since = (self._calm_since if self._calm_since is not None else self.clock()) if calm else None

    def step(self):
        """One look, and one change at most: the Piece that went on, or None."""
        now = self.clock()
        if self._calm_since is None or now - self._calm_since < self.CALM_S or now < self._next:
            return None
        state = self.bag.changed()
        if state == self._seen:
            return None
        pieces, level, cls, locked = self.bag.read()
        if state != self._last:
            self._refused.clear()
        self._last = state
        new = [p for p in changes(pieces, level, cls, self.where, locked) if p.id not in self._refused]
        if not new:
            self._seen = state
            return None
        first, line = new[0], says(pieces, new[:1])[0]
        self._next = now + self.SOON_S
        try:
            self.bag.wear(first)
        except Exception as e:                                     # (item_manager.Refused: the server would say no, or is still busy with the last one)
            self._refused.add(first.id)
            self.say(f'gear: {line}: not now ({e})')
            return None
        self.worn += 1
        self.say(f'gear: {line}')
        return first

    def beside(self, stop):
        """A thread that does it until `stop` (threading.Event) is set."""
        def run():
            while not stop.wait(self.LOOK_S):
                try:
                    self.step()
                except Exception as e:                             # (the save is being written, or the session is over)
                    self.say(f'gear: could not look ({e})')
                    stop.wait(10 * self.LOOK_S)
        t = threading.Thread(target=run, name='gear', daemon=True)
        t.start()
        return t


def main(args):
    where = args[args.index('for') + 1] if 'for' in args[:-1] else None
    if where and where not in FITS:
        return f'for what? {", ".join(FITS)}'
    bag = Bag()
    pieces, level, cls, locked = bag.read()
    print(f'{cls or "a Guardian"}, level {level}, {light(now_worn(pieces))} Light' + (f'; not open yet: {", ".join(sorted(locked))}' if locked else ''))
    for slot in SLOTS:
        for p in sorted((p for p in pieces if p.slot == slot), key=lambda p: (-p.worn, -p.light)):
            no = why_not(p, level, cls)
            print(f'  {"*" if p.worn else " "} {slot:<10} {p.light:>3}  {p!r}' + (f'  [{no}]' if no else ''))
    new = changes(pieces, level, cls, where, locked)
    print('\n'.join(says(pieces, new)) or 'nothing better in the bag')
    if 'wear' in args:
        for p in new:
            print(f'{p!r}:', 'on' if bag.wear(p) else 'sent, not taken yet')
        after, *_ = bag.read()
        print(f'{light(now_worn(after))} Light')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
