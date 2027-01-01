# SPDX-License-Identifier: GPL-2.0-or-later
"""What this session's match host writes into its log (ps4/d1-server), read as it grows: whose the zones are, when a round begins. A host on another machine leaves no
log here: then there is nothing to read, and the bots go by what they see themselves."""
import os

import session

BACK = 4_000_000               # bytes that are read at first: the match may have begun before the bots' program did


def path():
    """The log of this session's match host, or None."""
    run = session.run_folder()[0]
    return next((f for f in (os.path.join(run or '', *p) for p in (('boot', 'activity-host.log'), ('activity-host.log',))) if run and os.path.isfile(f)), None)


class HostLog:
    def __init__(self, log=None):
        self.log, self.at, self.rest = log or path(), None, b''

    def new(self):
        """The whole lines that were written since it was last asked."""
        if not self.log:
            return b''
        try:
            with open(self.log, 'rb') as f:
                size = f.seek(0, 2)
                if self.at is None or size < self.at:
                    self.at, self.rest = max(0, size - BACK), b''
                f.seek(self.at)
                new = f.read(size - self.at)
        except OSError:
            return b''
        self.at += len(new)
        lines, end, self.rest = (self.rest + new).rpartition(b'\n')          # (the last one may be half written)
        return lines + end
