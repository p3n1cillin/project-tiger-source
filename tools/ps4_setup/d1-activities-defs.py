# SPDX-License-Identifier: GPL-2.0-or-later
"""Write the activity framework's definitions: every strike, raid and arena, and the Crucible.

    d1-activities-defs.py [--scripts DIR] [--community FILE] [--dir ps4/fixtures/56578/activities]

Reads, beside `--dir`:
- `catalog.json` (tools/ps4_setup/d1-activities-export.py: Bungie's manifest);
- `sequences/*.json` (tools/ps4_setup/d1-activity-sequence.py: the live captures);
- `activity-options.json` and `../characters/activity-rule-programs.json` (`d1-oracle
  content-tables`: the owned 56578 content), for what each Crucible playlist's option tags set;
- `mode-records.tsv` and `mode-options.tsv` (the same), for which of our modes plays each of the game's own mode records, and for the
  record's own limits and points;
- `activity-modes.tsv` (the same), for each playlist's own record and how many players its match holds;
- `match-options.tsv` (the same), for the limits a player can choose in the lobby of a Private Match;

and two local inputs that never enter the repository:
- `--scripts`: Blam Network's restored 56578 scripts (Fukugen Daihon, unlicensed). Only
  identifiers are taken: each strike root's `@activity`, `@activity_bundle`, phase row names in
  lifetime order, the region each `@phase` names and which phase files carry `@hard_wipe()`. No
  script text. Without it the script blocks are left out.
- `--community`: the Cryptarch guide's `activityPageData.json` (nruble/cryptarch-guide, GPL-3.0).
  Only its raid loot tables are used (section titles and item hashes), labelled `community`.

Writes `definitions/strikes.json`, `definitions/raids.json`, `definitions/arenas.json` and
`crucible.json`. What is not the game's own data is labelled where it is written (the KNOWLEDGE
tables below), and `needs_evidence` lists what is missing. The note
notes/ps4-56578-strikes-raids-crucible-2026-11-05.md explains the sources.
"""
import argparse
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import d1paths  # noqa: E402  sibling: local paths from D1_ROOT or paths.json
# Local inputs resolve when used (D1_ROOT / paths.json), so importing this file never needs them.
SCRIPTS_BELOW = 'Blam-Network_tiger/packages/fukugen-daihon/destiny1/v56578_17_04_12_1251_evil'
COMMUNITY_BELOW = 'nruble_cryptarch-guide/public/data/activityPageData.json'
CFG = {'scripts': None}


def fnv1(s):
    h = 0x811C9DC5
    for b in s.encode():
        h = ((h * 0x01000193) & 0xFFFFFFFF) ^ b
    return h


def ev(kind, source=''):
    return {'kind': kind, 'source': source}


COMMUNITY_SRC = 'nruble/cryptarch-guide activityPageData.json (GPL-3.0): a community stand-in'
STAND_IN_SRC = ('placeholder so the framework runs; the authority is the content (the scoreboard '
                "definition's rules, the activity's own tags), not exported yet")

# ---------------------------------------------------------------------------------------------
# Strikes
# ---------------------------------------------------------------------------------------------

# name -> (id, restored script folder under es/ or None, capture sequence or None, boss (D1
# knowledge) or None). The script mapping for the scripted five is checked below against the
# live capture: the PAH serves the root bundle's group, fnv1 of the bundle name.
STRIKES = {
    "The Devils' Lair": ('strike-the-devils-lair', 'cosmo/cosmo_portal1_activity', 'strike-the-devils-lair', 'Sepiks Prime'),
    'The Summoning Pits': ('strike-the-summoning-pits', 'moon/moon_portal_2', 'strike-the-summoning-pits', 'Phogoth, the Untamed'),
    'The Nexus': ('strike-the-nexus', 'venus/strike_1_activity', 'strike-the-nexus', 'Nexus Mind'),
    'The Undying Mind': ('strike-the-undying-mind', 'mars/mars_portal3_activity', 'strike-the-undying-mind', None),
    'The Shadow Thief': ('strike-the-shadow-thief', 'moon/strike_vampire', 'strike-the-shadow-thief', 'Taniks, the Scarred'),
    'The Will of Crota': ('strike-the-will-of-crota', None, 'strike-the-will-of-crota', 'Omnigul, Will of Crota'),
    "Winter's Run": ('strike-winters-run', 'venus/venus_portal_2', 'strike-winters-run', 'Draksis, the Winter Kell'),
    'Cerberus Vae III': ('strike-cerberus-vae-iii', 'mars/mars_portal_2', 'strike-cerberus-vae-iii', "Valus Ta'aurc"),
    'Dust Palace': ('strike-dust-palace', 'mars/mars_portal_1', 'strike-dust-palace', None),
    'Fallen S.A.B.E.R.': ('strike-fallen-saber', None, None, None),
    'Shield Brothers': ('strike-shield-brothers', None, None, "Valus Mau'ual and Valus Tlu'urn"),
    'The Sunless Cell': ('strike-the-sunless-cell', None, None, 'Alak-Hul, the Darkblade'),
    'Blighted Chalice': ('strike-blighted-chalice', None, None, 'Sylok, the Defiled'),
    'Echo Chamber': ('strike-echo-chamber', None, None, None),
    'Sepiks Perfected': ('strike-sepiks-perfected', None, None, 'Sepiks Perfected'),
    'The Wretched Eye': ('strike-the-wretched-eye', None, None, None),
    'The Abomination Heist': ('strike-the-abomination-heist', None, None, None),
}


def read_script(folder):
    """Identifiers of a restored root: @activity, bundle, phases (member order), regions,
    hard-wiped phases, start-only."""
    d = CFG['scripts'] / 'es' / folder
    root = next(p for p in sorted(d.glob('*.es')) if '@activity(' in p.read_text(encoding='utf-8', errors='replace'))
    text = root.read_text(encoding='utf-8', errors='replace')
    act = re.search(r'^@activity\("([^"]+)"', text, re.M).group(1)
    bundle = re.search(r'^@activity_bundle\("([^"]+)"', text, re.M)
    regions = dict(re.findall(r'^@phase\("([^"]+)",\s*"?([^")]+)"?\)', text, re.M))
    stems = {p.stem for p in d.glob('*.esp')}
    phases, wiped = [], set()
    for m in re.finditer(r'^(\w+)\s+(\w+)\s*$', text, re.M):
        if m.group(1) in stems:
            phases.append(m.group(2))
            if '@hard_wipe()' in (d / f'{m.group(1)}.esp').read_text(encoding='utf-8', errors='replace'):
                wiped.add(m.group(2))
    return {'activity': act, 'bundle': bundle.group(1) if bundle else root.stem, 'phases': phases,
            'start_only_stub': not phases}, regions, wiped


def strike_defs(catalog, sequences, scripts_ok):
    by_name = {}
    for r in catalog['activities']:
        if r['category'] in ('strike', 'nightfall', 'weekly_heroic', 'strike_playlist') and r['name'] in STRIKES:
            by_name.setdefault(r['name'], []).append(r)
    out = []
    for name, (sid, folder, seq_id, boss) in STRIKES.items():
        rows = by_name.get(name, [])
        hashes = sorted(r['hash'] for r in rows)
        bundles = sorted({r['bundle_hash'] for r in rows if r['bundle_hash']})
        # The skulls come with the playlist row a run is launched from; a strike allows Heroic or
        # Nightfall when one of its rows is in such a playlist (or is a Nightfall row).
        mine = set(hashes)
        heroic = any('Heroic' in p['name'] and mine & set(p['members']) for p in catalog.get('playlists', []))
        nightfall = any(r['category'] == 'nightfall' for r in rows)
        mods = (['Heroic'] if heroic else []) + (['Nightfall'] if nightfall else [])
        seq = sequences.get(seq_id) if seq_id else None
        need = []
        d = {'id': sid, 'name': name, 'kind': 'strike', 'activity_hashes': hashes, 'bundle_hashes': bundles,
             'fireteam': {'min': 1, 'max': max([r['max_party'] for r in rows] or [3])},
             'checkpoints': 'in_activity', 'modifiers': mods}
        script = regions = wiped = None
        if folder and scripts_ok:
            script, regions, wiped = read_script(folder)
            d['script'] = script
        if seq:
            d['sequence'] = seq_id
        encounters = []
        if script and not script['start_only_stub']:
            groups = {g for st in seq['stages'] for g in st['groups_first_served']} if seq else set()
            check = f"{fnv1(script['bundle']):#010x}"
            src = (f"restored 56578 script {script['bundle']} (identifiers only); the live PAH served its "
                   f"group {check} = fnv1('{script['bundle']}')" if check in groups else
                   f"restored 56578 script {script['bundle']} (identifiers only)")
            d['evidence'] = ev('script', src)
            for i, p in enumerate(script['phases']):
                encounters.append({
                    'id': p, 'name': p.replace('_', ' '), 'region': regions.get(p),
                    'begins_on': {'script_phase': p}, 'checkpoint': True, 'darkness': p in wiped,
                    'boss': boss if i == len(script['phases']) - 2 and boss else None,
                    'evidence': ev('script', f"@phase row {p}" + (', @hard_wipe' if p in wiped else '')),
                })
            if boss:
                need.append('which phase is the boss fight: taken as the next-to-last phase (the last is the outro)')
        elif seq:
            d['evidence'] = ev('live-capture', f"sequences/{seq_id}.json ({seq['evidence']['capture']}, 51539)")
            last = len(seq['segments']) - 1
            for s in seq['segments']:
                b = s['begins_on']
                encounters.append({
                    'id': f"segment-{s['index']}", 'name': f"capture segment {s['index']} ({s['duration_s']:.0f} s)",
                    'region': str(b['slice_entered']) if 'slice_entered' in b else None,
                    'begins_on': b, 'checkpoint': 'slice_entered' in b, 'darkness': s['index'] == last,
                    'boss': boss if s['index'] == last else None,
                    'evidence': ev('live-capture', f"opened at +{s['at_s']} s of the PAH session; segments split at "
                                   "new slice sets and at triggers after 45 s of quiet (a heuristic)"),
                })
            need += ['encounter boundaries inside a bubble (the segments are a heuristic over one solo run)',
                     'which segments are checkpoints and darkness zones (taken as: new slice sets; the last)']
            if script and script['start_only_stub']:
                need.append(f"the restored script {script['activity']} is a start-only stub upstream")
        else:
            d['evidence'] = ev('needs-evidence', 'no restored script and no live capture')
            encounters.append({'id': 'strike', 'name': name, 'begins_on': 'previous_complete', 'checkpoint': True,
                               'darkness': False, 'boss': boss,
                               'evidence': ev('needs-evidence', 'one encounter for the whole strike until a capture or script shows its stages')})
            need.append('the encounter sequence: no restored script, no live capture')
        if boss:
            need.append('boss name is D1 knowledge, not read from the game data')
        d['encounters'] = encounters
        d['rewards'] = [{'label': 'manifest activity rewards (union over the variants)',
                         'items': sorted({h for r in rows for g in r['rewards'] for h in g}),
                         'evidence': ev('manifest', 'DestinyActivityDefinition.rewards')}]
        d['needs_evidence'] = need
        out.append(d)
    return out


# ---------------------------------------------------------------------------------------------
# Raids
# ---------------------------------------------------------------------------------------------

# Encounter lists from D1 knowledge; `loot` names the Cryptarch guide section that holds the
# encounter's loot table (community). Crota's End's openings come from its live capture.
RAIDS = {
    'Vault of Glass': ('raid-vault-of-glass', None, 'Vault of Glass', [
        ('the-spire', 'Opening the Vault', None, None, False),
        ('confluxes', 'The Confluxes', None, 'Confluxes / Oracles', True),
        ('oracles', 'The Oracles', None, None, True),
        ('templar', 'The Templar', 'The Templar', 'Templar (Boss)', True),
        ('gorgons-labyrinth', "The Gorgons' Labyrinth", None, None, True),
        ('the-jump', 'The Glass Throne approach', None, None, False),
        ('gatekeepers', 'The Gatekeepers', None, 'Gatekeeper', True),
        ('atheon', "Atheon, Time's Conflux", "Atheon, Time's Conflux", 'Atheon (Boss)', True),
    ], 'vault-of-glass-reprised'),
    "Crota's End": ('raid-crotas-end', 'raid-crotas-end', "Crota's End", [
        ('the-abyss', 'The Abyss', None, 'The Abyss', True),
        ('the-bridge', 'The Bridge', None, 'The Bridge', True),
        ('ir-yut', 'Ir Yut, the Deathsinger', 'Ir Yut, the Deathsinger', 'Ir Y\u00fbt, the Deathsinger (Boss)', True),
        ('crota', 'Crota, Son of Oryx', 'Crota, Son of Oryx', 'Crota (Boss)', True),
    ], 'crotas-end-reprised'),
    "King's Fall": ('raid-kings-fall', None, "King's Fall", [
        ('hall-of-souls', 'The Hall of Souls', None, 'Hall of Souls (Chest)', True),
        ('tomb-ships', 'The Tomb Ships', None, None, False),
        ('annihilator-totems', 'The Annihilator Totems', None, 'Annihilator Totems (Chest)', True),
        ('warpriest', 'The Warpriest', 'The Warpriest', 'The Warpriest (Boss)', True),
        ('golgoroth', 'Golgoroth', 'Golgoroth', 'Golgoroth (Boss)', True),
        ('daughters', 'The Daughters of Oryx', 'The Daughters of Oryx', 'Daughters of Oryx (Boss)', True),
        ('oryx', 'Oryx, the Taken King', 'Oryx, the Taken King', 'Oryx, the Taken King (Boss)', True),
    ], 'kings-fall-reprised'),
    'Wrath of the Machine': ('raid-wrath-of-the-machine', None, 'Wrath of the Machine', [
        ('entering-the-wall', 'Entering the Wall', None, 'Entering the Wall (Chest)', True),
        ('vosik', 'Vosik, the Archpriest', 'Vosik, the Archpriest', 'Vosik, the Archpriest (Boss)', True),
        ('siege-engine', 'The Siege Engine', None, 'Siege Engine (Chest)', True),
        ('perfection-complex', 'The Perfection Complex', None, 'The Perfection Complex (Chest)', False),
        ('aksis', 'Aksis, Archon Prime', 'Aksis, Archon Prime', 'Aksis, Archon Prime (Boss)', True),
    ], 'wrath-of-the-machine-featured'),
}

# Crota's End: which capture segment opens which encounter (our reading of the run: the Abyss from
# the start, the Bridge with the new slice set, Ir Yut and Crota at the triggers that opened the
# last two long segments).
CROTA_SEGMENTS = {'the-abyss': 0, 'the-bridge': 2, 'ir-yut': 4, 'crota': 5}

# A raid's chests: its name here, the incident the client sends as it is opened (each has its own in 56578's catalogue,
# beside gather_material), whether the client was seen to send it (56578, when that chest was opened), and what it
# pays at level 42 (each raid's own artifacts). ⚠ 2732 to 2734 were NOT seen: they are read from their place in the catalogue, next to the first
# chest's. ⚠ Nor was Crota's (None): it is the one its own definition names.
# A Legendary engram for certain at level 42, at the Abyss, the Oracles and the Vault's first chest (Project Golden Age's
# raid-chest-loot.tsv, from destinygamewiki.com and swayegaming.blogspot.com); which of the eight is by lot.
LEGENDARY_ENGRAMS = [197430987, 2922774756, 1966937312, 3797169074, 1986458097, 2672986951, 738642123, 808079384]
VAULT_ARTIFACTS = [2038632600, 2038632602, 2038632603, 656520735, 656520732, 656520734, 418165613, 418165614, 418165615]
CROTA_ARTIFACTS = [2038632607, 2038632601, 2038632606, 656520730, 656520733, 656520731, 418165611, 418165612, 418165610]
RAID_CHESTS = {'Vault of Glass': [
    ('chest-entrance', 2731, True, VAULT_ARTIFACTS + [2810867465] + LEGENDARY_ENGRAMS),
    ('chest-hidden', 2732, False, VAULT_ARTIFACTS),
    ('chest-obvious', 2733, False, VAULT_ARTIFACTS),
    ('chest-vault', 2734, False, VAULT_ARTIFACTS),
    ('chest-templar', 2402, True, VAULT_ARTIFACTS),
], "Crota's End": [
    ('chest-hall', 2127, None, CROTA_ARTIFACTS),
]}
CHEST_SEEN = 'the client sent this incident as the chest was opened (56578); its name here is ours'
CHEST_NOT_SEEN = "NOT seen from the client: read from its place in 56578's incident catalogue, next to the first chest's; its name here is ours"
CHEST_NAMED = "NOT seen from the client: the incident the chest's own definition names in 56578; its name here is ours"


CHEST_LOOT = "lowlidev.com.au's raid loot pages (level 42): a community stand-in"


def raid_chests(name):
    return [{'id': cid, 'incident': incident,
             'rewards': [{'label': cid, 'items': items, 'evidence': ev('community', CHEST_LOOT)}],
             'evidence': ev('inferred', {True: CHEST_SEEN, False: CHEST_NOT_SEEN, None: CHEST_NAMED}[seen])}
            for cid, incident, seen, items in RAID_CHESTS.get(name, [])]


# The Vault of Glass before Age of Triumph (year 1 items), as a tester who played it to the end wrote it down (#2138); no second
# source. The community lists are Age of Triumph's (level 42). Left out: "any exotic weapon" (Atheon, the secret chest), since how
# often one came is not known, and a list has every piece equally likely.
VAULT_TESTER = "a tester's account of the original (#2138), no second source; items: the year 1 rows of the manifest"
VAULT_WEAPONS = [152628833, 3807770941, 892741686, 3695068318]  # Corrective Measure, Hezen Vengeance, Found Verdict, Praedyth's Revenge
VAULT_HARD_WEAPONS = [1603229152, 3892023023, 1267053937]  # Praedyth's Timepiece, Fatebringer, Praetorian Foil
VAULT_ARMOUR = [3833808556, 1835128980, 1698410142, 3367833896, 3851493600, 2504856474, 4079606241, 1883484055, 3267664569]  # chest, gloves, boots: Hunter, Titan, Warlock
VAULT_HELMETS = [1096028869, 2147998057, 2486746566]
VAULT_CLASS_ITEMS = [2237496545, 774963973, 991704636]
VAULT_MATERIALS = [1893498008] * 3 + [258181985] * 3  # Ascendant Energy, Ascendant Shards
VAULT_ATHEON = [3074713346, 2149012811, 671526060, 1202967480, 407626698]  # Atheon's Epilogue, Vision of Confluence, "Glass Minuet", XV0 "Timebreaker", Chatterwhite
VAULT_ATHEON_HARD = [346443849, 671526061]  # Vex Mythoclast, "Aspect of Glass"
VAULT_BOSS = (VAULT_WEAPONS + VAULT_ARMOUR, VAULT_HARD_WEAPONS + VAULT_HELMETS)
VAULT_YEAR_1 = {  # normal, and what hard adds
    'confluxes': (VAULT_ARMOUR, VAULT_HELMETS), 'oracles': VAULT_BOSS, 'templar': VAULT_BOSS, 'gatekeepers': VAULT_BOSS,
    'atheon': (VAULT_ATHEON, VAULT_HELMETS + VAULT_ATHEON_HARD),
}


# Crota's End before Age of Triumph: every piece has one row of the same name from year 1. Where each drops, and what only one of the two
# modes has, is a loot table a player kept on bungie.net from polls until February 2016 (#2156); how many materials is ours. Left out:
# exotic weapons, since how often one came is not known, and the Crux of Crota, which the responder draws by itself (crux.drop).
CROTA_SOURCE = "a player's loot table, from polls (bungie.net forum post 84639600, last edited 2 February 2016); the number of materials is ours; items: the year 1 rows of the manifest"
CROTA_CLASS_ITEMS = [4253790216, 1349707258, 2339580799]  # Shroud of Flies, Mark of the Pit, Bone Circlet
CROTA_GLOVES = [1736102875, 1462595581, 3148626578]  # Hunter, Titan, Warlock, as below
CROTA_CHEST_BOOTS = [1261228341, 186143053, 2450884227, 3786747679, 3009953622, 3549968172]
CROTA_HELMETS = [1311326450, 1898281764, 2477121987]
CROTA_MATERIALS = [616706469] * 3 + [769865458] * 3  # Radiant Energy, Radiant Shards
CROTA_YEAR_1 = {  # both modes, what hard adds, what only normal has
    'the-abyss': (CROTA_GLOVES, [868574327], []),  # Oversoul Edict
    'the-bridge': (CROTA_CHEST_BOOTS, [4144666151], []),  # Abyss Defiant
    'ir-yut': (CROTA_CLASS_ITEMS, [], []),
    'crota': (CROTA_HELMETS + [1906496743, 3269301481],  # Cryptographic, the emblem "Crota's End"
              [437329200, 4252504452, 1906496742, 3458901840, 845577225],  # Word of Crota, Fang of Ir Yût, Glowhoo, "Bane of Dark Gods", S-13 "Graverobber"
              [1267147308, 3615265777, 560601823, 788203480, 2361858758, 3458901841]),  # Light of the Abyss, Swordbreaker, Black Hammer, Song of Ir Yût, Hunger of Crota, "Light in the Abyss"
}
# Raid -> what its encounters paid in year 1, its chests, the materials beside each, and where that is from.
YEAR_1 = {'Vault of Glass': (VAULT_YEAR_1, VAULT_CLASS_ITEMS, VAULT_MATERIALS, VAULT_TESTER),
          "Crota's End": (CROTA_YEAR_1, [], CROTA_MATERIALS, CROTA_SOURCE)}


def loot_by_level(d, levels):
    """`levels`: activity hash -> level. The lists that are there are for level 42; the others get year 1's. The hard mode is the one
    above the lowest level."""
    encounters, chest, materials, source = YEAR_1[d['name']]
    of = lambda want: sorted(h for h, level in levels.items() if want(level))
    low = min(levels.values())
    normal, hard, triumph = of(lambda n: n == low), of(lambda n: low < n < 42), of(lambda n: n >= 42)
    rows = {e['id']: e for e in d['encounters']}
    if 'rewards' in rows.get('confluxes', {}):  # the section is "Confluxes / Oracles"; the Oracles paid the artifacts too (lowlidev)
        rows['oracles']['rewards'] = [{**r, 'items': r['items'] + VAULT_ARTIFACTS + LEGENDARY_ENGRAMS} for r in rows['confluxes']['rewards']]
    for r in rows.get('the-abyss', {}).get('rewards', []):
        r['items'] = r['items'] + [h for h in LEGENDARY_ENGRAMS if h not in r['items']]
    year_1 = lambda label, hashes, items: {'label': label, 'activity_hashes': hashes, 'items': items + materials, 'evidence': ev('community', source)}
    for row, (base, more, *only) in [(rows[k], v) for k, v in encounters.items()] + [(c, (chest, [])) for c in d.get('chests', [])]:
        row['rewards'] = [{'label': r['label'], 'activity_hashes': triumph, **{k: v for k, v in r.items() if k != 'label'}} for r in row.get('rewards', [])]
        row['rewards'] += [year_1('year 1, normal', normal, base + sum(only, [])), year_1('year 1, hard', hard, base + more)]


# King's Fall and Wrath of the Machine below their 390 Light modes, all of them at level 42: the manifest's own source of an item tells
# which mode it is for (King's Fall 300-320 and 319-335 Light, Wrath 365-385 and 380-400, beside the Raid Reprise's 365-400). Where each
# piece drops and the Moldering Shards are Project Golden Age's (docs/catalogs/raid-chest-loot.tsv, from destiny.fandom.com "King's Fall",
# bungie.net forum post 162288648 and destinypedia.com "Wrath of the Machine"). Ours: five Wormspore (it has 3 to 7), King's Fall's hard
# mode paying at the same places, its ship only there. EX MACHINA~ is Heroic's by Destinypedia, though its source has a 365-385 row too.
LATER_SOURCE = "Project Golden Age's raid-chest-loot.tsv (wiki and forum pages); items by the manifest's sources; hard King's Fall's places are ours"
KINGS_NORMAL, KINGS_HARD = 1733556769, 3534581229
WRATH_NORMAL, WRATH_HEROIC = 260765522, 1387993552
SHARD, WORMSPORE, KEY_FRAGMENT = 3842845801, 3164836592, 2206724918
KINGSBANE, KINGS_SHELL = 2372257458, 3542867423
KINGS_FALL = {  # encounter: normal, hard (the Harrowed pieces), both
    'hall-of-souls': ([], [], [2810867465, SHARD] + [WORMSPORE] * 5),
    'annihilator-totems': ([3042333086], [3042333087], [KINGS_SHELL, SHARD, SHARD]),  # Midha's Reckoning
    'warpriest': ([3919765141, 1551744702, 1397524040], [3919765140, 1551744703, 1397524041], [SHARD, SHARD]),  # Defiance of Yasmin, Qullim's Terminus, Elulim's Frenzy
    'golgoroth': ([217447095, 3176903681, 1601524313, 2302693613, 3907799187, 2549035183, 521951204, 372855004, 2028036494],  # gauntlets, chest, boots: Titan, Hunter, Warlock
                  [217447094, 3176903680, 1601524312, 2302693612, 3907799186, 2549035182, 521951205, 372855005, 2028036495], [SHARD, SHARD]),
    'daughters': ([130578780, 2242715338, 1658688593, 2201079123],  # class items, Silence of A'arn
                  [130578781, 2242715339, 1658688592, 2201079122], [SHARD, SHARD]),
    'oryx': ([1245063910, 3471865172, 1846107925, 130578780, 2242715338, 1658688593, 1457207757, 2536361593, 2918358302, 962497238],  # helmets, class items, primaries
             [1245063911, 3471865173, 1846107924, 130578781, 2242715339, 1658688592, 1457207756, 2536361592, 2918358303, 962497239, 885685675],  # and Agonarch Karve
             [KINGSBANE, SHARD, SHARD]),
}
WRATH_ARTIFACTS = [210497928, 2242042666, 117392811]  # SIVA Core, Shard, Capsule
WRATH = {
    'vosik': [2011530290, 691310312, 1680970217, 3598793896, 2125403517, KEY_FRAGMENT],  # boots, ETHER NOVA~, QUANTIPLASM~
    'siege-engine': [3976262648, 2903199470, 2503707047, 307172368, 1823306242, 2679967697, 1784034858] + WRATH_ARTIFACTS,  # gauntlets, chest, SOUND AND FURY~
    'perfection-complex': WRATH_ARTIFACTS + [2436994447],  # Infection Shell
    'aksis': [3138343137, 661529959, 1299613398, 3529294925, 1047302227, 155972844, 621603243, 2542033072, KEY_FRAGMENT],  # helmets, class items, GENESIS CHAIN~, CHAOS DOGMA~
}
# Vosik Core, Siege Engine Tech and Aksis Core, which the Iron Lords at Felwinter Peak take for Glimmer. Ours: whose each is goes by
# its name alone, and that every clear gives one; no source says how often they dropped.
WRATH_CORES = {'vosik': 1643537485, 'siege-engine': 3386992477, 'aksis': 3737627702}
CORE_SOURCE = "the item's own name; that every clear gives one is ours"
# What only the Raid Reprise gives: the Adept weapons and the Age of Triumph Ornament.
REPRISE_ONLY = {1665465325, 2706628142, 4274184111, 46152726, 3974974481}


def loot_by_mode(d):
    """The lists that are there are the 390 Light modes'; the earlier ones of the same level get their own."""
    def rows(e, before):
        both = lambda i: KINGS_FALL[e['id']][i] + KINGS_FALL[e['id']][2]
        if d['name'] == "King's Fall":
            return [('year 2, normal', KINGS_NORMAL, both(0)), ('year 2, hard', KINGS_HARD, both(1))]
        return [('year 3, normal', WRATH_NORMAL, WRATH[e['id']]), ('year 3, heroic', WRATH_HEROIC, [h for h in before if h not in REPRISE_ONLY])]
    loot = KINGS_FALL if d['name'] == "King's Fall" else WRATH
    latest = [h for h in d['activity_hashes'] if h not in (KINGS_NORMAL, KINGS_HARD, WRATH_NORMAL, WRATH_HEROIC)]
    for e in d['encounters']:
        if e['id'] in loot:
            before = e['rewards']
            e['rewards'] = [{'label': r['label'], 'activity_hashes': latest, 'items': r['items'], 'evidence': r['evidence']} for r in before]
            e['rewards'] += [{'label': label, 'activity_hashes': [h], 'items': items, 'evidence': ev('community', LATER_SOURCE)}
                             for label, h, items in rows(e, before[0]['items'])]
        if d['name'] != "King's Fall" and e['id'] in WRATH_CORES:
            e['rewards'] += [{'label': 'for the Iron Lords', 'items': [WRATH_CORES[e['id']]], 'evidence': ev('stand-in', CORE_SOURCE)}]


# The project's own raid scripts (ps4/scripts/56578/<folder>); read from the repo, not the third-party tree.
RAID_SCRIPTS_DIR = ROOT / 'ps4' / 'scripts' / '56578'

# ⚠ LAB STAND-IN (ours, not Bungie's data): which script phase opens which encounter. The pairs follow
# the labels in each raid script's root comment (the phase files' own descriptions); the encounter list
# is D1 knowledge and the scripts are authored for this project, so the pairing is a reading, not data.
# Phases not listed open no encounter. Encounters not listed here keep `previous_complete` (none today).
RAID_PHASE_FOR = {
    "Crota's End": ('moon_raid_1', {
        'the-abyss': 'raid1_abyss_maze_phase', 'the-bridge': 'raid1_lens_bridge_phase',
        'ir-yut': 'raid1_lens_council_phase', 'crota': 'raid1_lens_finale_phase'}),
    "King's Fall": ('raid_epiphany', {
        'hall-of-souls': 'ring_of_blood_phase', 'tomb-ships': 'platforming_phase',
        'annihilator-totems': 'control_phase', 'warpriest': 'knight_boss_phase',
        'golgoroth': 'ogre_boss_phase', 'daughters': 'scepter_phase', 'oryx': 'oryx_boss_phase'}),
    'Wrath of the Machine': ('raid_promise', {
        'entering-the-wall': 'foundry_phase', 'vosik': 'nest_boss_phase', 'siege-engine': 'horizon_phase',
        'perfection-complex': 'horizon_trench_phase', 'aksis': 'guard_boss_phase'}),
    'Vault of Glass': ('venus_raid_1', {
        'the-spire': 'landing_phase01', 'confluxes': 'bridge_phase01', 'oracles': 'bridge_phase02',
        'templar': 'bridge_phase03', 'gorgons-labyrinth': 'pit_phase00', 'the-jump': 'throne_phase00',
        'gatekeepers': 'throne_phase01', 'atheon': 'throne_phase02'}),
}


# ⚠ LAB STAND-IN (ours): an encounter that is over before the next one opens, and the phase that says
# so: the Templar is dead when the walk down begins, and the Labyrinth opens at the end of that walk;
# the Bridge is over when the hall behind it begins, and Ir Yut's part opens at the end of the hall;
# the Warpriest is dead when the way down to the maze begins, Golgoroth when the Transept does.
RAID_ENDS_FOR = {'Vault of Glass': {'templar': 'pit_phase01'}, "Crota's End": {'the-bridge': 'raid1_lens_hall_phase'},
                 "King's Fall": {'warpriest': 'chamber_phase', 'golgoroth': 'traps_phase'}}


def read_raid_script(folder):
    """Identifiers of a raid root in this repo: @activity, bundle, the @phase rows in order."""
    root = RAID_SCRIPTS_DIR / folder / 'es' / folder / f'{folder}.es'
    text = root.read_text(encoding='utf-8')
    act = re.search(r'^@activity\("([^"]+)"', text, re.M).group(1)
    bundle = re.search(r'^@activity_bundle\("([^"]+)"', text, re.M)
    phases = re.findall(r'^@phase\("([^"]+)"', text, re.M)
    return {'activity': act, 'bundle': bundle.group(1) if bundle else root.stem, 'phases': phases,
            'start_only_stub': not phases}


def raid_areas(folder):
    """The area each `@phase` of a raid root names, for a start at a checkpoint."""
    text = (RAID_SCRIPTS_DIR / folder / 'es' / folder / f'{folder}.es').read_text(encoding='utf-8')
    return dict(re.findall(r'^@phase\("([^"]+)",\s*"?([^")]+)"?\)', text, re.M))


def community_loot(page):
    """{section title: [item hashes]} from a Cryptarch page; titles normalised for matching."""
    out = {}
    for s in (page or {}).get('sections', []):
        items = []
        for dv in s.get('dividedItemDisplay', []) or []:
            items += [int(i) for i in dv.get('items', []) or [] if str(i).isdigit()]
        out[s.get('sectionTitle', '').replace('\ufffd', '\u00fb')] = items
    return out


def raid_defs(catalog, sequences, community, prior=None):
    """`prior`: the committed raids.json's activities by id. Capture-derived curation that no
    input here reproduces (Vault of Glass's darkness windows, Crota's End's corrected openings) is
    carried forward from it, so regenerating never loses it."""
    out = []
    prior = prior or {}
    for name, (rid, seq_id, _, encs, page_key) in RAIDS.items():
        rows = [r for r in catalog['activities'] if r['category'] == 'raid' and r['name'] == name]
        loot = community_loot(community.get(page_key)) if community else {}
        seq = sequences.get(seq_id) if seq_id else None
        d = {'id': rid, 'name': name, 'kind': 'raid', 'activity_hashes': sorted(r['hash'] for r in rows),
             'bundle_hashes': sorted({r['bundle_hash'] for r in rows if r['bundle_hash']}),
             'fireteam': {'min': 1, 'max': max(r['max_party'] for r in rows)}, 'checkpoints': 'weekly',
             'modifiers': [], 'community_page': page_key,
             'evidence': ev('d1-knowledge', 'encounter list; the manifest holds no encounters')}
        old = prior.get(rid, {})
        if seq:
            d['sequence'] = seq_id
        elif old.get('sequence'):
            d['sequence'] = old['sequence']
        need = ['checkpoint placement (D1 knowledge)',
                'each difficulty and Age of Triumph challenge rule (activity hashes: '
                + ', '.join(f"{r['hash']} level {r['level']} tier {r['tier']}" for r in sorted(rows, key=lambda r: r['level'])) + ')']
        script, pairs = None, {}
        if name in RAID_PHASE_FOR:
            folder, pairs = RAID_PHASE_FOR[name]
            script = read_raid_script(folder)
            d['script'] = script
            for eid, ph in pairs.items():
                assert ph in script['phases'], f'{name}: {eid} -> {ph} is not a phase of {folder}'
            free = [p for p in script['phases'] if p not in pairs.values()]
            if len(script['phases']) != len(encs):
                need.append(f"LAB stand-in: {len(script['phases'])} script phases but {len(encs)} encounters; "
                            f"phase to encounter pairing is ours; phases opening no encounter: {', '.join(free)}")
            else:
                need.append('LAB stand-in: phase to encounter pairing is ours (the scripts are authored, not Bungie data)')
        encounters = []
        for i, (eid, ename, boss, section, checkpoint) in enumerate(encs):
            e = {'id': eid, 'name': ename, 'begins_on': 'previous_complete', 'checkpoint': checkpoint or i == 0,
                 'darkness': True, 'boss': boss, 'evidence': ev('d1-knowledge', 'encounter name and order')}
            if seq and eid in CROTA_SEGMENTS:
                s = seq['segments'][CROTA_SEGMENTS[eid]]
                e['begins_on'] = s['begins_on']
                e['evidence'] = ev('live-capture', f"opened at +{s['at_s']} s of the live run ({seq['evidence']['capture']}); "
                                   'which segment is which encounter is our reading')
            was = next((x for x in old.get('encounters', []) if x['id'] == eid), None)
            if was and was['evidence']['kind'] == 'live-capture':
                for k in ('checkpoint', 'darkness'):
                    e[k] = was[k]
                e['evidence'] = was['evidence']
            if eid in pairs:
                # A scripted run opens the encounter at this phase (it ignores slice sets and triggers).
                # Keep the existing opener (the capture's, or previous_complete) and add the phase beside it.
                phase = {'script_phase': pairs[eid]}
                e = {k: v for key in e for k, v in ([('region', raid_areas(folder)[pairs[eid]])] if key == 'begins_on' else []) + [(key, e[key])]}
                e['begins_on'] = [e['begins_on'], phase]
                ends = RAID_ENDS_FOR.get(name, {}).get(eid)
                if ends:
                    assert ends in free, f'{name}: {eid} ends at {ends}, which is no free phase of {script["bundle"]}'
                    e = {k: v for key in e for k, v in ([(key, e[key])] + ([('ends_on', {'script_phase': ends})] if key == 'begins_on' else []))}
                note = f"LAB stand-in: a scripted run opens it at script phase {pairs[eid]} of {script['bundle']} (ours)"
                if e['evidence']['kind'] == 'live-capture':
                    e['evidence'] = ev('live-capture', e['evidence']['source'].split('. LAB stand-in:')[0] + '. ' + note)
                else:
                    e['evidence'] = ev('stand-in', note + '; the encounter name and order are D1 knowledge')
            if section and section in loot:
                e['rewards'] = [{'label': section, 'items': loot[section], 'evidence': ev('community', COMMUNITY_SRC)}]
            encounters.append(e)
        if not community:
            need.append('encounter loot (community loot tables not read)')
        d['encounters'] = encounters
        own = {}  # each difficulty its own list: only a raid as the week's featured one names the Age of Triumph Ornament
        for r in sorted(rows, key=lambda r: r['hash']):
            own.setdefault(tuple(sorted({h for g in r['rewards'] for h in g})), []).append(r['hash'])
        d['rewards'] = [{'label': 'manifest activity rewards', 'activity_hashes': hashes, 'items': list(items),
                         'evidence': ev('manifest', 'DestinyActivityDefinition.rewards')} for items, hashes in own.items() if items]
        chests = raid_chests(name) if community else []
        if chests:
            d['chests'] = chests
        if community and name in YEAR_1:
            loot_by_level(d, {r['hash']: r['level'] for r in rows})
        elif community:
            loot_by_mode(d)
        d['needs_evidence'] = need
        out.append(d)
    return out


# ---------------------------------------------------------------------------------------------
# Arenas and Archon's Forge
# ---------------------------------------------------------------------------------------------

def arena_defs(catalog):
    rows = catalog['activities']
    out = []

    def rounds(n, boss_last, label):
        return [{'id': f'round-{i}', 'name': f'Round {i}', 'begins_on': 'previous_complete', 'checkpoint': True,
                 'darkness': True, 'boss': (boss_last if i == n else None),
                 'evidence': ev('d1-knowledge', label)} for i in range(1, n + 1)]

    poe = [r for r in rows if r['category'] == 'arena']
    out.append({'id': 'arena-prison-of-elders', 'name': 'Prison of Elders', 'kind': 'arena', 'community_page': 'prison-of-elders',
                'activity_hashes': sorted(r['hash'] for r in poe), 'fireteam': {'min': 1, 'max': 3},
                'checkpoints': 'in_activity', 'modifiers': [],
                'encounters': rounds(5, None, 'House of Wolves Prison of Elders: four rounds of waves, a boss round fifth'),
                'rewards': [{'label': 'manifest activity rewards', 'items': sorted({h for r in poe for g in r['rewards'] for h in g}),
                             'evidence': ev('manifest', 'DestinyActivityDefinition.rewards')}],
                'evidence': ev('d1-knowledge', 'round structure'),
                'needs_evidence': ['round count and waves per level (28, 32, 34, 35, 41)', 'the bosses per round',
                                   "whether a wipe restarts the round (taken as: yes)"]})
    challenge = {}
    for r in rows:
        if r['category'] == 'arena_challenge':
            challenge.setdefault(r['name'], []).append(r)
    for name, rs in sorted(challenge.items()):
        if name == 'Challenge of the Elders':
            out.append({'id': 'arena-challenge-of-the-elders', 'name': name, 'kind': 'arena_challenge',
                        'community_page': 'challenge-of-the-elders',
                        'activity_hashes': sorted(r['hash'] for r in rs), 'fireteam': {'min': 1, 'max': 3},
                        'checkpoints': 'in_activity', 'modifiers': sorted({s for r in rs for s in r['skulls'] if s}),
                        'encounters': rounds(3, None, 'The Taken King Challenge of the Elders: three scored rounds, each ending on a boss'),
                        'score_thresholds': [30000],
                        'rewards': [{'label': 'manifest activity rewards', 'items': sorted({h for r in rs for g in r['rewards'] for h in g}),
                                     'evidence': ev('manifest', 'DestinyActivityDefinition.rewards')}],
                        'evidence': ev('d1-knowledge', 'scored rounds'),
                        'needs_evidence': ['the scoring (points per kill, modifiers, the bonus timer)',
                                           'the score threshold for the end reward (30000 is a stand-in)']})
            continue
        sid = 'arena-' + re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
        out.append({'id': sid, 'name': name, 'kind': 'arena_challenge', 'activity_hashes': sorted(r['hash'] for r in rs),
                    'fireteam': {'min': 1, 'max': 3}, 'checkpoints': 'in_activity',
                    'modifiers': sorted({s for r in rs for s in r['skulls'] if s}),
                    'encounters': rounds(5, name, 'House of Wolves challenge arena: four rounds and the named boss'),
                    'rewards': [{'label': 'manifest activity rewards', 'items': sorted({h for r in rs for g in r['rewards'] for h in g}),
                                 'evidence': ev('manifest', 'DestinyActivityDefinition.rewards')}],
                    'evidence': ev('d1-knowledge', 'round structure'),
                    'needs_evidence': ['round count and the boss (named after the activity here)']})
    forge = [r for r in rows if r['category'] == 'patrol_event']
    out.append({'id': 'event-archons-forge', 'name': "Archon's Forge", 'kind': 'public_event', 'community_page': 'archons-forge',
                'activity_hashes': sorted(r['hash'] for r in forge), 'fireteam': {'min': 1, 'max': 6},
                'checkpoints': 'in_activity', 'modifiers': [],
                'encounters': [
                    {'id': 'offering', 'name': 'A SIVA Offering is placed', 'begins_on': 'previous_complete', 'checkpoint': False,
                     'darkness': False, 'evidence': ev('community', COMMUNITY_SRC + ': the Forge starts from an offering')},
                    {'id': 'waves', 'name': 'The Forge: waves', 'begins_on': 'previous_complete', 'checkpoint': False,
                     'darkness': False, 'evidence': ev('needs-evidence', 'wave count and timer')},
                    {'id': 'champion', 'name': "The Forge's champion", 'begins_on': 'previous_complete', 'checkpoint': False,
                     'darkness': False, 'evidence': ev('needs-evidence', 'boss per offering tier')}],
                'rewards': [],
                'evidence': ev('community', "a public event inside Patrol the Plaguelands; the manifest has no row for it"),
                'needs_evidence': ['offering tiers and their bosses', 'the timer and failure rule', 'the rewards per tier',
                                   'Rise of Iron Plaguelands capture']})
    return out


# ---------------------------------------------------------------------------------------------
# The Crucible
# ---------------------------------------------------------------------------------------------

def kill_rules(points):
    return [
        {'incident': 'player_kill', 'points': points, 'stat': 'score', 'credit': 'both'},
        {'incident': 'player_kill', 'points': 1, 'stat': 'kills', 'credit': 'player'},
        {'incident': 'player_death', 'points': 1, 'stat': 'deaths', 'credit': 'player'},
        {'incident': 'player_assist', 'points': 1, 'stat': 'assists', 'credit': 'player'},
    ]


# What the 56578 client and content say about a mode's limits (6 November). Option names are
# FNV-1 hashes, as in the content.
SCORE_TO_WIN = fnv1('score_to_win')  # 0xBE4DB480
TIME_LIMIT = fnv1('time_limit')      # 0xF5EC68CA
# The options that sit beside score_to_win in the preset tags, names unknown.
PRESET_COMPANIONS = [1400823742, 2370067258, 257760486]
# Read from the owned eboot with tools/ps4_setup/d1-ghidra.ps1 (tests/test_crucible_limits.py
# re-checks it when D1_EBOOT is set): the only reader of score_to_win is 0x4001a0, through the
# activity-option lookup at 0x118870; it converts the integer to the float the mode state keeps and
# leaves 0 when the option is absent. time_limit and the companions occur nowhere in the eboot.
CLIENT_READS = {
    'score_to_win': {'name_hash': SCORE_TO_WIN, 'read_by_client': True, 'reader': '0x4001a0', 'lookup': '0x118870',
                     'default': 0},
    'time_limit': {'name_hash': TIME_LIMIT, 'read_by_client': False},
    'preset_companions': {'name_hashes': PRESET_COMPANIONS, 'read_by_client': False},
}
LIMITS_SRC = ('limits and points: stand-ins, and the content does not settle them for matchmade play. No '
              'Crucible playlist or map sets score_to_win or time_limit in its base or conditional option tags; '
              'the 23 scoreboard definitions are referenced by no exported table; the client reads only '
              'score_to_win (absent = 0) and never time_limit or the point options, so those are the '
              "server's values. Mercy and round counts appear in no exported option. See content_limits")


SEEN_NOTE = 'seen in recorded matches: notes/ps4-56578-crucible-limits-in-videos-2026-12-30.md'


def mode(mid, name, teams, size, *, limit=None, time=None, rounds=None, tie='draw', kill=100, extra=(),
         objective=None, kind='stand-in', seen=''):
    """`seen`: what recorded matches show of the limits (two or more of them each)."""
    players = size if teams == 0 else teams * size
    return {'id': mid, 'name': name, 'teams': teams, 'team_size': size, 'max_players': players,
            'score_limit': limit, 'time_limit_s': time, 'rounds': rounds, 'tie': tie,
            'scoring': kill_rules(kill) + [dict(e) for e in extra], 'objective': objective, 'type_hashes': [],
            'records': [], 'evidence': ev(kind, 'team sizes: the playlists\' manifest maxPlayers; ' + (f'{seen} ({SEEN_NOTE}); the rest: ' if seen else '') + LIMITS_SRC)}


# The scoreboard definition a mode record names -> our mode that has its rules; where players come in alone (a spawn policy
# that ends in `_ffa`), the second. The records of Trials, of the Doubles and of Crimson Doubles share a definition with another mode: by hash.
RECORD_BOARDS = {
    'pvp': ('clash', 'rumble'), 'pvp_ffa': ('clash', 'rumble'), 'pvp_3v3': ('skirmish', 'rumble'),
    'dominion': ('control', None), 'control_zone': ('zone_control', None), 'combined_arms': ('combined_arms', None),
    'salvage': ('salvage', None), 'singularity': ('rift', None), 'pvp_elimination': ('elimination', None),
    'mayhem': ('mayhem', 'mayhem_rumble'), 'pvp_kill_confirmed': ('supremacy', 'supremacy_rumble'),
    'checkpoint_racing': ('sparrow_racing', None), 'arsenal': ('arsenal', 'arsenal'),
}
RECORD_MODES = {0xAA2BDD81: 'trials', 0x585D89B7: 'doubles', 0x290195A7: 'doubles', 0xE432E9B9: 'crimson_doubles'}


def mode_records(text):
    """our mode id -> the name hashes of the game's mode records (mode-records.tsv) it plays."""
    out = {}
    for line in text.splitlines():
        if not line.startswith('0x'):
            continue
        h, _, _, spawn, board, _ = line.split('\t')
        if board not in RECORD_BOARDS:
            continue  # not the Crucible's
        mid = RECORD_MODES.get(int(h, 16)) or RECORD_BOARDS[board][spawn.endswith('_ffa')]
        out.setdefault(mid, []).append(int(h, 16))
    return {mid: sorted(v) for mid, v in out.items()}


# What the match host counts, by the option of a mode record that says what it is worth. The names were found by trying words against the
# hashes. `zone_held` counts every ZONE_INTERVAL seconds, `zones_all` when one side has taken every zone.
POINTS = {
    'player_kill': 'base_kill_score', 'player_assist': 'base_damage_assist_score', 'player_revive': 'base_revive_score',
    'zone_captured': 'base_capture_score', 'zone_neutralized': 'base_neutralize_score', 'zone_held': 'base_zone_control_score',
    'zones_all': 'base_zone_control_domination_score', 'spark_scored': 'base_flag_capture_runner_score',
    'zone_defense_kill': 'control_defense_score', 'zone_offense_kill': 'control_offense_score',
    # On top of the kill, by what it was done with.
    'precision_kill': 'base_precision_kill_score', 'melee_kill': 'base_melee_kill_score', 'grenade_kill': 'base_grenade_kill_score',
    'super_kill': 'base_super_kill_score', 'heavy_kill': 'base_heavy_kill_score',
    'relic_captured': 'pvp_salvage_base_capture_score', 'relic_salvaged': 'pvp_salvage_locked_score', 'probe_canceled': 'pvp_probe_cancel_score',
    'probe_defense_kill': 'pvp_salvage_probe_defense_score', 'probe_offense_kill': 'pvp_salvage_probe_offense_score',
    'spark_taken': 'base_flag_picked_up_score', 'runner_killed': 'base_flag_holder_killed_score', 'runner_kill': 'base_flag_holder_kill_score',
}
# How long what a mode plays for keeps its players waiting, in seconds, by the option that says so: a Relic from the beginning, and from the
# end of the one before; a Spark from the beginning, from when it was dropped and from when it was ignited, and when its coming shows.
DELAYS = {
    'relic_first': 'pvp_salvage_initial_spawn_delay', 'relic_next': 'pvp_salvage_time_between_spawns',
    'probe_longest': 'pvp_salvage_time_to_lock',
    'spark_first': 'initial_flag_spawn_delay', 'spark_first_shows': 'initial_flag_spawn_warn_delay',
    'spark_dropped': 'flag_drop_respawn_delay', 'spark_dropped_shows': 'flag_drop_respawn_warn_delay',
    'spark_scored': 'flag_capture_respawn_delay', 'spark_scored_shows': 'flag_capture_respawn_warn_delay',
    'runner_longest': 'base_flag_runner_timeout_time',
    # The crates: the heavy ones from the beginning and then each time, the special ones from the beginning (of a round) and each time, and
    # how long of each has gone when they are announced. Not times: whether one heavy crate comes in the middle instead of one for each side,
    # and how many rounds a side must have won first.
    'heavy_every': 'heavy_ammo_respawn_time', 'heavy_warned': 'heavy_ammo_warn_time',
    'special_first': 'special_ammo_initial_respawn_time', 'special_first_warned': 'special_ammo_initial_respawn_warn_time',
    'special_every': 'special_ammo_respawn_time', 'special_warned': 'special_ammo_respawn_warn_time',
    'heavy_middle': 'neutral_heavy_ammo', 'heavy_wins': 'heavy_ammo_score_threshold',
}
# How often the heavy crates come in a match: the name is not known, the reading is Project Golden Age's. It is 1 where recorded matches had
# them once, 100 in Mayhem, where they come again, and 0 in Inferno.
HEAVY_MOST = 0x864BDD3B
# How many points before the limit the announcer says that a side is about to win: the name is not known, the reading is Project Golden
# Age's. 1000 in Clash and Control, 500 in Skirmish, ten times as much in Mayhem, 0 in rounds.
IMMINENT = 0x8D445B3A
# A Crest's worth and Zone Control's 5: only those modes have the options, their names are not known.
CREST, ZONE_INTERVAL = 0xED33F095, 0x4D934ED3
# What a kill brings on top with one, two or three zones held: only Control's records have the three. Recorded matches show the first two
# (notes/crucible-modes/control.md).
ZONE_KILLS = {'kill_with_1_zone': 0x3D34137D, 'kill_with_2_zones': 0xBF88B7AA, 'kill_with_3_zones': 0x1ED4689F}
RECORDS_SRC = ("mode-options.tsv (d1-oracle content-tables): the mode record's own score_to_win, time_limit, mercy_rule_* and base_*_score. "
               "Kills, assists and objectives count for the side too, as in recorded matches")


# Whom a rule of a scoreboard definition counts for (its audience, a name's hash), as the client's report names them. The names of the
# last two were not found: the incidents they stand with say who it is.
AUDIENCES = {fnv1('player'): 'player', fnv1('interacting_player'): 'player', fnv1('killing_player'): 'killer', fnv1('dead_player'): 'victim',
             0x4CF2C008: 'player', 0x18CCBF24: 'picker'}
# A scoreboard definition starts with the same columns in every mode: the match host's own list (`Columns::crucible`) has these.
COMMON_COLUMNS = 30


def scoreboards(records, definitions):
    """What each scoreboard definition of the Crucible's modes has beyond the common columns: {tag, stats, counts}, `counts` the incidents
    that count one for a player, by the definition's own rules."""
    ours = {h for v in mode_records(records).values() for h in v}
    used = {int(f[5], 16) for f in (line.split('\t') for line in records.splitlines()) if f[0].startswith('0x') and int(f[0], 16) in ours}
    out = []
    for d in definitions:
        if d['tag'] not in used:
            continue
        stats = d['player_stats'][COMMON_COLUMNS:]
        counts = [{'incident': r['incident_name'], 'stat': r['stat_name'], 'of': AUDIENCES[r['audience']]} for r in d['rules']
                  if r['stat_name'] in stats and r['flags'] & 1 and r['consts'] == [1.0] and len(r['vars']) == 1 and r['audience'] in AUDIENCES]
        out.append({'tag': d['tag'], 'stats': stats, 'counts': counts})
    return out


def record_rules(records, options):
    """The numbers of every Crucible mode record: {hash, score_to_win, time_limit_s, respawn_s, board, points, ...}."""
    ours = {h for v in mode_records(records).values() for h in v}
    rows = [f for f in (line.split('\t') for line in records.splitlines()) if f[0].startswith('0x')]
    wait, board = {int(f[0], 16): float(f[1]) for f in rows}, {int(f[0], 16): f[5] for f in rows}
    out = []
    for line in options.splitlines():
        if not line.startswith('0x'):
            continue
        h, items = line.split('\t')
        if int(h, 16) not in ours:
            continue
        have = {int(n, 16): float(v) for n, k, v in (i.split(':') for i in items.split(',')) if k in 'ifb'}
        points = {k: have.get(fnv1(o)) for k, o in POINTS.items()} | {'crest_collected': have.get(CREST)} | {
            k: have.get(h) for k, h in ZONE_KILLS.items()}
        points = {k: v for k, v in points.items() if v is not None}
        rule = {'hash': int(h, 16), 'score_to_win': have[SCORE_TO_WIN], 'time_limit_s': int(have[TIME_LIMIT]),
                'respawn_s': wait[int(h, 16)], 'zone_interval_s': int(have.get(ZONE_INTERVAL, 0)), 'board': int(board[int(h, 16)], 16)}
        if have.get(fnv1('use_round_scoring')):
            rule |= {'quick_wipe_timer': int(have[fnv1('quick_wipe_timer')]), 'hard_wipe_ui_seconds': have[fnv1('hard_wipe_ui_seconds')]}
        if have.get(fnv1('mercy_rule_enabled')):
            # What of score_to_win the leader has at least and the other side at most (the names and how they are read: Project Golden Age; the
            # three recorded matches with a big lead agree, notes/crucible-modes).
            rule['mercy'] = [have[fnv1('mercy_rule_winning_threshold')], have[fnv1('mercy_rule_losing_threshold')]]
        delays = {k: have[fnv1(o)] for k, o in DELAYS.items() if fnv1(o) in have}
        if HEAVY_MOST in have:
            delays['heavy_most'] = have[HEAVY_MOST]
        if IMMINENT in have:
            delays['imminent_within'] = have[IMMINENT]
        out.append(rule | {'points': points} | ({'delays': delays} if delays else {}))
    return sorted(out, key=lambda r: r['hash'])


def activity_modes(text):
    """activity hash -> (its mode record, how many players a match of it holds)."""
    rows = [line.split('\t') for line in text.splitlines() if line[:1].isdigit()]
    return {int(h, 16): (int(m, 16), int(n)) for _, h, m, _, n in rows}


# The captions of the lobby's options that set a limit, and what they set: the lists are the preset tags' own numbers (`score_to_win`
# 2500 to 500000 and 25 to 300; 3, 5, 7, 10 where a match is won by rounds; `time_limit` 300 to 1800 s and 60 to 420 s a round).
# The lobby shows the first and the third as a Skirmish's score limit and time limit (lab/crucible-bots/bodylab/pmmap.py).
CAPTIONS = {'0xaaa5c840': 'score', '0x2e1d2baa': 'rounds', '0x347e2a81': 'time', '0x7201128e': 'round_time'}


def lobby_block(text):
    """The lobby's options that set a limit (match-options.tsv)."""
    rows = [line.split('\t') for line in text.splitlines() if line[:1].isdigit()]
    return {'options': [{'option': int(i), 'sets': CAPTIONS[c], 'values': [int(float(v)) for v in vs.split(',')]}
                        for i, c, _, vs in rows if c in CAPTIONS],
            'evidence': ev('content', 'match-options.tsv (d1-oracle content-tables): the captions are matched to what they set by '
                           "their values, which are the preset tags' own")}


def option_values(options, tag, names):
    """name hash -> value for `names` in option tag `tag` (absent tags and names are left out)."""
    return {o['name_hash']: o['value'] for o in options.get(tag, []) if o['name_hash'] in names}


def content_limits(programs, options, h):
    """What activity `h`'s own option tags (base, then each conditional set) set of the limits."""
    p = programs.get(h)
    if p is None:
        return None
    tags = [p['options']] + [s['tag'] for s in p['option_sets']]
    found = {}
    for t in tags:
        found.update(option_values(options, t, {SCORE_TO_WIN, TIME_LIMIT}))
    return {'option_tags': [t for t in tags if t != 0xFFFFFFFF], 'score_to_win': found.get(SCORE_TO_WIN),
            'time_limit': found.get(TIME_LIMIT)}


def presets(options, referenced):
    """The option tags that set score_to_win or time_limit, and whether any activity uses them."""
    out = []
    for tag in sorted(options):
        v = option_values(options, tag, {SCORE_TO_WIN, TIME_LIMIT})
        if not v:
            continue
        other = {str(o['name_hash']): o['value'] for o in options[tag] if o['name_hash'] not in (SCORE_TO_WIN, TIME_LIMIT)}
        out.append({'tag': tag, 'score_to_win': v.get(SCORE_TO_WIN), 'time_limit': v.get(TIME_LIMIT), 'other': other,
                    'referenced_by_an_activity': tag in referenced})
    return out


MODES = [
    mode('control', 'Control', 2, 6, limit=20000, time=720, objective='zones', seen='20,000 points, 12:00',
         extra=[{'incident': 'zone_captured', 'points': 200, 'stat': 'score', 'credit': 'both'}]),
    mode('zone_control', 'Zone Control', 2, 6, limit=15000, time=720, kill=0, objective='zones',
         extra=[{'incident': 'zone_captured', 'points': 200, 'stat': 'score', 'credit': 'both'},
                {'incident': 'zone_held', 'points': 10, 'stat': 'score', 'credit': 'team'}]),
    mode('clash', 'Clash', 2, 6, limit=10000, time=720, seen='10,000 points, 12:00'),
    # The limit: over 109,250 and at most 110,500 in two matches; the round number between them.
    mode('mayhem', 'Mayhem Clash', 2, 6, limit=110000, time=420, kill=1000, seen='about 110,000 points, 7:00, 1,000 a kill'),
    mode('mayhem_rumble', 'Mayhem Rumble', 0, 6, limit=25000, time=420, kill=1000, seen='25,000 points, 7:00, 1,000 a kill'),
    mode('rumble', 'Rumble', 0, 6, limit=2500, time=600, seen='2,500 points, 10:00'),
    mode('skirmish', 'Skirmish', 2, 3, limit=5000, time=720, seen='5,000 points, 12:00'),
    mode('doubles', 'Doubles', 2, 2, limit=3500, time=720, seen='3,500 points, 12:00'),
    mode('crimson_doubles', 'Crimson Doubles', 2, 2, rounds={'wins_needed': 5, 'time_limit_s': 120, 'respawn': False},
         tie='zone', extra=[{'incident': 'player_revive', 'points': 0, 'stat': 'revives', 'credit': 'player'}],
         seen='rounds of 2:00, five wins'),
    mode('salvage', 'Salvage', 2, 3, limit=5000, time=720, objective='relic', seen='12:00',
         extra=[{'incident': 'relic_captured', 'points': 1000, 'stat': 'score', 'credit': 'both'}]),
    mode('rift', 'Rift', 2, 6, limit=20000, time=720, objective='sparks', seen='20,000 points, 12:00',
         extra=[{'incident': 'spark_scored', 'points': 1000, 'stat': 'score', 'credit': 'both'}]),
    mode('supremacy', 'Supremacy', 2, 6, limit=10000, time=600, kill=0, objective='crests',
         extra=[{'incident': 'crest_collected', 'points': 100, 'stat': 'score', 'credit': 'both'}]),
    mode('supremacy_rumble', 'Rumble Supremacy', 0, 6, limit=2000, time=600, kill=0, objective='crests',
         extra=[{'incident': 'crest_collected', 'points': 100, 'stat': 'score', 'credit': 'player'}]),
    mode('elimination', 'Elimination', 2, 3, rounds={'wins_needed': 5, 'time_limit_s': 120, 'respawn': False},
         tie='zone', extra=[{'incident': 'player_revive', 'points': 0, 'stat': 'revives', 'credit': 'player'}]),
    mode('trials', "Trials of Osiris (Elimination)", 2, 3, rounds={'wins_needed': 5, 'time_limit_s': 120, 'respawn': False},
         tie='zone', extra=[{'incident': 'player_revive', 'points': 0, 'stat': 'revives', 'credit': 'player'}]),
    mode('combined_arms', 'Combined Arms', 2, 6, limit=15000, time=720, objective='zones',
         extra=[{'incident': 'zone_captured', 'points': 200, 'stat': 'score', 'credit': 'both'}]),
    mode('sparrow_racing', 'Sparrow Racing', 0, 6, limit=None, time=600, kill=0, objective='race',
         extra=[{'incident': 'race_finished', 'points': 1, 'stat': 'score', 'credit': 'player'}], kind='needs-evidence'),
    mode('arsenal', 'Arsenal', 0, 6, limit=2000, time=600, kind='needs-evidence'),
]

# Manifest Crucible playlist type name -> (mode id, flavours).
PLAYLIST_MODE = {
    'Control': ('control', []), 'Inferno Control': ('control', ['inferno']), 'Iron Banner Control': ('control', ['iron_banner']),
    'Zone Control': ('zone_control', []), 'Inferno Zone Control': ('zone_control', ['inferno']),
    'Clash': ('clash', []), 'Inferno Clash': ('clash', ['inferno']), 'Iron Banner Clash': ('clash', ['iron_banner']),
    'Mayhem Clash': ('mayhem', ['mayhem']), 'Iron Banner Mayhem Clash': ('mayhem', ['mayhem', 'iron_banner']),
    'Rumble': ('rumble', []), 'Inferno Rumble': ('rumble', ['inferno']), 'Mayhem Rumble': ('mayhem_rumble', ['mayhem']),
    'Classic Free-For-All': ('rumble', ['classic']), 'Arsenal': ('arsenal', []),
    'Skirmish': ('skirmish', []), 'Inferno Skirmish': ('skirmish', ['inferno']), 'Classic 3v3': ('skirmish', ['classic', 'mixed']),
    'Freelance 3v3': ('skirmish', ['freelance', 'mixed']), 'Inferno 3v3': ('skirmish', ['inferno', 'mixed']),
    'Doubles': ('doubles', []), 'Inferno Doubles': ('doubles', ['inferno']), 'Crimson Doubles': ('crimson_doubles', ['crimson']),
    'Salvage': ('salvage', []), 'Inferno Salvage': ('salvage', ['inferno']),
    'Rift': ('rift', []), 'Inferno Rift': ('rift', ['inferno']), 'Iron Banner Rift': ('rift', ['iron_banner']),
    'Supremacy': ('supremacy', []), 'Inferno Supremacy': ('supremacy', ['inferno']), 'Mayhem Supremacy': ('supremacy', ['mayhem']),
    'Iron Banner Supremacy': ('supremacy', ['iron_banner']), 'Rumble Supremacy': ('supremacy_rumble', []),
    'Elimination': ('elimination', []), 'Inferno Elimination': ('elimination', ['inferno']),
    'Trials of Osiris': ('trials', ['trials']),
    'Classic 6v6': ('clash', ['classic', 'mixed']), 'Freelance 6v6': ('clash', ['freelance', 'mixed']),
    'Inferno 6v6': ('clash', ['inferno', 'mixed']),
    'Combined Arms': ('combined_arms', []), 'Sparrow Racing': ('sparrow_racing', []),
}

# The eleven Crucible roots of the restored scripts (all start-only stubs) and their maps.
PVP_SCRIPTS = {
    'pvp_anomaly': 'The Anomaly', 'pvp_cabal_camp': 'Firebase Delphi', 'pvp_city_defense': 'Twilight Gap',
    'pvp_colony_ship': 'Exodus Blue', 'pvp_factory': 'Rusted Lands', 'pvp_greenhouse': 'Shores of Time',
    'pvp_marsbattle': 'Bastion', 'pvp_moonbase': 'First Light', 'pvp_rooftops': 'Blind Watch',
    'pvp_venus_hcc': 'Asylum', 'pvp_vex_tube': 'The Burning Shrine',
}


def crucible(catalog, scripts_ok, programs, options, records=None, rules=(), own=None, lobby=None, boards=()):
    rows = catalog['activities']
    by_map = {v: k for k, v in PVP_SCRIPTS.items()}
    maps = []
    for r in rows:
        if r['category'] != 'crucible_map':
            continue
        script = by_map.get(r['name'])
        if script and scripts_ok and not (CFG['scripts'] / 'es' / script).exists():
            script = None
        maps.append({'hash': r['hash'], 'name': r['name'] or f"(unnamed {r['hash']})", 'script': script,
                     'evidence': ev('manifest', 'DestinyActivityDefinition (Rumble-typed map rows)'
                                    + ('; restored script is a start-only stub (it names the activity and its '
                                       'start bubble, no limits, scoring, rounds or mercy)' if script else '')),
                     'content_limits': content_limits(programs, options, r['hash'])})
    playlists, modes = [], {m['id']: m for m in json.loads(json.dumps(MODES))}
    for r in rows:
        if r['category'] != 'crucible_playlist':
            continue
        mid, fl = PLAYLIST_MODE[r['type_name']]
        modes[mid]['type_hashes'] = sorted(set(modes[mid]['type_hashes']) | {r['type_hash']})
        playlists.append({'hash': r['hash'], 'name': r['name'], 'mode': mid, 'flavours': fl,
                          'level_advantages': 'iron_banner' in fl or 'trials' in fl, 'matchmade': r['matchmade'],
                          'record': (own or {}).get(r['hash'], (None, None))[0],
                          'max_players': (own or {}).get(r['hash'], (None, None))[1],
                          'evidence': ev('manifest', f"type {r['type_name']}; level {r['level']}; "
                                         f"party {r['min_party']}-{r['max_party']}, {r['max_players']} players; "
                                         'mode and flavour mapping is ours'),
                          'content_limits': content_limits(programs, options, r['hash'])})
    ib = [p['hash'] for p in playlists if 'iron_banner' in p['flavours']]
    trials = [p['hash'] for p in playlists if 'trials' in p['flavours']]
    for mid, m in modes.items():
        m['records'] = (records or {}).get(mid, [])
    marks = 3510203897  # Legendary Marks, in most playlists' manifest rewards
    referenced = {p['options'] for p in programs.values()} | {s['tag'] for p in programs.values() for s in p['option_sets']}
    setting = lambda k: sorted(x['hash'] for x in playlists + maps if (x['content_limits'] or {}).get(k) is not None)
    limits = {
        'client': CLIENT_READS,
        'playlists_or_maps_setting_score_to_win': setting('score_to_win'),
        'playlists_or_maps_setting_time_limit': setting('time_limit'),
        'presets': presets(options, referenced),
        'evidence': ev('content', 'option tags: activity-options.json and activity-rule-programs.json (d1-oracle '
                       'content-tables, owned 56578 content); client reads: the owned eboot (d1-ghidra.ps1 -Find and '
                       '-Decompile, 6 November). The presets are referenced by no exported activity; that they are the '
                       'private-match settings is unverified'),
    }
    return {
        'comment': ('Crucible rules for the server-owned match state. Team sizes, levels, party sizes and playlist '
                    'rewards are the manifest\'s; scoring and limits are stand-ins (see each mode, and content_limits '
                    'for what the content and the client hold). Generated by tools/ps4_setup/d1-activities-defs.py.'),
        'modes': list(modes.values()),
        'maps': maps,
        'playlists': playlists,
        'iron_banner': {'playlists': ib, 'level_advantages': True,
                        'evidence': ev('manifest', 'Iron Banner playlists are level 40 in the manifest; level advantages '
                                       'are D1 knowledge')},
        'trials': {'mode': 'trials', 'fireteam': 3, 'wins_for_lighthouse': 9, 'losses_to_end': 3,
                   'reward_wins': [5, 7, 9], 'boons': ['favor', 'mercy', 'boon'], 'playlists': trials,
                   'evidence': ev('d1-knowledge', 'fireteam of 3 is the manifest\'s (party 3-3); the Passage rules '
                                  '(nine wins, three losses, the Lighthouse for a flawless card, the three boons, '
                                  'rewards at 5/7/9 wins) are D1 knowledge')},
        'rewards': {'reputation_completed': {'Crucible': 75, 'Iron Banner': 100},
                    'reputation_win_bonus': {'Crucible': 25, 'Iron Banner': 50},
                    'drop_items': [marks, 2807593482], 'ffa_winning_places': 3,
                    'evidence': ev('stand-in', 'reputation amounts: ' + STAND_IN_SRC + '; drop items: the playlists\' '
                                   'manifest rewards (Legendary Marks, Treasure of Ages); free-for-all top three win: D1 knowledge')},
        'records': {'rules': list(rules), 'boards': list(boards), 'evidence': ev('content', RECORDS_SRC)},
        'lobby': lobby or {'options': []},
        'content_limits': limits,
    }


def write(path, doc):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--dir', type=Path, default=ROOT / 'ps4' / 'fixtures' / '56578' / 'activities')
    ap.add_argument('--scripts', type=Path, default=None, help='default: D1_THIRD_PARTY/' + SCRIPTS_BELOW)
    ap.add_argument('--community', type=Path, default=None, help='default: D1_THIRD_PARTY/' + COMMUNITY_BELOW)
    a = ap.parse_args()
    a.scripts = a.scripts or d1paths.third_party().joinpath(*SCRIPTS_BELOW.split('/'))
    a.community = a.community or d1paths.third_party().joinpath(*COMMUNITY_BELOW.split('/'))
    CFG['scripts'] = a.scripts
    scripts_ok = a.scripts.exists()
    catalog = json.loads((a.dir / 'catalog.json').read_text(encoding='utf-8'))
    sequences = {p.stem: json.loads(p.read_text(encoding='utf-8')) for p in sorted((a.dir / 'sequences').glob('*.json'))}
    community = json.loads(a.community.read_text(encoding='utf-8', errors='replace')) if a.community.exists() else {}
    gen = 'Generated by tools/ps4_setup/d1-activities-defs.py; see notes/ps4-56578-strikes-raids-crucible-2026-11-05.md.'
    strikes = strike_defs(catalog, sequences, scripts_ok)
    raids_path = a.dir / 'definitions' / 'raids.json'
    prior = {x['id']: x for x in json.loads(raids_path.read_text(encoding='utf-8'))['activities']} if raids_path.exists() else {}
    raids = raid_defs(catalog, sequences, community, prior)
    arenas = arena_defs(catalog)
    write(a.dir / 'definitions' / 'strikes.json', {'comment': gen, 'activities': strikes})
    write(a.dir / 'definitions' / 'raids.json', {'comment': gen, 'activities': raids})
    write(a.dir / 'definitions' / 'arenas.json', {'comment': gen, 'activities': arenas})
    options = {e['tag']: e['options'] for e in
               json.loads((a.dir / 'activity-options.json').read_text(encoding='utf-8'))['data']}
    programs = {e['hash']: e for e in json.loads((a.dir.parent / 'characters' / 'activity-rule-programs.json')
                                                 .read_text(encoding='utf-8'))['data']}
    def read(name):
        return (a.dir / name).read_text(encoding='utf-8')

    cr = crucible(catalog, scripts_ok, programs, options, mode_records(read('mode-records.tsv')),
                  record_rules(read('mode-records.tsv'), read('mode-options.tsv')), activity_modes(read('activity-modes.tsv')),
                  lobby_block(read('match-options.tsv')),
                  scoreboards(read('mode-records.tsv'), json.loads(read('scoreboard-definitions.json'))['data']))
    write(a.dir / 'crucible.json', cr)
    print(f'{len(strikes)} strikes, {len(raids)} raids, {len(arenas)} arenas and events, '
          f"{len(cr['modes'])} Crucible modes, {len(cr['maps'])} maps, {len(cr['playlists'])} playlists -> {a.dir}")


if __name__ == '__main__':
    main()
