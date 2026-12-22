# SPDX-License-Identifier: GPL-2.0-or-later
"""Which CI jobs a pull request may skip: only those that never read a file it changes."""
import re
import runpy
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCOPE = runpy.run_path(str(ROOT / ".github/scripts/ci_scope.py"))


def skipped(*paths):
    return {job for job, skip in SCOPE["skips"](list(paths)).items() if skip}


class CiScope(unittest.TestCase):
    def test_a_job_is_skipped_only_when_no_changed_file_concerns_it(self):
        self.assertEqual(skipped("native/src/vk.c", "docs/STATUS.md", "tests/test_x.py"), {"rust", "scripts", "launcher"})
        self.assertEqual(skipped("ps4/scripts/56578/moon_raid_1/es/a.es"), {"launcher"})
        self.assertEqual(skipped("ps4/d1-server/crates/d1-relay/src/ws.rs"), {"scripts", "launcher"})
        self.assertEqual(skipped("tools/launcher/src/json.cpp"), {"rust", "scripts"})
        self.assertEqual(skipped("tools/launcher/src/json.cpp", "ps4/d1-server/Cargo.lock"), {"scripts"})

    def test_everything_else_runs_everything(self):
        for paths in ([], [".github/workflows/ci.yml", "native/a.c"], ["README.md"], ["ps4/profiles/full-game.env"], ["nativeX/a.c"],
                      ["ps4/fixtures/56578/incidents-56578.tsv"]):
            self.assertFalse(skipped(*paths) & {"rust", "scripts"}, paths)
            self.assertFalse(skipped(*paths), paths)

    def test_no_job_reads_a_folder_it_calls_unread(self):
        # The folders each group's own sources name. A new read of another folder must be taken out of UNREAD first.
        sources = {"rust": (ROOT / "ps4/d1-server", "*.rs"), "scripts": (ROOT / "tools/script-host", "*.mjs"), "launcher": (ROOT / "tools/launcher", "*.cpp")}
        for job, (folder, pattern) in sources.items():
            for f in folder.rglob(pattern):
                if "node_modules" in f.parts or "target" in f.parts or "build" in f.parts:
                    continue
                for path in re.findall(r"""["'`/](?:\.\./){2,}([\w./-]+)""", f.read_text(encoding="utf-8", errors="replace")):
                    self.assertFalse(path.startswith(SCOPE["UNREAD"][job]), f"{f.name} reads {path}, which {job} is said not to read")

    def test_the_workflow_uses_every_group_and_skips_no_matrix_job(self):
        text = (ROOT / ".github/workflows/ci.yml").read_text(encoding="utf-8")
        jobs = dict(re.findall(r"^  ([\w-]+):\n(.*?)(?=^  [\w-]+:\n|\Z)", text, re.S | re.M))
        for job in SCOPE["UNREAD"]:
            self.assertIn(f"skip_{job}: ${{{{ steps.scope.outputs.skip_{job} }}}}", jobs["inputs"])
        gated = {name: body for name, body in jobs.items() if "outputs.skip_" in body and name != "inputs"}
        self.assertEqual(set(gated), {"rust-workspace", "rust-workspace-windows", "clippy", "script-host", "launcher-ui", "launcher-cpp"})
        for name, body in gated.items():
            self.assertIn("needs: inputs\n    if: always() && !cancelled() && needs.inputs.outputs.skip_", body, name)
            self.assertNotIn("matrix:", body, name)  # a skipped matrix job never reports its required checks


if __name__ == "__main__":
    unittest.main()
