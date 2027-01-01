# SPDX-License-Identifier: GPL-2.0-or-later
"""Not walking off cliffs: what a bot does at an edge, and what everybody learns from somebody's fall.

  look(...)   from what the rays say of the ground ahead: go, slow down, or stop
  Falls       where somebody went over an edge and died: kept for each world (falls-<world>.json, yours, never in the repository). Nobody walks
              toward such a place again without a way over the map that leads there, and ways are found round it

The numbers are ours. Nothing here reads or writes the game: it is told where everybody is."""
import json
import math
import os

PROBES = (1.5, 3.5)           # m ahead where the ground is looked for: one step, and as far as a sprint gets before the answer is in
STEP_DOWN, DEEP = 2.5, 5.0    # m: more than this at the next step is an edge; more than this further on is one to slow down for
FAST = 3.0                    # m/s: from here on a stop needs a push back


def look(drops, speed, known=False):
    """'go', 'slow', 'stop' or 'back'. drops: how far down the ground is at each of PROBES, None for none found. known: somebody fell to their death
    right ahead."""
    at_step, further = drops
    if known or at_step is None or at_step > STEP_DOWN:
        return 'back' if speed > FAST else 'stop'
    if further is None or further > DEEP:
        return 'slow'
    return 'go'


class Falls:
    HEIGHT = 5.0              # m below the last step on the ground: they did not die up there
    AIR = -4.0                # m/s: faster down than any stairs
    WIDE = 3.5                # m from such a place
    KEPT = 200

    def __init__(self, path=None):
        self.path, self.edges, self.seen, self.foot = path, [], {}, {}
        try:
            with open(path, encoding='utf-8') as f:
                self.edges = [tuple(map(float, p[:3])) for p in json.load(f)['edges']]
        except (OSError, TypeError, ValueError, KeyError):
            pass

    def see(self, i, now, at):
        """Somebody is there now."""
        last = self.seen.get(i)
        if last and now - last[0] < 0.1:
            return
        at = tuple(float(v) for v in at[:3])
        fresh = not last or now - last[0] > 1.0 or math.dist(last[1], at) > 45.0 * (now - last[0])       # (just come, or put somewhere else)
        if fresh or (at[2] - last[1][2]) / (now - last[0]) > self.AIR:
            self.foot[i] = at
        self.seen[i] = (now, at)

    def died(self, i):
        """Somebody is dead: the edge they went over, now known to all; None when it was no fall."""
        last, foot = self.seen.pop(i, None), self.foot.pop(i, None)
        if not last or not foot or foot[2] - last[1][2] < self.HEIGHT:
            return None
        edge = tuple(round(v, 1) for v in foot)
        if not any(math.dist(edge, p) < 1.5 for p in self.edges):
            self.edges = [*self.edges, edge][-self.KEPT:]
            if self.path:
                try:
                    with open(self.path + '.new', 'w', encoding='utf-8') as f:
                        json.dump({'edges': self.edges}, f, separators=(',', ':'))
                    os.replace(self.path + '.new', self.path)
                except OSError:                      # (somebody else has it open: it is known for now, and written with the next one)
                    pass
        return edge

    def ahead(self, at, way):
        """Is there one that way? way: (x, y), one long."""
        for p in self.edges:
            dx, dy = p[0] - at[0], p[1] - at[1]
            if abs(p[2] - at[2]) < 3.0 and math.hypot(dx, dy) < self.WIDE and dx * way[0] + dy * way[1] > -0.5:
                return True
        return False

    def avoid(self, a, reach=80.0):
        """Those round a place, as the planner takes them."""
        return [(p[0], p[1], 2.0) for p in self.edges if math.dist(p[:2], a[:2]) < reach]
