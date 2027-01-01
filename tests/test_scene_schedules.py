# SPDX-License-Identifier: GPL-2.0-or-later
"""The scenes that are activities of their own play from step schedules (D1_AH_MISSION_STEPS): every one the client can
launch has its schedule in every session, starts in the slice set that holds its cinematic, and completes as itself."""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).parents[1]
FIXTURES = ROOT / 'ps4/fixtures/56578'
MISSION = FIXTURES / 'mission'
PROFILES = {name: ROOT / name for name in ('ps4/profiles/full-game.env', 'ps4/hosting/sessions/mission1.env',
                                           'ps4/hosting/sessions/orbit.env', 'tools/launcher/session-base.env')}


def rows(path):
    return [r.split('\t') for r in path.read_text(encoding='utf-8').splitlines() if r and not r.startswith('#')]


def knob(path, name):
    m = re.search(rf'^\??{name}=(.*)$', path.read_text(encoding='utf-8'), re.M)
    return m and m[1].strip()


def scenes():
    """{index: its row's fields} of the cinematic-only activities whose world has no script of ours."""
    out = {}
    for line in (FIXTURES / 'scripts/activities.txt').read_text(encoding='utf-8').splitlines():
        p = line.split()
        if 'kind=cinematic' in p and not line.startswith('#') and not (ROOT / 'ps4/scripts/56578' / p[1]).is_dir():
            out[int(p[0])] = {'world': p[1]} | dict(x.split('=', 1) for x in p[4:])
    return out


def schedule(name):
    return [line.split() for line in (MISSION / name).read_text(encoding='utf-8').splitlines()
            if line.strip() and not line.startswith('#')]


class SceneSchedulesTest(unittest.TestCase):
    def schedules(self, profile):
        """{index: its steps} a session plays."""
        out = {}
        for path in knob(PROFILES[profile], 'D1_AH_MISSION_STEPS').split(';'):
            for step in schedule(path.rsplit('/', 1)[1]):
                out.setdefault(int(step[0]), []).append(step)
        return out

    def test_every_scene_has_its_schedule_in_every_session(self):
        want = set(scenes())
        self.assertLessEqual({165, 167, 186, 195, 206, 229, 382, 384}, want)
        for profile in PROFILES:
            self.assertLessEqual(want, set(self.schedules(profile)), profile)
            client_run = knob(PROFILES[profile], 'D1_AH_SENSOR_AUTHORITY_ACTIVITIES')
            if client_run:  # mission1.env: d1-set-run adds the line
                self.assertLessEqual(want, set(map(int, client_run.split(','))), profile)
        line = re.search(r'D1_AH_SENSOR_AUTHORITY_ACTIVITIES=([0-9,]+)', (ROOT / 'ps4/hosting/d1-set-run').read_text(encoding='utf-8'))
        self.assertLessEqual(want, set(map(int, line[1].split(','))), 'd1-set-run')

    def test_a_scene_starts_where_its_cinematic_is_and_completes_as_itself(self):
        slices = {(r[0], r[1]): r[9].split(',') for r in rows(FIXTURES / 'worlds/slice-sets.tsv')}
        bundles = {r[0]: r for r in rows(FIXTURES / 'worlds/bundles.tsv')}
        starts = {r[0]: r[5] for r in rows(FIXTURES / 'worlds/activities.tsv')}
        steps = self.schedules('ps4/profiles/full-game.env')
        for index, row in scenes().items():
            with self.subTest(index=index, world=row['world']):
                self.assertEqual(starts[str(index)], row['start'])
                here = [bundles[t] for t in slices[row['world'], row['start']]]
                films = {b[1] for b in here if re.match(r'6:', b[3])}
                self.assertEqual(len(films), 1, 'the start slice set holds the cinematic')
                play = next(s for s in steps[index] if '-play' in s[3])
                records = [r for r in (MISSION / play[3]).read_text(encoding='utf-8').splitlines() if ' 0x8080254D ' in r]
                self.assertEqual({r.split()[0] for r in records}, films)
                done = [t for s in steps[index] for t in s if t.startswith('complete=')]
                self.assertEqual(done, [f"complete={row['hash']}:{row['type']}:{row['type2']}:{row['place']}"])

    def test_a_film_waits_for_the_players_game(self):
        """#965: a film that begins while the game still loads leaves out the player's Guardian, Ghost and ship."""
        def playing(name):
            image = [r.split() for r in (MISSION / name).read_text(encoding='utf-8').splitlines() if ' 0x8080254D ' in r]
            return any(bytes.fromhex(r[6])[8] == 1 for r in image)
        for index, steps in self.schedules('ps4/profiles/full-game.env').items():
            with self.subTest(index=index):
                first = next(i for i, s in enumerate(steps) if playing(s[3]))
                self.assertGreater(first, 0, 'not with the first list')
                self.assertRegex(steps[first][1], r'^~\|\d+$')
                self.assertGreaterEqual(int(steps[first][1][2:]), 30, 'the fallback leaves a slow PC time')

    def test_the_scenes_of_rise_of_iron_lead_to_the_iron_temple(self):
        # The client's own activity definitions (+0x98) name what follows: 391 -> 384, 395 -> 382, and both scenes -> 397.
        hashes = {r[0]: r[1] for r in rows(FIXTURES / 'worlds/activities.tsv')}
        for name, index in (('cine-fall-steps.txt', '384'), ('cine-peace-steps.txt', '382')):
            steps = schedule(name)
            self.assertEqual({s[0] for s in steps}, {index})
            self.assertEqual([t for s in steps for t in s if t.startswith('next=')], [f"next=397:{hashes['397']}"])


if __name__ == '__main__':
    unittest.main()
