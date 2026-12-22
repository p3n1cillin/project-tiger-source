# SPDX-License-Identifier: GPL-2.0-or-later
"""Synthetic storage tests only: no codec, game input, or server is used."""
import importlib.util
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

TOOL = Path(__file__).resolve().parents[1] / 'tools/ps4_setup/d1-mission-gear.py'
spec = importlib.util.spec_from_file_location('mission_gear_storage', TOOL)
gear = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gear)


class MissionGearStorage(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.out = Path(directory.name) / 'characters'
        self.names = [gear.GRANT, *(Path(d) / 'element.bin' for d in gear.GEAR_DIRS)]
        for name in self.names:
            self.write(self.out / name, b'old')
        self.note = self.out / gear.GEAR_DIRS[0] / 'notes.txt'
        self.write(self.note, b'keep')

    @staticmethod
    def write(path, content):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)

    def simulate(self, fx, stage):
        self.assertNotEqual(stage, self.out)
        for name in self.names:
            self.write(stage / name, b'new')
        return {'example': (1, 2)}

    def test_generation_failure_preserves_all_existing_files(self):
        def fail(fx, stage):
            self.write(stage / self.names[0], b'partial')
            raise ValueError('synthetic failure')
        with patch.object(gear, 'generate', side_effect=fail), self.assertRaises(ValueError):
            gear.build(None, self.out)
        self.assertEqual([p.read_bytes() for p in map(self.out.joinpath, self.names)], [b'old'] * 3)
        self.assertEqual(self.note.read_bytes(), b'keep')
        self.assertFalse(list(self.out.glob('.mission-gear*')))

    def test_validation_rejects_stale_bin_without_deleting_it(self):
        stale = self.out / gear.GEAR_DIRS[1] / 'unknown.bin'
        self.write(stale, b'keep')
        with patch.object(gear, 'generate', side_effect=self.simulate):
            for check in (True, False):
                with self.subTest(check=check), self.assertRaisesRegex(ValueError, 'unexpected'):
                    gear.build(None, self.out, check=check)
        self.assertEqual(stale.read_bytes(), b'keep')
        self.assertEqual((self.out / self.names[0]).read_bytes(), b'old')

    def test_success_and_check_preserve_unrelated_files(self):
        with patch.object(gear, 'generate', side_effect=self.simulate):
            self.assertEqual(gear.build(None, self.out), {'example': (1, 2)})
            gear.build(None, self.out, check=True)
        self.assertEqual([p.read_bytes() for p in map(self.out.joinpath, self.names)], [b'new'] * 3)
        self.assertEqual(self.note.read_bytes(), b'keep')

    def test_mid_promotion_failure_restores_old_and_removes_new(self):
        (self.out / self.names[0]).unlink()
        final = self.out / self.names[-1]
        replace = Path.replace
        def fail_last(src, dest):
            if dest == final and 'new' in src.relative_to(self.out).parts:
                raise PermissionError('synthetic sharing failure')
            return replace(src, dest)
        with patch.object(gear, 'generate', side_effect=self.simulate), patch.object(Path, 'replace', fail_last):
            with self.assertRaises(PermissionError):
                gear.build(None, self.out)
        self.assertFalse((self.out / self.names[0]).exists())
        self.assertEqual([p.read_bytes() for p in map(self.out.joinpath, self.names[1:])], [b'old'] * 2)
        self.assertEqual(self.note.read_bytes(), b'keep')
        self.assertFalse(list(self.out.glob('.mission-gear*')))

    def test_failed_rollback_keeps_backup_and_blocks_next_writer(self):
        final = self.out / self.names[-1]
        replace = Path.replace
        def fail(src, dest):
            if dest == final:
                raise PermissionError('synthetic installation and rollback failure')
            return replace(src, dest)
        with patch.object(gear, 'generate', side_effect=self.simulate), patch.object(Path, 'replace', fail):
            with self.assertRaisesRegex(RuntimeError, 'rollback incomplete'):
                gear.build(None, self.out)
        backups = list(self.out.glob('.mission-gear-*/old'))
        self.assertEqual(len(backups), 1)
        self.assertEqual((backups[0] / self.names[-1]).read_bytes(), b'old')
        self.assertEqual(self.note.read_bytes(), b'keep')
        with self.assertRaises(FileExistsError):
            gear.build(None, self.out)

    def test_absent_destination_and_parents_are_removed_after_failure(self):
        existing = self.out.parent
        target = existing / 'new-parent' / 'new-root'
        before = set(existing.rglob('*'))
        real_replace = Path.replace
        final = target / self.names[-1]
        def fail_last(src, dest):
            if dest == final:
                raise PermissionError('synthetic failure')
            return real_replace(src, dest)
        with patch.object(gear, 'generate', side_effect=self.simulate), patch.object(Path, 'replace', fail_last):
            with self.assertRaises(PermissionError):
                gear.build(None, target)
        self.assertEqual(set(existing.rglob('*')), before)
