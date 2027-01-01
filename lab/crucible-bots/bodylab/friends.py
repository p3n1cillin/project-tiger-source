# SPDX-License-Identifier: GPL-2.0-or-later
"""Your friends list: a few of the bots are in the game's own roster, on or off, doing something, and come when you invite them.

    python friends.py                    who they are, and what they do as far as the running session knows
    python friends.py come NAME          as if you had invited NAME and they had said yes
    python friends.py leave NAME | all   out of your fireteam

matchbots.py runs this beside the matches ("friends": true in mod.json, with `people`). It decides, and the local server tells the game: d1-responder with
D1_BOT_FRIENDS=<file> (its bot_friends.rs) shows whom the file lists, and writes beside it whom you invited. There is no other way in here: without
that setting in the live session's server.env nothing happens, and the server refuses it unless it is on this PC with one player. So these people exist nowhere else.

  Friends   who is on, what they do, and whether they come: no files, no clock of its own (tests/test_crucible_bots_friends.py)
  Keeper    the two files, once a second
  Orbit     your fireteam in the game's own roster while you are in orbit ("friends_in_orbit" in mod.json, off: it changes the running game)

When they come and when they say no depends on who they are, how well you two know each other (people.json), what they are doing, and how long they are still on.
The numbers are ours, not measurements of players."""
import json
import math
import os
import random
import sys
import threading
import time

import people

ORBIT = None
# What somebody does: how long it takes (minutes), and whether they finish it before they come to you.
DOING = {'social': ((3, 9), False), 'patrol': ((12, 35), False), 'story': ((8, 18), True), 'strike': ((14, 26), True), 'arena': ((20, 40), True),
         'crucible': ((9, 14), True), 'raid': ((45, 110), True)}
# What each kind likes, by how often (not by how long: a raid takes as long as seven matches).
LIKES = {'grinder': {'social': 3, 'patrol': 6, 'strike': 6, 'crucible': 2, 'story': 1, 'arena': 1},
         'sherpa': {'social': 2, 'patrol': 2, 'strike': 4, 'crucible': 1, 'arena': 1, 'raid': 1},
         'sweat': {'social': 1, 'patrol': 1, 'crucible': 9, 'raid': 0.3},
         'casual': {'social': 4, 'patrol': 5, 'strike': 2, 'crucible': 3, 'story': 2}}
MODES = {'sweat': ('Trials of Osiris', 'Skirmish', 'Elimination', 'Control', 'Clash', 'Salvage'), None: ('Control', 'Clash', 'Rumble', 'Mayhem Clash', 'Skirmish')}
TRIALS_DAYS = (4, 5, 6, 0)       # Friday to Monday
ORBIT_MIN = (1, 4)               # between two things
# How gladly they come, as long as you hardly know each other.
GLAD = {'grinder': 0.85, 'sherpa': 0.90, 'casual': 0.70, 'sweat': 0.50}
SAID_NO_S = 600                  # for so long after a no the next one is likely as well
MOST = 5                         # beside you
LEVEL = {'grinder': (34, 40), 'sherpa': (40, 40), 'sweat': (40, 40), 'casual': (22, 40)}
LIGHT = {'grinder': (310, 380), 'sherpa': (360, 400), 'sweat': (370, 400), 'casual': (180, 335)}


def activities():
    """{kind: [(index, name)]} of what friends can be doing, out of the game's own activities (session.world_table)."""
    import session
    out = {k: [] for k in DOING}
    seen = set()
    for index, _, name, type_, world in session.world_table():
        kind = 'social' if 'SOCIAL' in type_ else session.kind_of_type(type_)
        if kind not in out or not name or name == '-' or 'CINEMATIC' in type_ or (kind == 'crucible') != (world == '-'):
            continue                     # (a playlist has no world of its own, and a map is none)
        if (kind, name) not in seen:
            seen.add((kind, name))
            out[kind].append((index, name))
    return out


def emblems():
    """The content indices of the emblems the vendors of the Tower have (bucket 0x19), or []."""
    import session
    try:
        with open(os.path.join(session.app_dir(), 'ps4', 'fixtures', '56578', 'vendor', 'vendor-sales.tsv'), encoding='utf-8') as f:
            rows = [line.split('\t') for line in f if line[:1].isdigit()]
        return sorted({int(r[3]) for r in rows if r[4] == '0x19'})
    except (OSError, ValueError, IndexError):
        return []


class Friend:
    def __init__(self, person, emblem_list):
        self.p = person
        # what never changes comes from the name, like the character (people.character)
        rng = random.Random(f'friend:{person.name}')
        self.late_s = rng.randrange(3600)                     # nobody comes on at the full hour
        self.level, self.light = rng.randint(*LEVEL[person.kind]), rng.randint(*LIGHT[person.kind])
        if self.level < 40:
            self.light = min(self.light, 5 * self.level)      # (a Guardian who is not there yet has no better gear)
        self.emblem = rng.choice(emblem_list) if emblem_list else None
        self.online, self.kind, self.index, self.name, self.till = False, ORBIT, None, 'in orbit', 0.0
        self.no_t = -math.inf

    def on_at(self, now):
        return self.p.on_at(time.localtime(now - self.late_s).tm_hour)

    def left_s(self, now):
        """How long they are still on, by their hours."""
        for h in range(1, 25):
            if not self.p.on_at(time.localtime(now - self.late_s + 3600 * h).tm_hour):
                t = time.localtime(now - self.late_s)
                return 3600.0 * h - (t.tm_min * 60 + t.tm_sec)
        return 24 * 3600.0


class Friends:
    """Times are the caller's clock (time.time())."""

    def __init__(self, persons, rng=None, what=None, emblem_list=()):
        self.rng = rng or random.Random()
        self.what = what if what is not None else activities()
        self.all = {p.name: Friend(p, list(emblem_list)) for p in persons}
        self.coming = {}                 # name: when they get there
        self.team = {}                   # name: until when they stay (in the order they came)
        self.there = {}                  # of them, those the server has in your session, and the number of the bot whose ids they have
        self.with_you = None             # (names, activity index): whom you play with just now
        self.started = False

    # -- what they do when you are not with them --
    def _begin(self, f, now, kind):
        f.kind = kind if kind and self.what.get(kind) else ORBIT
        if f.kind is ORBIT:
            f.index, f.name, f.till = None, 'in orbit', now + 60 * self.rng.uniform(*ORBIT_MIN)
            return
        rows = self.what[f.kind]
        if f.kind == 'crucible':
            likes = MODES.get(f.p.kind, MODES[None])
            if time.localtime(now).tm_wday not in TRIALS_DAYS:
                likes = [m for m in likes if m != 'Trials of Osiris']
            rows = [r for r in rows if r[1] in likes] or rows
        elif f.kind == 'social':
            rows = [r for r in rows if r[1] == 'Tower'] or rows
        f.index, f.name = self.rng.choice(rows)
        f.till = now + 60 * self.rng.uniform(*DOING[f.kind][0])

    def _next(self, f, now):
        if f.kind is not ORBIT and self.rng.random() < 0.7:
            return self._begin(f, now, ORBIT)
        likes = {k: w for k, w in LIKES[f.p.kind].items() if self.what.get(k)}
        if f.left_s(now) < 3600:
            likes.pop('raid', None)
        self._begin(f, now, self.rng.choices(list(likes), list(likes.values()))[0] if likes else ORBIT)

    # -- your invitation --
    def chance(self, name, now):
        """How likely they are to come: (0 to 1, why not if not)."""
        f = self.all[name]
        bond = f.p.bond
        p = GLAD[f.p.kind] + (1.0 - GLAD[f.p.kind]) * bond
        why = 'busy'
        if f.kind == 'raid' or f.name == 'Trials of Osiris':
            p, why = p * (0.2 + 0.5 * bond), f'in the middle of {f.name}'
        elif f.kind in ('crucible', 'strike', 'arena'):
            p, why = p * 0.85, f'busy with {f.name}'
        if f.left_s(now) < 20 * 60:
            p, why = p * (0.3 + 0.5 * bond), 'just leaving'
        if now - f.no_t < SAID_NO_S:
            p *= 0.35
        return max(0.03, min(0.98, p)), why

    def invited(self, name, now):
        """You invited them: (when they answer, whether they come, why not). None: they are no friend, off, or with you already."""
        f = self.all.get(name)
        if f is None or not f.online or name in self.team or name in self.coming:
            return None
        if len(self.team) + len(self.coming) >= MOST:
            return now + 2, False, 'your fireteam is full'
        p, why = self.chance(name, now)
        # they have to see it, and then get rid of what they are doing
        wait = max(3.0, min(45.0, self.rng.lognormvariate(math.log(10.0 - 4.0 * f.p.bond), 0.5)))
        if self.rng.random() >= p:
            f.no_t = now
            return now + wait, False, why
        if f.kind and DOING[f.kind][1]:
            wait += min(max(0.0, f.till - now), self.rng.uniform(15.0, 120.0))
        self.come(name, now, now + wait)
        return now + wait, True, ''

    def come(self, name, now, at=None):
        if name in self.all and name not in self.team:
            self.coming[name] = now if at is None else at

    def leave(self, name, now):
        """They go, whoever wanted it."""
        self.coming.pop(name, None)
        self.there.pop(name, None)
        if self.team.pop(name, None) is not None:
            self._begin(self.all[name], now, ORBIT)
            return True
        return False

    def _evening(self, f, now):
        """Until when somebody who comes stays: their hours, longer for you, and not for two minutes."""
        stay = f.left_s(now) + 60 * self.rng.uniform(10, 30 + 60 * f.p.bond)
        return now + max(45 * 60 * self.rng.uniform(1.0, 1.6), min(stay, 5 * 3600.0 * self.rng.uniform(0.8, 1.1)))

    # -- once a second --
    def step(self, now, playing=False):
        """[what happened, in words]. `playing`: you are in an activity, out of which nobody leaves."""
        said = []
        for name, f in self.all.items():
            here = name in self.team or name in self.coming or bool(self.with_you and name in self.with_you[0])
            online = here or f.on_at(now)
            if online != f.online:
                f.online = online
                if online:
                    self._next(f, now)
                    if not self.started:         # they were at it before you came
                        f.till = now + (f.till - now) * self.rng.random()
                if self.started:
                    said.append(f'{name} is {"on" if online else "off"}')
            elif online and not here and now >= f.till:
                self._next(f, now)
        self.started = True
        for name in [n for n, at in self.coming.items() if now >= at]:
            del self.coming[name]
            self.team[name] = self._evening(self.all[name], now)
            said.append(f'{name} comes to you')
        if not playing:
            for name in [n for n, till in self.team.items() if now >= till]:
                self.leave(name, now)
                said.append(f'{name} has had enough for today, and leaves')
        return said

    def fireteam(self):
        """Who came along: names, the first one first."""
        return [n for n in self.team if n in self.there]

    def listed(self, run):
        """What the server is to show (d1-responder's bot_friends.rs says what is what)."""
        out = []
        for name, f in self.all.items():
            index = self.with_you[1] if self.with_you and name in self.with_you[0] else f.index
            out.append({'name': name, 'online': f.online, 'activity': index if f.online else None, 'level': f.level, 'light': f.light, 'emblem': f.emblem})
        return {'version': 1, 'run': run, 'friends': out, 'fireteam': list(self.team)}


HEARTBEAT_S = 30                 # the server takes a file of two minutes for left behind
OLD_S = 120                      # an invitation from before that is not answered any more


class Keeper:
    """Between the server's files and Friends. One thread calls step(); the others ask fireteam() and say who plays with you (playing())."""

    def __init__(self, make, say, rng=None, wish=None):
        self.make, self.say, self.rng, self.wish = make, say, rng, wish          # make(): Friends, for each new server
        self.lock = threading.RLock()
        self.file = self.run = self.friends = None
        self.lines = 0
        self.wrote, self.wrote_t = None, -math.inf
        self.busy = False
        self.answers = []                                                         # (when, name, yes, why)

    def use(self, file):
        """The file the live session's server reads (None: it has none)."""
        with self.lock:
            if file != self.file:
                self.file, self.run, self.friends, self.lines = file, None, None, 0

    def _asked(self):
        """The server's new lines."""
        try:
            with open(os.path.join(os.path.dirname(self.file), 'friends-asked.jsonl'), encoding='utf-8') as f:
                whole = f.read()
        except OSError:
            return []
        out = []
        for line in whole[:whole.rfind('\n') + 1].splitlines():
            try:
                row = json.loads(line)
                out.append(row if isinstance(row, dict) else {})
            except ValueError:
                out.append({})
        run = next((r.get('run') for r in out if r.get('what') == 'started'), None)
        if run != self.run:                                                       # another server
            self.run, self.lines, self.friends, self.answers = run, 0, None, []
        new, self.lines = out[self.lines:], len(out)
        return new

    def step(self, now):
        with self.lock:
            if not self.file:
                return
            new = self._asked()
            if self.run is None:
                return
            first = self.friends is None
            if first:
                self.friends = self.make()
                self.friends.step(now)                                            # who is on now; an invitation may be waiting already
                self.say(f'friends: {len(self.friends.all)} in your list: ' + ', '.join(self.friends.all))
            for row in new:
                self._said(row, now)
            if first:
                self._again(now)                                                  # (after all that was before: somebody you took out may have come back)
            self._wishes(now)
            for line in self.friends.step(now, self.busy):
                self.say('friends: ' + line)
            for a in [a for a in self.answers if now >= a[0]]:
                self.answers.remove(a)
                self.say(f'friends: {a[1]} ' + ('says yes' if a[2] else f'says no: {a[3]}'))
            self._write(now)

    def _again(self, now):
        """This tool was started again beside a server that runs: whoever was with you still is."""
        try:
            with open(self.file, encoding='utf-8') as f:
                was = json.load(f)
            if was['run'] == self.run:
                for name in was['fireteam']:
                    self.friends.come(name, now)
        except (OSError, ValueError, KeyError, TypeError):
            pass

    def _said(self, row, now):
        what, name = row.get('what'), row.get('name')
        if what in ('joined', 'left', 'removed'):
            if what == 'joined':
                self.friends.there[name] = row.get('number')
                self.say(f'friends: {name} is in your fireteam')
            else:
                self.friends.there.pop(name, None)
                if what == 'removed' and self.friends.leave(name, now):
                    self.say(f'friends: you took {name} out of the fireteam')
        elif what == 'invited' and now - row.get('at', 0) / 1000.0 < OLD_S:
            got = self.friends.invited(name, now)
            if got:
                self.say(f'friends: you invited {name}: an answer in {got[0] - now:.0f} s')
                self.answers.append((got[0], name, *got[1:]))
        elif what == 'over':
            self.say('friends: a second player is on this server: nobody made up is there any more')
            self.friends.team.clear()
            self.friends.there.clear()

    def _wishes(self, now):
        """`friends.py come NAME`, `leave NAME`."""
        try:
            with open(self.wish, encoding='utf-8') as f:
                lines = f.read().split('\n')
            os.remove(self.wish)
        except (OSError, TypeError):
            return
        for what, _, name in (line.strip().partition(' ') for line in lines):
            for n in (list(self.friends.team) if name == 'all' else [name]):
                if what == 'come':
                    self.friends.come(n, now)
                elif what == 'leave' and self.friends.leave(n, now):
                    self.say(f'friends: {n} leaves, as you wished')

    def _write(self, now):
        what = self.friends.listed(self.run)
        if what == self.wrote and now - self.wrote_t < HEARTBEAT_S:
            return
        try:
            people._write(self.file, what)
            self.wrote, self.wrote_t = what, now
        except OSError as e:                                                      # (the server is reading it: the next second)
            if now - self.wrote_t > HEARTBEAT_S:
                self.say(f'friends: the list was not written ({e})')
                self.wrote_t = now

    # -- for matchbots.py --
    def fireteam(self):
        with self.lock:
            return self.friends.fireteam() if self.friends else []

    def numbers(self):
        """{number: name} of them, the bots' numbers whose ids they have (together.bot_ids)."""
        with self.lock:
            return {self.friends.there[n]: n for n in self.fireteam() if isinstance(self.friends.there[n], int)}

    def playing(self, names=None, index=None):
        """You are in an activity now with these people (index: its row in the game's table); without names: no longer."""
        with self.lock:
            self.busy = names is not None
            if self.friends:
                self.friends.with_you = (set(names), index) if names else None


class Orbit:
    """Whoever is in your fireteam is on the list of its own session while you are in orbit, so that the game's roster shows them there (together.in_orbit),
    and off it as soon as the launch begins: the activity has a list of its own, which they come onto when you are there."""

    def __init__(self, state, put, say, copied=lambda: None):
        self.state, self.put, self.say = state, put, say                          # state(): the game's (gamelog.py); put({number: name})
        self.copied, self.was = copied, None                                      # copied(): what they have from you (together.copied): your destination too
        self.has, self.failed, self.again = {}, 0, -math.inf

    def step(self, who, now):
        state = self.state()
        if state is None or state.startswith('bootflow'):                         # another game, with nobody on its list
            self.has = {}
            return
        want = who if state == 'setup:orbit' else {}
        if self.failed >= 3 or now < self.again:
            return
        try:
            if want == self.has and (not want or self.copied() == self.was):
                return
            if want == self.has:
                self.again = now + 1
            self.put(want)
            self.has, self.failed, self.was = dict(want), 0, self.copied() if want else None
        except (Exception, SystemExit) as e:  # noqa: BLE001 (lab.py exits when it finds no game)
            self.failed, self.again = self.failed + 1, now + 10
            self.say(f'friends: not in the roster in orbit ({e})' + (': given up' if self.failed == 3 else ''))


def in_the_game(say, log_path, client):
    """The Orbit of the running game. log_path(): its log; client(): the running game (guest.find), both as matchbots.py knows them."""
    import gamelog
    log, held = [None], {}

    def state():
        path = log_path()
        if log[0] is None or log[0].path != path:
            log[0] = gamelog.GameLog(path)
        return log[0].read()[0]

    def put(who):
        import lab
        import together
        pid = getattr(client(), 'pid', None)
        if 'game' not in held or held['pid'] != pid:
            held.update(pid=pid, game=lab.Game())
        held['got'] = together.in_orbit(held['game'], who, say)

    def copied():
        import together
        return together.copied(held['game'], held['got'])
    return Orbit(state, put, say, copied)


def server_file():
    """Where the live session's server reads its friends, or None: they are off."""
    import session
    return session.server_setting('D1_BOT_FRIENDS')


def _wish_file():
    return os.path.join(os.path.dirname(people.home()), 'friends-wish.txt')


def make():
    return Friends(people.Roster(people.home()).friends(), emblem_list=emblems())


def run(say, stop=None, every=0.25, orbit=None):
    """The thread of matchbots.py: the Keeper it returns goes on until the program ends. orbit: an Orbit, or None."""
    keeper = Keeper(make, say, wish=_wish_file())

    def loop():
        looked, stepped, told = -math.inf, -math.inf, None
        while not (stop and stop.is_set()):
            now = time.time()
            try:
                if now - looked > 10:
                    looked, file = now, server_file()
                    keeper.use(file)
                    if (file is None) != told:
                        told = file is None
                        say('friends: ' + ('off: the servers were not started with D1_BOT_FRIENDS' if file is None else f'the server reads {file}'))
                if now - stepped >= 1.0:
                    stepped = now
                    keeper.step(now)
                if orbit:
                    orbit.step(keeper.numbers(), now)
            except Exception as e:  # noqa: BLE001 (the matches go on without them)
                say(f'friends: {type(e).__name__}: {e}')
                time.sleep(10)
            time.sleep(every)
    threading.Thread(target=loop, daemon=True, name='friends').start()
    return keeper


def main(words):
    roster = people.Roster(people.home())
    if words[:1] in (['come'], ['leave']) and len(words) == 2:
        names = {n.lower(): n for n in (p.name for p in roster.friends())}
        name = 'all' if words == ['leave', 'all'] else names.get(words[1].lower())
        if not name:
            print(f'{words[1]} is not in your friends list: ' + ', '.join(names.values()))
            return 1
        os.makedirs(os.path.dirname(_wish_file()), exist_ok=True)
        with open(_wish_file(), 'a', encoding='utf-8') as f:
            f.write(f'{words[0]} {name}\n')
        print('told; bodylab/matchbots.txt says what became of it')
        return 0
    if words:
        print(__doc__)
        return 2
    doing = {}
    try:
        with open(server_file() or '', encoding='utf-8') as f:
            shown = json.load(f)
        named = {i: n for rows in activities().values() for i, n in rows}
        doing = {r['name']: ('on, ' + named.get(r['activity'], 'in orbit') if r['online'] else 'off') + (', with you' if r['name'] in shown['fireteam'] else '')
                 for r in shown['friends']}
    except (OSError, ValueError, KeyError, TypeError):
        pass
    for p in roster.friends():
        print(f'{p.name} ({p.kind}), {p.m["with_you"]} times with you' + (f': {doing[p.name]}' if p.name in doing else ''))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
