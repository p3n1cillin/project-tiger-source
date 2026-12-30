#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-2.0-or-later
"""d1-rewards-table.py - fill ps4/fixtures/56578/progression/activity-rewards.tsv for every activity that pays XP.

    python -I d1-rewards-table.py [--check]

Reads only committed files (no private input):
  * ps4/d1-server/crates/d1-responder/data/social/activities.tsv: per activity index, its hash, level and
    completion flag's kind and sub, taken from the client's own unlock-flag table (d1-social-tables.py);
  * ps4/fixtures/56578/worlds/activities.tsv: its type and world;
  * ps4/fixtures/56578/progression/first-clear-xp.tsv: what a mission's first clear pays.
Rows 164 and 165 (hand-sourced, with their notes) are kept verbatim; every other row below the header is
regenerated. --check exits 1 when the committed file differs from what this would write.

Sourced: `subs` = the activity's own completion flag, kind 3, sub N set to 2 (flag row/sub from the client's table);
`-` when it has none. `xp`: see pay().
"""
import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(REPO, 'ps4', 'fixtures', '56578', 'progression', 'activity-rewards.tsv')
ACTS = os.path.join(REPO, 'ps4', 'd1-server', 'crates', 'd1-responder', 'data', 'social', 'activities.tsv')
WORLDS = os.path.join(REPO, 'ps4', 'fixtures', '56578', 'worlds', 'activities.tsv')
FIRST = os.path.join(REPO, 'ps4', 'fixtures', '56578', 'progression', 'first-clear-xp.tsv')

KEEP = (164, 165)
HEADER_END = 'activity\tname\t'


def tsv(path):
    return [l.rstrip('\n').split('\t') for l in open(path, encoding='utf-8') if l.strip() and not l.startswith('#')]


def lowest_levels(acts, worlds):
    """The level of the easiest story or quest copy of each world."""
    low = {}
    for a, r in acts.items():
        if r[11] in ('Story', 'Quest') and a in worlds:
            low[worlds[a][1]] = min(int(r[2]), low.get(worlds[a][1], 99))
    return low


def pay(level, type_name, kind, world, own, first, low):
    """(xp column, source) of an activity, by Project Golden Age's rules (its server/config/xp-rules.yaml, measured in the
    original game); None when it pays no XP: Raids, Challenge of the Elders and the cutscenes."""
    if kind == 'ACTIVITY_TYPE_NIGHTFALL':
        return '3500!', 'every Nightfall'
    if type_name == 'Strike':
        return '2500', 'every strike'
    if type_name == 'Prison of Elders':
        return '2400!', 'the end of the match'
    if type_name not in ('Story', 'Quest') or kind == 'CREDITS' or kind == 'STORY_CINEMATIC' and world != 'cine_speaker':
        return None
    xp, source = first.get(world, ('3500', 'stand-in'))
    if level >= 42 and low[world] < level:
        return '2500!', 'every heroic story mission'
    if not own:
        return '500!', 'a repeat clear, as no flag tells the first'
    return f'{xp}/{0 if kind == "STORY_CINEMATIC" else 500}', f'its first clear ({source}) / a repeat'


def reputation(name, type_name, level):
    """The reputation column, by Project Golden Age's rules (its server/config/reputation-rules.yaml): 40 for a strike and 120
    for a heroic one from community summaries, 25 for the level 28 Prison of Elders measured in the original game."""
    if type_name == 'Strike':
        return f'faction_fotc_vanguard:{120 if "Heroic" in name else 40}'
    return 'faction_fotc_vanguard:25' if type_name == 'Prison of Elders' and level == 28 else '-'


def build():
    text = open(OUT, encoding='utf-8').read().splitlines()
    head = []
    for line in text:
        if line.startswith(HEADER_END):
            head.append(line)
            break
        head.append(line)
    kept = {int(l.split('\t')[0]): l for l in text if l and not l.startswith('#') and l.split('\t')[0].isdigit()
            and int(l.split('\t')[0]) in KEEP}
    acts = {int(r[0]): r for r in tsv(ACTS)[1:]}
    worlds = {int(r[0]): (r[3], r[4]) for r in tsv(WORLDS)[1:]}
    first = {r[0]: (r[1], r[2]) for r in tsv(FIRST)[1:]}
    low = lowest_levels(acts, worlds)
    rows = [kept[a] for a in KEEP]
    for a, r in sorted(acts.items()):
        if a in KEEP or a not in worlds:
            continue
        level, row, kind, sub, name = int(r[2]), int(r[6]), int(r[7]), int(r[8]), r[12]
        own = kind == 3 and sub >= 0
        flag = f'own completion flag (row {row})' if own else 'no completion flag'
        paid = pay(level, r[11], worlds[a][0], worlds[a][1], own, first, low)
        if paid:
            rep = reputation(name, r[11], level)
            source = f'{flag}; xp Golden Age, {paid[1]}' + ('; reputation Golden Age' if rep != '-' else '')
            rows.append('\t'.join([str(a), name, f'{sub}=2' if own else '-', paid[0], rep, '-', '-', 'stand-in', source]))
    return '\n'.join(head + rows) + '\n'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    new = build()
    old = open(OUT, encoding='utf-8', newline='').read().replace('\r\n', '\n')
    if a.check:
        sys.exit(0 if new == old else 1)
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write(new)
    print(f'wrote {OUT}')


if __name__ == '__main__':
    main()
