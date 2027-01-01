# SPDX-License-Identifier: GPL-2.0-or-later
"""What this session's match host writes into its log (ps4/d1-server), read as it grows: whose the zones are, when a round begins. A host on another machine leaves no
log here: what it tells the bots' program instead (pvp_fill in discord-status.json, a hosted match that bots fill) is read as the same lines. Without either there is
nothing to read, and the bots go by what they see themselves."""
import json
import os

import session

BACK = 4_000_000               # bytes that are read at first: the match may have begun before the bots' program did


def path():
    """The log of this session's match host, or None."""
    run = session.run_folder()[0]
    return next((f for f in (os.path.join(run or '', *p) for p in (('boot', 'activity-host.log'), ('activity-host.log',))) if run and os.path.isfile(f)), None)


def status_path():
    """The file with what a hosted server tells this PC, or None."""
    run = None if os.environ.get('D1_DISCORD_STATUS_FILE') else session.run_folder()[0]
    return os.environ.get('D1_DISCORD_STATUS_FILE') or (os.path.join(run, 'discord-status.json') if run else None)


def lines(row, was):
    """What is new in `row` (pvp_fill) since `was`, as the host's log has it. Its sides are 0, this player's, and 1."""
    out, same = [], was.get('round_id') == row.get('round_id')
    was = was if same else {}
    if not same:
        out.append('host 0x0 lifetime 0 -> 1')
    now, before = ((r.get('round', 0), r.get('playing', False)) for r in (row, was))
    if now[0] and now != before:
        out.append(f'host 0x0 round {now[0]} ' + ('begins' if now[1] else 'to ?'))
    if row.get('goals') and row['goals'] != was.get('goals'):
        out.append(f"host 0x0 goals {row['goals']}")
    return ''.join(f'crucible: {line}\n' for line in out).encode()


class HostLog:
    def __init__(self, log=None):
        self.told = status_path() if log is None and os.environ.get('CB_SERVER_FILL') == '1' else None
        self.log, self.at, self.rest, self.row = None if self.told else log or path(), None, b'', {}

    def _told(self):
        try:
            with open(self.told, encoding='utf-8-sig') as f:
                row = json.load(f).get('pvp_fill')
        except (OSError, ValueError, AttributeError):
            return b''
        if not isinstance(row, dict):
            return b''
        was, self.row = self.row, row
        return lines(row, was)

    def new(self):
        """The whole lines that were written since it was last asked."""
        if self.told:
            return self._told()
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
