import gzip
import importlib.util
import json
import os
from pathlib import Path
import struct
import sys
import tempfile
import threading
import time
import unittest
import urllib.request
from unittest.mock import patch

REPO = Path(__file__).resolve().parents[1]
TOOL_DIR = REPO / "tools" / "item_manager"


def load_tool(name: str):
    if str(TOOL_DIR) not in sys.path:
        sys.path.insert(0, str(TOOL_DIR))
    spec = importlib.util.spec_from_file_location(name, TOOL_DIR / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class StartTests(unittest.TestCase):
    """The page is up before the item list is read and before the names are downloaded."""

    def test_the_page_answers_first_and_says_what_it_waits_for(self):
        m = load_tool("item_manager")
        listed, named, up = threading.Event(), threading.Event(), threading.Event()
        servers = []

        class Server(m.ThreadingHTTPServer):
            def __init__(self, at, handler):
                super().__init__(("127.0.0.1", 0), handler)
                m.PORT = self.server_address[1]
                servers.append(self)
                up.set()

        def items():
            listed.wait(10)
            return {1: {"content": 1, "name": "", "icon_file": "", "bucket": 2, "tier": 5}}

        def get(path):
            with urllib.request.urlopen(f"http://127.0.0.1:{m.PORT}{path}", timeout=10) as r:
                return r.read()

        import manifest_fetch
        with tempfile.TemporaryDirectory() as tmp, patch.object(m, "ThreadingHTTPServer", Server), patch.object(m, "load_items", items), \
                patch.object(m, "WORK", tmp), patch.object(m, "HOSTED", False), patch.object(m, "NO_FETCH", lambda: False), \
                patch.object(m, "guardian", lambda: {}), patch.object(m, "watch_clan", lambda: None), \
                patch.object(manifest_fetch, "missing", lambda folder: ["x"]), \
                patch.object(m, "ensure_names", lambda say=print: named.wait(10)), patch.object(sys, "argv", ["item_manager.py", "--no-browser"]):
            main = threading.Thread(target=m.main, daemon=True)
            main.start()
            try:
                self.assertTrue(up.wait(5), "the page waits for the list")
                self.assertIn(b"Starting", get("/"))
                listed.set()
                self.assertEqual(json.loads(get("/api/items"))[0]["content"], 1)
                status = json.loads(get("/api/status"))
                self.assertTrue(status["busy"])
                self.assertIn("Downloading", status["message"])
                named.set()
                for _ in range(100):
                    if not json.loads(get("/api/status"))["busy"]:
                        break
                    time.sleep(0.05)
                self.assertFalse(json.loads(get("/api/status"))["busy"])
            finally:
                listed.set()
                named.set()
                for s in servers:
                    s.shutdown()
                    s.server_close()
                main.join(5)

    def test_a_list_that_cannot_be_read_is_said_on_the_page(self):
        m = load_tool("item_manager")
        with patch.object(m, "load_items", side_effect=OSError("gone")), patch.object(m, "NO_FETCH", lambda: True), patch("builtins.print"):
            m.LOADED.clear()
            m.load_behind()
        self.assertTrue(m.LOADED.is_set())
        self.assertIn("gone", m.LOAD_ERROR)


class CompanionToolsTests(unittest.TestCase):
    def test_dress_guardian_helpers_and_responder_guard(self):
        dg = load_tool("dress_guardian")
        dyes = dg.dye_block([(5, 4046), (6, 4047)])
        self.assertEqual(len(dyes), dg.DYE_SLOTS * 4)
        self.assertEqual(struct.unpack_from("<BBH", dyes, 0), (5, 0, 4046))
        self.assertEqual(struct.unpack_from("<BBH", dyes, 4), (6, 0, 4047))

        tmpl = bytearray(dg.ENTRY)
        out = dg.entry_bytes(tmpl, 0xD100000000000001, 401, 2364, 19)
        self.assertEqual(struct.unpack_from("<Q", out, 0)[0], 0xD100000000000001)
        self.assertEqual(struct.unpack_from("<H", out, 8)[0], 401)
        self.assertEqual(struct.unpack_from("<H", out, 0x0A)[0], 19)
        self.assertEqual(struct.unpack_from("<H", out, 0x0C)[0], 2364)

        old_env = os.environ.get("D1_WEAPON_OBJECT_OVERRIDES")
        os.environ["D1_WEAPON_OBJECT_OVERRIDES"] = "401=19,482=44"
        try:
            self.assertEqual(dg.override_for(401), 19)
            self.assertIsNone(dg.override_for(999))
        finally:
            if old_env is None:
                os.environ.pop("D1_WEAPON_OBJECT_OVERRIDES", None)
            else:
                os.environ["D1_WEAPON_OBJECT_OVERRIDES"] = old_env

        with patch.object(sys, "argv", ["dress_guardian.py"]), \
             patch.object(dg.m, "responder_running", return_value=True):
            with self.assertRaises(dg.m.Refused):
                dg.main()

    def test_grids_apply_and_manifest_lookup_synthetic(self):
        grids = load_tool("grids")
        with tempfile.TemporaryDirectory() as tmp:
            mpath = Path(tmp) / "d1-manifest-base.json.gz"
            with gzip.open(mpath, "wt", encoding="utf-8") as f:
                json.dump({"DestinyInventoryItemDefinition": {"123456": {"talentGridHash": 777}}}, f)
            old_cache = grids.CACHE
            grids.CACHE = str(Path(tmp) / "grid-cache.json")
            try:
                g = grids.Grids(str(mpath))
                g.index = {777: 132}
                g.cache["132"] = {"nodes": 3, "active": [0, 2]}
                self.assertEqual(g.for_item(123456), (132, [0, 2]))
                self.assertIsNone(g.for_item(999999))
                el = bytearray(184)
                grids.apply(el, 132, [0, 2])
                self.assertEqual(struct.unpack_from("<H", el, grids.GRID_AT)[0], 132)
                self.assertEqual(list(el[grids.NODES_AT:grids.NODES_AT + 3]), [1, 0, 1])
            finally:
                grids.CACHE = old_cache

    @unittest.skipUnless(
        os.environ.get("D1_EBOOT") and Path(os.environ["D1_EBOOT"]).is_file(),
        "D1_EBOOT not set; skipping live-package item-manager companion test",
    )
    def test_live_eboot_smoke_placeholder(self):
        self.assertTrue(Path(os.environ["D1_EBOOT"]).is_file())
