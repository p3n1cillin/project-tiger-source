# SPDX-License-Identifier: GPL-2.0-or-later
"""What a bot does with its hands besides shooting: it picks a thing up, carries it, and hits with it.

A weapon on the ground (the Swordbearer's sword) is taken with Square as the RELOAD press (+0x78; the use of a thing is another bit), and the game
looks for something to take only for the player at the screen, so a bot beside one never has it offered. It goes to it, looks at it, holds Square,
and asks its own body's action system for it with the same request the console sends (bodyops.c: TAKE); whether it may have it is the game's own
answer. Where a sword lies, who has it and how long it still lasts is read from the game (carry.py), not worked out from where somebody fell.

While a bot has work for its hands raid.py's steer() gives brain.py the whole step (look, move, buttons); the brain's own fight is off.
"""
import math

REACH = 2.4              # m from the thing: from here it is taken
STAND = 1.1              # m it goes up to it
PRESS_S = 3.3            # s one press of Square beside it goes on, with a third of a second's pause
HOLD_S = 0.6             # s of that before it asks the game itself, too (about what a player's own hold takes; ours)
ASK_S = 0.8              # s from one request to the next
ASKS = 5                 # so often it asks, then somebody else may
NEAR_M = 3.5             # m from the place it was sent to: what lies nearer than this is what it was sent for
WAY_S = 9.0              # s it may take to get there, and one more for every four metres
LOOK_S = 0.09            # s from one look at the game's list to the next
HIT_M = 3.4              # m a blade reaches
HIT_S = 0.62             # s from one blow to the next
CAN = {'took': 0, 'failed': 0, 'asked': 0}      # what this session has seen: pick-ups, attempts given up, requests


def wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


class Hands:
    def __init__(self, raid):
        self.r = raid
        self.jobs = {}           # bot -> its pick-up: {'at', 'what', 't0', ...}
        self.has = {}            # player (0: you) -> {'what', 't', 'until', 'thing'}
        self.paths, self.at = {}, {}
        self.fails = {}          # what -> how often nobody could
        self.swords, self.others = None, None        # what the game says lies there or is carried; None: it cannot be read
        self.look_t, self.speed, self.clock = -9.0, 1.0, {}
        self.done = set()        # (player, thing): it has it still, and has something else to do

    def game(self):
        return getattr(self.r, 'game', None) or (self.r.brains[0].g if getattr(self.r, 'brains', None) else None)

    # ---- what lies there, who has what -------------------------------------------------------------------------------------
    def look(self, now):
        """From the game's own list, ten times a second: what lies there, who carries what and for how long."""
        if now - self.look_t < LOOK_S:
            return
        self.look_t = now
        c = self.r.B.carried(self.game(), now)
        self.swords, self.others = (c.swords, c.others) if c is not None else (None, None)
        if c is None:
            return
        for s in c.swords:
            i, h = s['by'], None
            if i is None or i < 0 or (i, s['thing']) in self.done:
                continue
            h = self.has.get(i)
            if h is None or h.get('thing') != s['thing']:
                self.has[i] = h = {'what': 'sword', 't': now, 'thing': s['thing'], 'until': None}
                j = self.jobs.pop(i, None)
                if j:
                    CAN['took'] += 1
                pr = j.get('pressed') if j else None
                how = '' if not j else (f" (asked for {j['asks']}x" if j['asks'] else ' (Square did it') + (f', Square held {pr[1]:.1f} s as {pr[0]})' if pr else ')')
                self.r.say(f"raid: {'you have' if i == 0 else f'bot {i} has'} the sword, for {s['left']:.0f} s of game time{how}")
            # the game's second is longer than yours while the emulator is slow: from how fast its own count runs down
            t0, left0 = self.clock.setdefault(s['thing'], (now, s['left']))
            if now - t0 > 3.0 and left0 - s['left'] > 0.5:
                self.speed = max(0.3, min(1.2, (left0 - s['left']) / (now - t0)))
            h['until'] = now + s['left'] / self.speed
        for i, h in list(self.has.items()):
            if h.get('thing') is not None and not any(s['by'] == i and s['thing'] == h['thing'] for s in c.swords):
                self.has.pop(i)
                self.r.say(f"raid: the sword of {'you' if i == 0 else f'bot {i}'} is gone after {now - h['t']:.0f} s")
        for th in [th for th in self.clock if not any(s['thing'] == th for s in c.swords)]:
            self.clock.pop(th)

    def lies(self, at, within=NEAR_M):
        """What the game has lying nearest to that place (a sword before any other weapon), or None."""
        for got in (self.swords or (), self.others or ()):
            near = [s for s in got if s['by'] is None and math.dist(s['at'][:2], at[:2]) < within and abs(s['at'][2] - at[2]) < 6.0]
            if near:
                return min(near, key=lambda s: math.dist(s['at'], at))
        return None

    # ---- picking up ------------------------------------------------------------------------------------------------
    def take(self, i, what, at, now, lasts=None, thing=None):
        """Bot i is to pick this up there; lasts: seconds it stays in the hand (None: until dropped); thing: which one, when the game's list has it."""
        j = self.jobs.get(i)
        if j is None or j['what'] != what or (thing is not None and j.get('thing') != thing) or (thing is None and math.dist(j['at'], at) > 1.0):
            me = self.r.pose.get(i) or at
            self.jobs[i] = {'what': what, 'at': tuple(at[:3]), 'thing': thing, 't0': now, 'lasts': lasts,
                            'late': now + WAY_S + self.r.way(me, at) / 4.0 / min(1.0, max(0.5, self.speed)), 'asks': 0}
        return self.jobs[i]

    def leave(self, i):
        self.jobs.pop(i, None)

    def holds(self, i, now):
        h = self.has.get(i)
        if h and h['until'] is not None and now > h['until'] + 0.5:
            self.has.pop(i)
            h = None
        return h

    def left(self, i, now):
        """Seconds of yours (not of the game's) what this one carries still lasts."""
        h = self.has.get(i)
        return 0.0 if h is None else 99.0 if h['until'] is None else max(0.0, h['until'] - now)

    def drop(self, i):
        """It has something else to do now (the game keeps the sword in its hand until it burns out)."""
        h = self.has.pop(i, None)
        if h and h.get('thing') is not None:
            self.done.add((i, h['thing']))

    def work(self, b, me, now):
        """One step of a pick-up; None when there is none. A step is {'yaw', 'pitch': where it looks, 'dir', 'speed': which way it goes,
        'use', 'square' (held), 'hit' (right trigger), 'hit2' (right bumper), 'jump', 'sprint': the buttons}."""
        j = self.jobs.get(b.i)
        if j is None:
            return None
        if self.swords is not None:
            s = next((s for s in self.swords + self.others if s['thing'] == j['thing']), None) if j['thing'] is not None else self.lies(j['at'])
            if s is None or s['by'] is not None:
                if j['asks'] and j['what'] != 'sword' and s is None:      # (a relic has no count: it lay there, was asked for, and lies there no more)
                    self.jobs.pop(b.i)
                    CAN['took'] += 1
                    self.has[b.i] = {'what': j['what'], 't': now, 'until': None if j['lasts'] is None else now + j['lasts']}
                    self.r.say(f"raid: bot {b.i} has the {j['what']}")
                    return {'yaw': b.yaw, 'pitch': 0.0, 'speed': 0.0}
                # (somebody else's hand is a reason to let go at once, a gap in the list is not)
                if now - j.setdefault('missed', now) > (0.6 if s is not None and s['by'] >= 0 else 2.5):
                    self.jobs.pop(b.i)
                    self.r.say(f"raid: the {j['what']} bot {b.i} went for is " + ('not there any more' if s is None else f"in the hands of {'you' if s['by'] == 0 else 'bot %s' % s['by']}"))
                    return None
            else:
                j.pop('missed', None)
                j['at'], j['lie'] = s['at'], s
        at = j['at']
        d = math.dist(me[:2], at[:2])
        if d > REACH or abs(me[2] - at[2]) > 3.0:
            j.pop('there', None)
            if now > j['late']:
                self.jobs.pop(b.i)
                self.r.say(f"raid: bot {b.i} did not get to the {j['what']} at {[round(v, 1) for v in at]} (it is {d:.0f} m away)")
                return None
            return self.walk(b, me, at, now, near=STAND)
        t0 = j.setdefault('there', now)
        look = {'yaw': math.atan2(at[1] - me[1], at[0] - me[0]), 'pitch': -math.atan2(at[2] + 0.2 - (me[2] + self.r.B.eye_h()), max(0.4, d)), 'speed': 0.0}
        if d > STAND + 0.3:                                         # (on to it while it looks at it)
            look.update(dir=look['yaw'], speed=0.6)
        # (held for three seconds as a player's record has it (3), and if that was nothing, as the reload press has it (1): the player's screen draws the
        # prompt for a bot as well, and its ring fills while the bot presses)
        n = int((now - t0) / PRESS_S)
        look['square'] = (3, 1)[n % 2] if (now - t0) % PRESS_S < PRESS_S - 0.3 else 0
        j['pressed'] = (look['square'] or j.get('pressed', (0,))[0], (now - t0) % PRESS_S)
        s = j.get('lie')
        if s is None:                                               # the list cannot be read: nothing to ask for
            if now - t0 > 6.0:
                self.jobs.pop(b.i)
                CAN['failed'] += 1
                self.fails[j['what']] = self.fails.get(j['what'], 0) + 1
                self.r.say(f"raid: bot {b.i} stands at the {j['what']}, and the game's list of what lies there cannot be read")
                return None
            return look
        if now - t0 >= HOLD_S and now - j.get('ask_t', -9.0) >= ASK_S:
            if j['asks'] >= ASKS:
                self.jobs.pop(b.i)
                CAN['failed'] += 1
                self.fails[j['what']] = self.fails.get(j['what'], 0) + 1
                self.r.say(f"raid: bot {b.i} asked {j['asks']} times for the {j['what']} at {[round(v, 1) for v in at]} and did not get it ({j.get('why')})")
                return None
            j['asks'] += 1
            j['ask_t'] = now
            CAN['asked'] += 1
            try:
                why, said, got = self.r.B.take_up(self.game(), b.i, s)
                j['why'] = self.why(why) + f', the game said {said:#x}, {got:#x}'
            except OSError as e:
                why, j['why'] = -1, str(e)
            if j['asks'] == 1:
                self.r.say(f"raid: bot {b.i} asks for the {j['what']} from {math.dist(me, at):.1f} m ({j['why']})")
        return look

    @staticmethod
    def why(n):
        if n == 0:
            return 'asked'
        try:
            import bodyops
            return bodyops.WHY.get(n, 'not run in time' if n < 0 else str(n))
        except ImportError:
            return str(n)

    # ---- walking and hitting -----------------------------------------------------------------------------------------------
    def under(self, nm, to):
        """The floor of a place: the one at its own height (there are floors above floors), else the nearest one that can be walked to."""
        got = [(abs(q[2] - to[2]) + math.dist(q[:2], to[:2]), tuple(q[:3])) for _, q, *_ in nm.locate_all(to[0], to[1], to[2], 1.5, 6) if abs(q[2] - to[2]) < 2.5]
        return min(got)[1] if got else tuple(self.r.floor(to, 6.0) or to)

    def walk(self, b, me, to, now, near=0.8, straight=False, look=None):
        """A run to a place over the walking map (straight: as the crow flies, where the map knows no floor: a bridge that was built)."""
        B, nav = self.r.B, self.r.B.NAV
        p = None
        if not straight and getattr(nav, 'nm', None) is not None and math.dist(me[:2], to[:2]) > 2.0:
            k = self.paths.get(b.i)
            if k is None or math.dist(k['to'], to) > 1.5 or now - k['t'] > 1.0:
                way = nav.path(tuple(me[:3]), self.under(nav.nm, to)) or []
                self.paths[b.i] = k = {'to': tuple(to[:3]), 't': now, 'way': [tuple(q[:3]) for q in way]}
            way = k['way']
            while way and math.dist(me[:2], way[0][:2]) < 0.9 and abs(me[2] - way[0][2]) < 2.5:      # (a point below an edge: once it is down there)
                way.pop(0)
            p = way[0] if way else None
        p = p or to
        d = math.dist(me[:2], to[:2])
        if d <= near and abs(me[2] - to[2]) < 3.0:
            return {'yaw': b.yaw if look is None else look, 'pitch': 0.0, 'speed': 0.0, 'there': True}
        yaw = math.atan2(p[1] - me[1], p[0] - me[0])
        k = self.at.get(b.i)                                # not a step further for a while: it jumps (a sill, a gap in the floor)
        if k is None or math.dist(k[0], me[:2]) > 0.6:
            self.at[b.i] = k = (tuple(me[:2]), now)
        return {'yaw': yaw, 'pitch': 0.0, 'dir': yaw, 'speed': 1.0, 'sprint': d > 5.0, 'jump': now - k[1] > 0.5 and (now - k[1]) % 0.9 < 0.25}

    def strike(self, b, me, at, now, high=1.0, straight=False):
        """At somebody with the blade: up to him, and blow after blow while he is in reach."""
        d = math.dist(me[:2], at[:2])
        if d > HIT_M - 0.4:
            s = self.walk(b, me, at, now, near=1.6, straight=straight or d < 8.0 and self.r.level(me, (at[0], at[1], at[2] - 1.0)))
        else:
            yaw = math.atan2(at[1] - me[1], at[0] - me[0])
            s = {'yaw': yaw, 'pitch': 0.0, 'dir': yaw, 'speed': 0.4 if d > 2.2 else 0.0}
        if d < HIT_M:
            s['pitch'] = -math.atan2(at[2] + high - 1.0 - me[2], max(1.0, d)) * 0.5
            t = getattr(b, '_blow_t', -9.0)
            if now - t > HIT_S:
                # (right bumper, and after four blows that hurt nobody the other button, right trigger)
                hurt = getattr(b, 'dmg_pve', None)
                dry = 0 if hurt and hurt[-1][0] > t else getattr(b, '_blows_dry', 0) + (t > 0)
                if dry >= 4:
                    b._blow_alt, dry = not getattr(b, '_blow_alt', False), 0
                    self.r.say(f"raid: bot {b.i}: four blows and nobody hurt: now with {'the right trigger' if b._blow_alt else 'the right bumper'}")
                b._blow_t, b._blows_dry = now, dry
                t = now
                for k, e, _ in self.r.enemies():               # (whom the game's next word about a hit is to be credited to: brain.who_shot)
                    if math.dist(e['pos'][:2], at[:2]) < 2.0:
                        b.fired_at[k] = now
                b._blows = getattr(b, '_blows', 0) + 1
            # (the right bumper in short taps, as a player's own record has it; the right trigger hurts as well, less often)
            if getattr(b, '_blow_alt', False):
                s['hit'] = now - t < 0.2
            else:
                s['hit2'] = (now - t) % 0.2 < 0.12
        return s
