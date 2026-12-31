# SPDX-License-Identifier: GPL-2.0-or-later
"""Elimination, Trials of Osiris and Crimson Doubles are played in rounds: in one nobody comes back by themselves, and the next stands everybody up. The game does
that for people. A bot's body is ours to build, so here is when.

What the match's host says of its rounds is in its log (hostlog.py; ps4/d1-server, pvp_driver.rs: `round 2 begins`, `round 2 to Some(0)`, `round 2 to None`). Without one
nothing is known, and the bots come back as in every other mode.

  Rounds(mode).look(now)                 reads what is new; True when a round has begun since the last look
  Rounds(mode).on                        True in a round, False between two, None when nothing is known
  Rounds(mode).fate(now, fell, placed)   what is due to a bot without a body: STANDS, LIES, WAITS, or None (as in every other mode)"""
import re
import time

import hostlog

MODES = ('elimination', 'trials', 'crimson_doubles')          # crucible.json's modes in which nobody comes back
SAID = re.compile(rb'crucible: host 0x[0-9a-f]+ round \d+ (begins|to )')
STANDS, LIES, WAITS = 'stands', 'lies', 'waits'
# All ours. In a round's first START_S everybody who has no body gets one, GAP_S apart (12 rounds of 5 bots, 30 Dec 2026: 60 bodies, no crash). A bot that was
# dropped to begin somewhere else (brain.in_the_way) has not fallen: PLACED_S.
START_S, GAP_S, PLACED_S = 20.0, 1.5, 15.0
# Longer than any round or break: then the log has gone quiet (another match, a host that was started again), and is no longer believed.
ROUND_S, BREAK_S = 300.0, 150.0
EVERY_S = 0.25                 # s between two looks into the log


class Rounds:
    def __init__(self, mode, log=None):
        self.log = hostlog.HostLog(log) if mode in MODES else None
        self.on, self.since, self.next = None, 0.0, 0.0

    def look(self, now=None):
        now = time.time() if now is None else now
        if not self.log or now < self.next:
            return False
        self.next = now + EVERY_S
        said = [m[1] for m in SAID.finditer(self.log.new())]
        if said:
            self.on, self.since = said[-1] == b'begins', now
        elif self.on is not None and now - self.since > (ROUND_S if self.on else BREAK_S):
            self.on = None
        return bool(said and self.on)

    def fate(self, now, fell, placed=None):
        """fell: when it lost its body; placed: when it was dropped to begin somewhere else, if it was and has had no body since."""
        if self.on is None:
            return None
        if not self.on:
            return WAITS
        if fell <= self.since or placed is not None and fell - placed < PLACED_S:
            return STANDS if now - self.since < START_S else None
        return LIES
