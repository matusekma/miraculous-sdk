import hashlib
import json
import pathlib
import posixpath
import re
import subprocess
import unittest
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / "candidate-upload.zip"


class PackageTests(unittest.TestCase):
    def test_root_entry_and_site_limits(self):
        with zipfile.ZipFile(ARCHIVE) as archive:
            names = archive.namelist()
            self.assertIn("bot.ts", names)
            self.assertEqual(len(names), len(set(names)))
            self.assertLessEqual(len(names), 2000)
            self.assertLessEqual(sum(p.file_size for p in archive.infolist()), 50_000_000)
            self.assertTrue(all(not pathlib.PurePosixPath(n).is_absolute() and ".." not in pathlib.PurePosixPath(n).parts for n in names))
        self.assertLessEqual(ARCHIVE.stat().st_size, 10_000_000)

    def test_every_archive_byte_matches_current_source_manifest(self):
        manifest = json.loads((ROOT / "results/package-manifest.json").read_text())
        self.assertEqual(hashlib.sha256(ARCHIVE.read_bytes()).hexdigest(), manifest["sha256"])
        with zipfile.ZipFile(ARCHIVE) as archive:
            self.assertEqual(set(archive.namelist()), set(manifest["files"]))
            for name, digest in manifest["files"].items():
                self.assertEqual(hashlib.sha256(archive.read(name)).hexdigest(), digest)
                self.assertEqual(archive.read(name), (ROOT / name).read_bytes())

    def test_runtime_imports_are_contained_and_standard_library_only(self):
        with zipfile.ZipFile(ARCHIVE) as archive:
            for name in archive.namelist():
                if name != "bot.ts" and not name.startswith("src/"):
                    continue
                source = archive.read(name).decode()
                for specifier in re.findall(r'from ["\']([^"\']+)["\']', source):
                    if specifier.startswith("node:"):
                        self.assertEqual(specifier, "node:readline")
                    else:
                        target = posixpath.normpath(posixpath.join(posixpath.dirname(name), specifier))
                        self.assertFalse(target.startswith("../"))
                        self.assertIn(target, archive.namelist())
                self.assertNotIn("node:fs", source)

    def test_archive_omits_replays_opponents_and_evaluator(self):
        with zipfile.ZipFile(ARCHIVE) as archive:
            self.assertFalse(any(n.startswith("results/") for n in archive.namelist()))
            self.assertNotIn("tools/run-match.py", archive.namelist())
            self.assertEqual(set(n for n in archive.namelist() if n.startswith("tools/")), {"tools/compiler.ts", "tools/generate.ts"})

    def test_extracted_feature_compilation_is_fresh(self):
        smoke = ROOT / "results/upload-smoke"
        path = smoke / "src/generated/feature-config.ts"
        before = path.read_bytes()
        subprocess.run(["node", "tools/generate.ts"], cwd=smoke, check=True, capture_output=True)
        self.assertEqual(before, path.read_bytes())


if __name__ == "__main__":
    unittest.main(verbosity=2)
