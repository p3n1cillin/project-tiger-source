# SPDX-License-Identifier: GPL-2.0-or-later
"""Build the hand-played Divide and Dock 13 lists from the existing dialogue/film lists.

The hand path waits for pilot reports between flight phases. Use the row
layouts in row_encoders.rs and the same named actors as the story script.
"""
from pathlib import Path
from runpy import run_path
from struct import pack, pack_into

MISSION = Path(__file__).resolve().parents[2] / 'ps4/fixtures/56578/mission'
DIVIDE, DOCK = 0x9243DFFB, 0x062DD95D
NONE = 0x811C9DC5


def hash_name(name):
    h = NONE
    for c in name.encode('ascii'):
        h = ((h * 16777619) & 0xffffffff) ^ c
    return h


def ref(bundle=NONE, kind=255, index=65535):
    return pack('<IHH', bundle, kind, index)


def pilot(path, stage, loads):
    # A new command cookie only on departure. Repeating the incoming cookie
    # while unloading preserves the pilot's progress.
    a = bytearray(2312)
    gone = stage == 'gone'
    pack_into('<IBBB', a, 0, 2 if gone else 1, 0 if gone else 255, 0, int(not gone))
    for pos in range(8, 40, 8):
        pack_into('<I', a, pos, NONE)
    a[80:92] = ref() + bytes([255]) * 4
    if gone:
        return a
    # Place at marker zero before the first snap command is processed.
    # Keep this binding stable across commands in the same incarnation.
    a[80:92] = ref(DIVIDE, 56, path) + pack('<I', 0)
    exiting = stage == 'exit'
    commands = [7, 3, 9] if exiting else [0, 9, 3, 7]
    pack_into('<III', a, 0xb0, 2 if exiting else 1, 0, len(commands))
    for i, kind in enumerate(commands):
        pos = 0xc0 + 64 * i
        pack_into('<I', a, pos, kind)
        at = pos + 16
        if kind in (0, 3):
            a[at:at + 8] = ref(DIVIDE, 56, path + int(exiting))
            if kind == 3 and not exiting:
                pack_into('<IB', a, at + 8, 1, 1)
        elif kind == 9:
            pack_into('<II', a, at, hash_name('dropship'), hash_name('exit_25' if exiting else 'enter_45'))
            a[at + 12:at + 22] = ref() + b'\xff\xff'
        elif kind == 7:
            pack_into('<I4f', a, at, hash_name('doors'), *([float(not exiting)] * 4))
    if stage in ('unload', 'exit') and loads:
        pack_into('<I', a, 0x8c0, len(loads))
        for i, squad in enumerate(loads):
            a[0x8c4 + i * 8:0x8cc + i * 8] = ref(DIVIDE, 1, squad)
        pack_into('<I', a, 0x904, 1)
    return a


def squad(cells, placed, carried=False, objective=None):
    # Explicit empty rosters keep default spawns from racing the scripted ones.
    b = bytearray(124)
    for at in (0, 8, 80, 88):
        b[at:at + 8] = ref()
    if objective:
        b[:8] = ref(DOCK, 3, 4)
    for at in (76, 120):
        pack_into('<I', b, at, NONE)
    pack_into('<I', b, 44, len(cells))
    if placed:
        pack_into('<' + 'H' * len(cells), b, 48, *cells)
        pack_into('<II', b, 68, 2, NONE)
        b[116:118] = bytes([255, 3 if carried else 0])
    else:
        pack_into('<I', b, 96, 1)
        b[104:112] = bytes([255]) * 8
    return b


# A complete sensor list is installed at every step. Carry the actors,
# but only issue each Breach dialogue start in its own list.
DIALOGUE = {9: 'agr-wall-done', 10: 'agr-b-light-armed', 14: 'agr-b-light-up',
            15: 'agr-b-system', 17: 'agr-b-coming', 18: 'agr-b-get-weapon2-c'}


def dialogue_once(name, text):
    lines = []
    for line in text.splitlines():
        if line.startswith('0x3c2f5ed5 0x5 '):
            parts = line.split()
            cue = DIALOGUE.get(int(parts[2]))
            if cue and name != cue + '.txt' and len(parts) > 6 and parts[6].startswith('ffffff3f01'):
                line = ' '.join(parts[:5])
        lines.append(line)
    return '\n'.join(lines) + '\n'


def listing(source, changes):
    out = []
    pending = dict(changes)
    for line in (MISSION / source).read_text(encoding='utf8').splitlines():
        p = line.split()
        if line.startswith('0x'):
            key = tuple(int(x, 0) for x in p[:3])
            if key in pending:
                replacement = pending.pop(key)
                line = ' '.join(p[:5])
                if replacement:
                    tag, value = replacement
                    line += ' ' + tag + ' ' + value.hex()
        out.append(line)
    if pending:
        raise ValueError(f'{source}: missing rows {list(pending)}')
    return '\n'.join(out) + '\n'


def performance(action, cue=None):
    # Same 48-byte kind-40 layout as row_encoders.rs. Keep generation one
    # when adding the cue so the client continues the current animation.
    key = NONE if not action else int(action, 16) if action.startswith('0x') else hash_name(action)
    data = pack('<III', key, NONE, int(bool(action)))
    if cue is not None:
        data += pack('<III', 1, key, cue)
    return '0x80800556', data.ljust(48, b'\0')


def light_up():
    breach = 0xfc0e45a3
    actor = run_path(str(Path(__file__).with_name('d1-member-states.py')))['member']
    present = actor(1)
    removed = bytearray(actor(2))
    removed[4] = removed[6] = 0
    nests = [line.split() for line in (MISSION / 'agr-nests.tsv').read_text().splitlines()
             if line.strip() and not line.startswith('#')]
    # Reuse the dialogue and light states. The console still requires its
    # trigger. All later cues move with it if the player pauses.
    for phase, base, elapsed in [
        ('light-armed', None, -1), ('light-up', None, 0),
        ('ghost-flight', 'light-up', 1),
        ('crawl-a', 'light-up', 6), ('system', None, 7.8),
        ('crawl-b', 'system', 11), ('lamps', None, 15.3),
        ('scatter', 'lamps', 19), ('run', 'lamps', 20),
        ('chase', 'lamps', 21), ('swing', 'lamps', 22),
        ('coming', None, 22.8), ('get-weapon2-c', None, 25.4),
        ('got-weapon-c', None, None),
    ]:
        done = elapsed is None
        rows = {}
        for group in (77, 86):
            rows[breach, 1, group] = '0x8080071E', squad([0], not done)
        for member, machine, _, action, delay in nests:
            cue = hash_name('begin_action') if not done and elapsed >= int(delay) else None
            rows[breach, 2, int(member)] = '0x80800868', removed if done else present
            rows[breach, 40, int(machine)] = performance(None if done else action, cue)
        if elapsed != -1:
            rows[breach, 1, 94] = '0x8080071E', squad([0], not done)
            rows[breach, 2, 95] = '0x80800868', removed if done else present
            # JOIN111 dispatched movement after the member had bound.
            rows[breach, 40, 125] = performance(None if done or elapsed == 0 else 'nux_breach_test',
                                               0x7A3E66D9 if not done and elapsed >= 21 else None)
        yield f'agr-b-{phase}.txt', listing(f'agr-b-{base or phase}.txt', rows)


def encounters():
    # The scripted highway creates these objects at the transition to slice 112.
    # Use the same plain object layout as the flare, with no device commands.
    data = (MISSION / 'agr-divide17-drop2-activate-control.txt').read_text(encoding='utf8')
    template = next(line.split()[6] for line in data.splitlines() if line.startswith('0x9243dffb 0x4 2 '))
    objects = {(0xecf574b5, 4, n): ('0x808007d9', bytes.fromhex(template)) for n in range(6, 28)}
    for name in ['agr-step3t.txt', 'agr-highway-line.txt', 'agr-highway-nag.txt', 'agr-wall-done.txt']:
        yield name, listing(name, objects)

    yield from light_up()

    sizes = {}
    for line in (MISSION.parent / 'scripts/squad-sizes.tsv').read_text(encoding='utf8').splitlines():
        if line.startswith('0x'):
            group, name, counts = line.split()[:3]
            if int(group, 16) in (DIVIDE, DOCK):
                sizes[name] = [int(n) for n in counts.split(',')]
    # Each pilot has a distinct enter/exit pair. Only ships one and four
    # have identified passenger groups in the story script.
    flights = [(4, 76, [14]), (6, 78, []), (8, 80, []), (10, 82, [15, 16])]
    templates = ['agr-divide17-drop2-activate-control.txt', 'agr-divide17-incoming.txt',
                 'agr-divide17-ships.txt', 'agr-divide17-drop2-exit-candidate.txt',
                 'agr-divide-objective20-m52-disarm39.txt']
    for label, source, first, rest, sniper, shanks in [
        ('flare', 0, None, None, False, False),
        ('arrival', 1, 'enter', None, False, False),
        ('first-drop', 2, 'unload', None, False, False),
        ('formation', 3, 'exit', 'enter', False, False),
        ('sniper', 3, 'exit', 'enter', True, False),
        ('second-drop', 3, 'gone', 'unload', True, False),
        ('depart', 3, 'gone', 'exit', True, False),
        ('clear-sky', 3, 'gone', 'gone', True, False),
        ('shanks', 3, 'gone', 'gone', True, True),
        ('find-ship', 4, 'gone', 'gone', True, True),
    ]:
        rows = {}
        for ship, path, loads in flights:
            stage = first if ship == 4 else rest
            # A named pilot creates its own Skiff. A generic body here made
            # every live ship squad report two actors, one without orders.
            rows[DIVIDE, 1, ship] = '0x8080071E', squad([0], stage not in (None, 'gone'))
            if stage:
                rows[DIVIDE, 2, ship + 1] = '0x80800868', pilot(path, stage, loads)
            else:
                # An inactive pilot has no actor value in the hand list.
                rows[DIVIDE, 2, ship + 1] = None
            for n in loads:
                cells = sizes[{14: 'sq_fallen_m0_drop_1', 15: 'sq_fallen_m0_drop_2', 16: 'sq_fallen_m0_drop_2_b'}[n]]
                rows[DIVIDE, 1, n] = '0x8080071E', squad(cells, stage in ('unload', 'exit', 'gone'), carried=True)
        for n, cells, on in [(17, sizes['sq_fallen_m0_upgrade'], shanks), (18, [1, 1, 1], shanks), (19, [1], sniper)]:
            # The shanks step is optional for a player already at the exit.
            spawn = label == 'sniper' if n == 19 else label in ('shanks', 'find-ship')
            rows[DIVIDE, 1, n] = '0x8080071E', squad(cells if spawn else [0] * len(cells), on)
        rows[DIVIDE, 29, 31] = '0x80800463', pack('<II', int(not shanks), int(not shanks))
        yield 'agr-flight-' + label + '.txt', listing(templates[source], rows)

    # Initial room and both reinforcement rosters follow the 56578
    # squad encoder's AGR example. Preserve the ship removal in the last list.
    for phase, (label, base) in enumerate([
        ('entry', 'agr-dock13-obj20-arm40.txt'), ('room', 'agr-dock13-obj23-m60-arm41.txt'),
        ('first', 'agr-dock13-assign-1112.draft.txt'), ('second', 'agr-dock13-assign-1112.draft.txt'),
        ('cleared', 'agr-dock13-cleared.txt'), ('outro', 'agr-outro104-clear26-request105.draft.txt'),
    ]):
        rows = {}
        # Place the reinforcement actors before assigning their tasks.
        # Dock 13 sets the objective revision once. Both reinforcements
        # must be assigned when it changes (sense52/53). Waiting a fixed
        # interval to attach the second squad missed that activation.
        for n, cells, start in [(5, [1, 1], 0), (6, [1], 0), (7, [1, 1, 1], 0),
                                (8, [1], 1), (9, [1], 1), (10, [1], 1),
                                (11, sizes['sq_m0_fallen_1'], 2), (12, sizes['sq_m0_fallen_2'], 2)]:
            rows[DOCK, 1, n] = '0x8080071E', squad(cells if phase <= start else [0] * len(cells), phase >= start or n >= 11, objective=n >= 11 and phase >= start)
        if phase >= 2:
            # seq_ambush_finalroom
            rows[0x3c2f5ed5, 5, 42] = '0x808029A1', bytes.fromhex('ffffff3f01') + bytes(27)
        for n in (16, 17):
            rows[DOCK, 29, n] = '0x80800463', pack('<II', int(phase < 2), int(phase < 2))
        yield 'agr-hangar-' + label + '.txt', listing(base, rows)


def build():
    generated = dict(encounters())
    for line in (MISSION / 'agr-steps-hand-played.txt').read_text().splitlines():
        if line.startswith('164 '):
            name = line.split()[3]
            if name in generated:
                yield name, dialogue_once(name, generated.pop(name))
    if generated:
        raise ValueError(f'Unscheduled lists: {list(generated)}')


if __name__ == '__main__':
    for filename, text in build():
        (MISSION / filename).write_text(text, encoding='utf8')
