# SPDX-License-Identifier: GPL-2.0-or-later
# ADDRESS PROVENANCE: build 56578 (the 01.33 eboot), read from the client's own code. The session's part is run against that code
# on made-up sessions (tests/test_crucible_bots_together.py); all of it was used in a running game by one person, without a second one.
"""Bots every player sees: they join the fireteam's session as players of the console that holds it.

  python together.py 3      three bots play along with the fireteam (in an activity, on the PC of whoever holds the session)
  python together.py 0      they leave
  python together.py look   who is on the session's list
  python together.py people how many people are in the session, and whether it is held here (matchbots.py asks)
  python together.py join   on a friend's PC, once in each start of the game: it lets the bots in
  python together.py orbit NAME=NUMBER ...   in orbit: these bots are in your fireteam's own session, by name; nobody: out of it

phantom.add_bot makes a player inside one game, whom no other game knows. Here two things happen instead:

1. The activity host lists the bots as members of the activity (`fireteam-bots N` in its control file). No game makes a
   player of somebody it does not list.
2. The console that holds the session puts them on the session's player list (together.c). The game sends the list to the
   others by itself, and every game makes the players; the responder tells them what the bots wear. Every game needs let_in for that.

The brains (brainsrun.py) drive them like the others: they are players of this game too, and their bodies move here.

`orbit` is for the roster (matchbots.py, mod.json "friends_in_orbit"): in orbit there is no world and nobody has a body, only the list of the fireteam's
session, which the game's own roster shows as your fireteam, with a ship each. A bot's entry is a copy of yours, and yours changes with the destination you
pick: whoever put them in asks again then (copied), or the game waits for them. Seen in one running game by one person, a launch to a patrol included."""
import os
import struct
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import phantom  # noqa: E402

MAKE = 0xB82FB0                                              # (the list, the list + 8, what the other has, the message)
SITES = (0xB71E29, 0xB71E6A)                                 # the two calls of it (0xB71C70 sends the message)
PUT = 0x90EE70                                               # puts a player into this game's world: (index, record, update)
PUT_SITES = (0xBA9E8F, 0x9067BD)                             # the calls of it: for a player on the list; and again from the game's own copy
# A game takes one player of a console and no more: "player control collision" if the machine and the seat, or the controller,
# are somebody's already (0xBA973A), and the watcher waits with one whose controller another of his console has (0xBA6EFB).
ONE_EACH = (0xBA96F1, '0f85de040000', 'e9df04000090'), (0xBA6EFB, '7414', '9090')
GUARDS = 'guard7d', 'guard829', 'guardbe10', 'guard65b', 'guard5f5', 'guard65c', 'guard7de', 'guard82b', 'guard2fa', 'guard13d', 'guardcac', 'yourprompts'
TRAMP = 0x18D4740                                            # code padding behind the guards' (guardcac.py has 0x18D4700)
ADD, OUT, LOOK, MOST = 1, 2, 3, 20
MANY = 11                                                    # bots of one console (together.c: BOTS)
WHY = {0: 'done', 1: 'there is no session: load into an activity first', 2: 'another console holds the session: run this on the PC of whoever does',
       3: 'you are not in the activity yet', 4: 'the activity is full'}
# together.c, compiled as it says; tell at 0, enter at ENTER, together at ENTRY.
CODE = bytes.fromhex(
    '41544989f94989f24989d3554989cc538bbf0c5d000083ff13775d4863c7498db1541c0000498d91641c00004869c068010000498d9c018c01000031c08b2b908b0e0fa3c173'
    '098b0a39f9750389039083c0014881c2e800000083f81475e14c89e14c89da4c89d64c89cf41ffd0892b5b5d415cc30f1f005b4c89cf5d415c41ffe066662e0f1f8400000000'
    '000f1f004c8b56284189f94989c8664183fa01740f4489cf41ffe0660f1f840000000000498d820000f9f4483dffff130077e24881ecf80000004989e3488dbc24e80000004c'
    '89d80f1f40000fb60e4883c0014883c6018848ff4839f875ed49c1ea1031c00fb77c24124c89de4488d0b44031c766897c24124489cf41ffd04881c4f8000000c366662e0f1f'
    '840000000000669041574989f241564155415455534881ec38010000488b06448b8e540200004889442418488b801815800248c78424a0000000000000004585c90f85ab0200'
    '004885c0743e48639080b1050083faff74324869d2588201004889742408488d8410882a0100488b38488b442418480530f17500ffd04c8b5424084885c00f85a202000031c9'
    '41c7421cffffffff660f76c04d8d6270498d423049c74214ffffffff410f1142200f11004883c0200f1140f04c39e075f04885c90f8472020000448b810c5d0000488d81541c'
    '00004c8db1641c000049898a9806000048894424084c89f2458942188b81541c00004189421431c08bb1541c0000eb19660f1f44000083c0014881c2e800000083f8140f8448'
    '0200000fa3c673e88b3a4139f875e1488b7af86683ff010f84150200004189421c41c782900600000000000041c74210000000008b912886000083fa057f20ba02000000b802'
    '000000418952104881c4380100005b5d415c415d415e415fc38b912886000083fa097fd54183f81377cf83f8ff0f8419070000489848894c24204d8daa5802000031ed4869c0'
    'e8000000c7442450000000004c897424584d89d64c8d3c08488d815c1c000048894424104c89ff488d442470488944243048f7df4c29f848897c244848894424400f1f00488b'
    '442408498b342431db8b10488b442410660f1f4400000fa3da730c488b084839ce0f845f01000083c3014805e800000083fb1475e141837e0801bbffffffff0f848101000041'
    '895cae204883c5014983c4184983c5364883fd1475a24d89f2488b4c24204c8b742458496342184889c74869c0680100004c8d84018c010000488b4424088b1031c0eb170f1f'
    '400083c0014981c6e800000083f8140f84b30500000fa3c273e8418b3639f775e1498b76f86683fe010f8467050000418900488d9124620000488d81245d00008b4c245085c9'
    '7420662e0f1f840000000000c700ffffffff4883e880c740c0ffffffff4839d075ea488b4424088b0041894214418b4210e973feffff488b442418488974240831ff488db424'
    'a0000000480550277700ffd04c8b54240884c00f846ffdffff488b8424a00000004885c00f845efdffff488d8820060000e954fdffff41c7421001000000b801000000e91bfe'
    'ffff4881ef0000070b4881ffffff13000f87d7fdffffe9a5fdffffb8ffffffffe9c8fdffff0f1f00418b460883f80174374885f60f84adfeffff83f8030f84a4feffff488b44'
    '2418488b7c242089de4805402ab800ffd0c744245001000000e988feffff0f1f4000418b8650020000896c242c85c00f84220200000fa3e80f83440200004885f60f84520200'
    '0083fbff0f8547040000488b4424088b003dffff0f000f846d040000488b742440498d87a01c0000498d8fd01c00000f1f440000488b104889940660e3ffff4883c0084839c8'
    '75ec488b7c24484c8d9424a0000000498d87781c0000498db7081d0000498d0c3a0f1f4400000fb61088940188e3ffff4883c0014839c675ed41807d0000746a488b5c243048'
    '8b4424184c895424384c89ee480580852b004889dfffd04c8b5424384889d8488d9424c800000090488b084883c0084883c20848894af84c39d075ec498d55144c89d0488db4'
    '24c20000000f1f4400000fb70a4883c0024883c202668948fe4839c675ec498b442408488b7c24204c895424384c89e14889842408010000498b442410488984241001000049'
    '8b87301d00004889442460498b87381d0000450fb78fd01c00004889442468496346184869c068010000488d84078c0100008b18c700ffffffff410fb697701c0000488b4424'
    '18895c2454418b7618524489ca48057026b80066c1ea0383e201524489ca66c1ea0283e201524489ca4183e10166c1ea0483e2015231d24c8b442450ffd04c8b54245889c348'
    '83c42085c00f88f40200008b44242cbeabaaaaaa4883ec084d89d1418b97581c000041b8ff0100004889c7480fafc6beffffffff48c1e8218d044029c7488b44242089f9488d'
    '7c24685783c1014805602bb8005689de6a00488b7c2440ffd041895cae204883c420e94ffcffff413b6e0c73254883fd0a0f86d7fdffff83fbff0f8431fcffff4885f60f8584'
    'fdffffe923fcffff0f1f40004885f60f8416fcffff83fbff0f8569fdffffe908fcffff41895cae20458b86540200004585c00f84f8fbffff83fbff0f84effbffff488b742440'
    '498d87a01c0000498d8fd01c0000488b104889940660e3ffff4883c0084839c175ec488b7c24484c8d9424a0000000498d87781c0000498db7081d0000498d0c3a0f1f440000'
    '0fb61088940188e3ffff4883c0014839c675ed41807d0000746a488b442418488b7c24304c895424384c89ee480580852b00ffd0488b4424304c8b542438488d9424c8000000'
    '6690488b084883c0084883c20848894af84c39d075ec498d55144c89d0488db424c20000000f1f4400000fb70a4883c0024883c202668948fe4839f075ec498b4424084c63c3'
    '4c89d631d24d69c0e80000004889842408010000498b44241048898424100100004d8b8f301d0000488b4424204c894c24604d8b9f381d00004901c04c895c2468498d80781c'
    '0000498db8081d00004c29c6662e0f1f8400000000000fb608388c0688e3ffff0f95c14883c0010fb6c909ca4839f875e585d27510498b80301d00004c39c80f84a10000008b'
    '44242cbeabaaaaaa4883ec084d89d1418b97581c000041b8ff0100004889c7480fafc6488d74246848c1e8218d044029c7488b4424205689de89f9bfffffffff5783c1014805'
    '602bb8006a00488b7c2440ffd041838690060000014883c420e928faffff4881ee0000070b4881feffff13000f8785faffffe953faffff41895cae20418b865402000085c00f'
    '850cfeffffe9f6f9ffffb8ffffffffe95dfaffff498b80381d00004c39d80f854fffffffe9d7f9ffff4d89f2488b4c24204c8b74245841c7421004000000e9dcf9ffff4d89f2'
    '488b4c24208b7c2454496342184c8b7424584869c068010000488d84018c010000893841c7421004000000e9a9f9ffffba03000000b803000000e9a8f8ffff')
ENTER, ENTRY = 0x90, 0x120
# Who the bots of a shared match are, by number: people of names.py, each kind among the first five. The responder puts the same names on their cards
# (bot_cards.rs, CREW), and it knows a bot by its number alone.
CREW = ('DadGamer_Dave', 'BountyBacklog', 'xQuickscopeQ', 'DropRateDenier', 'BroomBotFriend', 'CalmCallouts', 'PostcardFromVoG',
        'FoundVerdictVex', 'ShankStomper', 'ControllerCrumbs', 'AccountantAdam', 'AnotherDupe', 'TruthSeekerTru', 'SkyTempleSky',
        'SpicyNoodleNat', 'PortalPartner', 'WhiteGunWinnie', 'BubbleBaiterBez', 'RecordBookRex', 'SpaceMagicSpence')


def bot_ids(n):
    """(player, account, character) of bot n, as the servers have them (d1_mp::identity::bot_ids)."""
    return tuple(first + (n << 16) for first in (0x0B070001, 0xD1B0700000001001, 0xD1B0700000001501))


def seat(bots):
    """In a match the server fills: these players (in the order of the bots' numbers) are the crew, for phantom.dress and brainsrun.py (people.seated).
    Without that they carried the guns of whoever's PC they run on, and shot without a person's reaction and hand."""
    if os.environ.get('CB_SERVER_FILL') == '1':
        who = dict(zip(bots, CREW))
        os.environ['CB_PEOPLE'] = ','.join(who.get(i, '') for i in range(1, max(who, default=0) + 1))


def order(base, what, count, who=None, names_=None):
    """The page together.c works on: what to do, room for its answer, and the bots' ids. who: {number: name} of those who are to be in the fireteam's own
    session, instead of `count` in the activity's. names_: {number: name} of the latter."""
    names = [(who or names_ or {}).get(n, '') for n in range(MOST)]
    return struct.pack('<QII', base, what, count) + struct.pack('<4i', 0, 0, -1, -1) + struct.pack(f'<{MOST}i', *[-1] * MOST) \
        + b''.join(struct.pack('<3Q', *bot_ids(n)) for n in range(MOST)) + struct.pack('<II', sum(1 << n for n in who or ()), who is not None) \
        + b''.join(struct.pack('<20s34s', n.encode('ascii')[:16], n.encode('utf-16-le')[:32]) for n in names) + struct.pack('<iiQ', 0, 0, 0)


def answer(page):
    """{why, players (a bit each), console, me, bots: [player index]} out of the page."""
    why, there, console, me = struct.unpack_from('<iIii', page, 16)
    return {'why': why, 'players': there, 'console': console, 'me': me, 'bots': [i for i in struct.unpack_from(f'<{MOST}i', page, 32) if i >= 0],
            **dict(zip(('renewed', 'list'), struct.unpack_from('<i4xQ', page, len(order(0, 0, 0)) - 16)))}


def call_to(site, target):
    return b'\xe8' + struct.pack('<i', target - (site + 5))


def way(ours, theirs, fifth):
    """What the patched calls reach: on to our function, with the game's own as its argument behind the others (r8, or rcx: the fourth)."""
    return (b'\x49\xb8' if fifth else b'\x48\xb9') + struct.pack('<Q', theirs) + b'\x48\xb8' + struct.pack('<Q', ours) + b'\xff\xe0'


def let_in(game):
    """This game takes several players of one console. Every game of the fireteam needs it, the friends' as well."""
    p, base = game.p, game.base
    for at, was, new in ONE_EACH:
        now = p.read(base + at, len(was) // 2).hex()
        if now == was:
            game.g['patch_code'](p, base + at, bytes.fromhex(new))
        elif now != new:
            raise OSError(f'the game\'s code at {at:#x} is not as expected ({now})')


def guards(game, say):
    """The crash guards that everything with a bot's body in it needs (brain.py puts in the same)."""
    import importlib
    for name in GUARDS:
        importlib.import_module(name).install(game, say)


class Together:
    def __init__(self, game, say=print):
        self.game, self.say, self.p, self.base = game, say, game.p, game.base
        self.code = self._installed() or self._install()

    def _installed(self):
        """Our code from an earlier call in this game: the two calls go to the padding, and that names it."""
        if any(self.p.read(self.base + s, 5) != call_to(s, TRAMP) for s in SITES) or \
                any(self.p.read(self.base + s, 5) != call_to(s, TRAMP + 0x20) for s in PUT_SITES):
            return 0
        code = struct.unpack('<Q', self.p.read(self.base + TRAMP, 22)[12:20])[0]
        return code if self.p.read(code, len(CODE)) == CODE else 0

    def _install(self):
        p, base = self.p, self.base
        theirs = {**dict.fromkeys(SITES, MAKE), **dict.fromkeys(PUT_SITES, PUT)}
        if any(p.read(base + s, 5) != call_to(s, f) for s, f in theirs.items()) or any(p.read(base + TRAMP, 0x40)):
            raise OSError('the game\'s code is not as expected (another version of this tool ran in this game?); nothing changed')
        code = p.alloc(0x1000, code=True)
        if not code:
            raise OSError('no memory in the game')
        p.write(code, CODE)
        patch = self.game.g['patch_code']
        patch(p, base + TRAMP, way(code, base + MAKE, True))
        patch(p, base + TRAMP + 0x20, way(code + ENTER, base + PUT, False))
        for s in theirs:
            patch(p, base + s, call_to(s, TRAMP + 0x20 * (s in PUT_SITES)))
        return code

    def ask(self, what, count=0, who=None, names_=None):
        """Have the game do it, once, on the thread that owns the session."""
        page = self.p.alloc(0x1000)
        if not page:
            raise OSError('no memory in the game')
        blank = order(self.base, what, count, who, names_)
        self.p.write(page, blank)
        phantom.call_live(self.game, self.code + ENTRY, 0, self.say, rsi=page, absolute=True)
        return answer(self.p.read(page, len(blank)))


def tell_host(control, seats, wait=60.0):
    """Has the server list them: `seats` in the fireteam in all, people and bots (0: no bots), so that a player who joins
    takes a bot's place. It takes the file when it gets to it (that can be many seconds), and a game puts nobody in its
    world whom the server does not list."""
    if control is None:  # the server already assigned these seats through the session status
        return
    import session
    session.order(control, f'fireteam-bots {seats}\n')
    end = time.time() + wait
    while os.path.exists(control):
        if time.time() > end:
            raise OSError('the server did not take the order')
        time.sleep(0.2)
    time.sleep(3)                                        # and the games are told by it


def bodies(game, indices):
    """{player index: has a body} of those players."""
    there = {r['i']: r for r in phantom.players(game)['players']}
    return {i: i in there and there[i]['active'] and there[i]['unit_644'] not in (0, 0xFFFFFFFF) for i in indices}


def people(game, say=print):
    """(how many people the session has, does this console hold it)."""
    got = Together(game, say).ask(LOOK)
    if got['why'] not in (0, 2):
        raise OSError(WHY.get(got['why'], got['why']))
    return bin(got['players'] & 0xFFFFF).count('1') - len(got['bots']), got['why'] == 0


def play_along(game, control, count, say=print, wait=6.0, at=None):
    """`count` bots in the fireteam. Returns their player indices. The game makes them players of the world by itself, and here
    they get their bodies, like phantom's bots (at: {player index: a spot on the floor}); the others are sent them."""
    count = min(count, MANY)
    if not count:
        tell_host(control, 0)
    t = Together(game, say)
    now = t.ask(LOOK)
    if now['why']:
        raise OSError(WHY.get(now['why'], now['why']))
    if count:
        let_in(game)
        guards(game, say)
        tell_host(control, bin(now['players'] & 0xFFFFF).count('1') - len(now['bots']) + count)
    got = t.ask(ADD if count else OUT, count, names_=dict(enumerate(CREW)))
    seat(got['bots'])
    say(f"{len(got['bots'])} bots on the session's list (players {got['players']:#b}, you are {got['me']}): {WHY.get(got['why'], got['why'])}")
    end = time.time() + wait
    while time.time() < end:
        there = {r['i'] for r in phantom.players(game)['players'] if r['active']}
        if there.issuperset(got['bots']):
            break
        time.sleep(0.5)
    has = bodies(game, got['bots'])
    for i in got['bots']:
        if has[i]:
            continue
        if i not in there:
            say(f'  player {i} did not come into the world')
            continue
        phantom.dress(game, i, say)
        phantom.spawn_body(game, i, say, at=(at or {}).get(i), offset=(2.0 + i % 3, (i - 3) * 1.2))
    return got['bots']


def copied(game, got):
    """What a bot's entry has from the one of the player here, as it is now (got: an answer). Only read: a change of it is the time for in_orbit again."""
    entry = game.p.read(got['list'] + 0x1C5C + got['me'] * 0xE8, 0xE8)
    return entry[0x1C:0xAC] + entry[0xD4:0xE4]


def in_orbit(game, who, say=print):
    """who: {number: name}, the bots who are in the fireteam's session from now on, and no others ({}: nobody). Only for a player who is alone: raises OSError
    with somebody else in the fireteam, whose game would be sent them."""
    t = Together(game, say)
    now = t.ask(LOOK, who={})
    if now['why']:
        raise OSError(WHY.get(now['why'], now['why']))
    if bin(now['players'] & 0xFFFFF).count('1') - len(now['bots']) > 1:
        raise OSError('there are other people in your fireteam')
    got = t.ask(ADD if who else OUT, who=who)
    if got.get('renewed') and got['players'] == now['players']:
        say(f"orbit: {got['renewed']} of them know what you have picked")
        return got
    say(f"orbit: {len(got['bots'])} in your fireteam's session (players {got['players']:#b}, you are {got['me']}): {WHY.get(got['why'], got['why'])}")
    return got


def named(words):
    """{number: name} of NAME=NUMBER words; None when one is not that."""
    out = {}
    for word in words:
        name, _, number = word.partition('=')
        if not (number.isdigit() and int(number) < MOST and 0 < len(name) <= 16 and name.isascii()):
            return None
        out[int(number)] = name
    return out


def main():
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'lab'))
    import lab
    what = sys.argv[1] if len(sys.argv) > 1 else 'look'
    who = named(sys.argv[2:])
    if what not in ('look', 'join', 'people', 'orbit', 'release') and not (what.isdigit() and int(what) <= MANY) or who is None:
        sys.exit(__doc__)
    try:
        game = lab.Game()
        if what == 'look':
            got = Together(game).ask(LOOK)
            print(WHY.get(got['why'], got['why']), got)
        elif what == 'people':
            print('people %d held %d' % people(game))
        elif what == 'release':
            play_along(game, None, 0)
        elif what == 'join':
            let_in(game)
            print('this game lets the bots in')
        elif what == 'orbit':
            in_orbit(game, who)
        else:
            play_along(game, lab.run_folder()[1], int(what))
    except OSError as e:
        sys.exit(f'bots: {e}')


if __name__ == '__main__':
    main()
