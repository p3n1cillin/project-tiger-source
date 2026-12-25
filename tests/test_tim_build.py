# SPDX-FileCopyrightText: Copyright 2026 D1 Reimagined contributors
# SPDX-License-Identifier: GPL-2.0-or-later
"""tools/tim/build.py leaves DIM's pictures out of what it publishes, also the ones inside scripts and styles."""
import importlib.util
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("tim_build", Path(__file__).parents[1] / "tools" / "tim" / "build.py")
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)


class TimBuild(unittest.TestCase):
    def test_no_picture_is_published(self):
        with tempfile.TemporaryDirectory() as tmp:
            dist, out = Path(tmp, "dist"), Path(tmp, "out")
            (dist / "static").mkdir(parents=True)
            (dist / "LICENSE.txt").write_text("MIT")
            for name in ("a.png", "b.apng", "c.jpg", "d.ico"):
                (dist / "static" / name).write_bytes(b"picture")
            (dist / "static" / "main.css").write_text("a{b:url(data:image/png;base64,iVBORw0+/=);c:url(data:image/svg+xml;base64,PHN2Zz4=)}")
            (dist / "main.js").write_text('x="data:image/jpeg;base64,/9j/4AA="')
            build.publish(str(dist), str(out))
            self.assertEqual(sorted(p.name for p in out.rglob("*") if p.is_file()), ["LICENSE.txt", "main.css", "main.js"])
            self.assertEqual((out / "static" / "main.css").read_text(), f"a{{b:url({build.EMPTY_PICTURE});c:url(data:image/svg+xml;base64,PHN2Zz4=)}}")
            self.assertEqual((out / "main.js").read_text(), f'x="{build.EMPTY_PICTURE}"')


if __name__ == "__main__":
    unittest.main()
