# SPDX-License-Identifier: GPL-2.0-or-later
"""A bot's hand on something that can be used: a fallen Guardian's Ghost, a chest, a console (eboot 56578 offsets).

Every player's body has a part that looks for what is in reach; its tick (0x6B3AA0) runs for bots' bodies too. In it: what could be used (+0x198), whether the
use is held down (+0x208, a byte), what is being held (+0x30) and for how long it has to be (+0x7C, sixtieths of a second as it seems: a Ghost with 105 took
1.73 and 1.78 s), what is just being done (+0x120), how many uses were done (+0x118). Whoever holds long enough has used it: that is all in the tick.

What bots lacked is the button. The players' update (0x916234 to 0x9162AC) hands a player's Square to that part (0x6B5550) only when the player's identity
(player +0x620) is the one who sits at this console. A bot with a key of its own is not, so whatever it did, its use was never held: in every run up to
30 December 2026 the bots stood beside fallen players, held Square, and nobody got up.

So here the bot's button is put where that call would put it, and is let go the same way: when the part says that a use has gone through (+0x209), both bytes
are cleared, as 0x6B5550 does. What may be used, by whom, from where and for how long stays the game's own.

A bot that carries your identity (firetest.localize) is handed its button by that call after all, each tick, out of its action: brain.py sets bit 1 of +0x78 for
it, or what is written here would be gone 20 to 60 ms later.

  offer(game, i)        {'prompt', 'held': s, 'count', 'need'} of player i; None when it cannot be read
  hold(game, i, down)   the button of player i"""
import struct
import time

import goto

STRIDE, UNIT, SEEKER = 0x2AF0, 0x2708, 0x27DC                    # a player's record: its body, and the part of it that looks for things
HELD, NEED, USES, DONE, NEAR, NEAR_NEED, BUTTON = 0x30, 0x7C, 0x118, 0x120, 0x198, 0x1E4, 0x208
# what is read there on 56578, or this is not the program these places were read in: the part's handle is loaded and 0x6B5550 is called
SITE, CODE = 0x916275, bytes.fromhex('428b842bdc270000')          # eboot 56578
_SINCE, _DOWN, _KNOWN = {}, set(), {}


def _part(game, i):
    """The part of player i's body that looks for things: its address."""
    p, base = game.p, game.base
    if base not in _KNOWN:
        _KNOWN[base] = p.read(base + SITE, len(CODE)) == CODE
    if not _KNOWN[base]:
        raise OSError('not the program that was read')
    handle = p.u(p.u(p.u(base + goto.PLAYER_POOL, 'Q') + 8, 'Q') + i * STRIDE + SEEKER, 'I')
    if handle in (0, 0xFFFFFFFF):
        raise OSError('no such part (a body that is just coming or going)')
    return goto._object(p, base, handle)


def _there(game, raw, at):
    """Is there something in this place of the part, and does it still exist? (0x71F60)"""
    if struct.unpack_from('<I', raw, at + 4)[0] == 0xFFFFFFFF:
        return False
    try:
        return game.tracker.pair(raw[at:at + 8]) is not None
    except (OSError, ValueError):
        return False


def offer(game, i, clock=time.monotonic):
    try:
        raw = game.p.read(_part(game, i), 0x210)
        held, near = _there(game, raw, HELD), _there(game, raw, NEAR)
    except (OSError, struct.error, AttributeError, TypeError):
        return None
    if held:
        _SINCE.setdefault(i, clock())
    else:
        _SINCE.pop(i, None)
    need = struct.unpack_from('<i', raw, NEED if held else NEAR_NEED)[0] if held or near else 0
    return {'prompt': not _there(game, raw, DONE) and (held or near), 'held': clock() - _SINCE[i] if held else 0.0,
            'count': struct.unpack_from('<I', raw, USES)[0], 'need': need}


def hold(game, i, down):
    """True when it could be done. To let go of what was never held costs nothing."""
    if not down and i not in _DOWN:
        return True
    try:
        part = _part(game, i)
        through = game.p.read(part + BUTTON + 1, 1) != b'\0'
        if through or not down:
            game.p.write(part + BUTTON, b'\0\0')
        else:
            game.p.write(part + BUTTON, b'\1')
    except (OSError, struct.error, AttributeError, TypeError):
        _DOWN.discard(i)
        return False
    (_DOWN.add if down else _DOWN.discard)(i)
    return True
