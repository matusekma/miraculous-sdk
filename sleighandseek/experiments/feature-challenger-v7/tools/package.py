import hashlib
import json
import pathlib
import re
import subprocess
import zipfile

root = pathlib.Path(__file__).resolve().parents[1]
files = [root / name for name in ("bot.ts", "package.json", "README.md", "tsconfig.json")]
for folder in ("src", "features", "test"):
    files.extend(path for path in (root / folder).rglob("*") if path.is_file())
files.extend(root / "tools" / name for name in ("compiler.ts", "generate.ts"))
archive = root / "candidate-upload.zip"
with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as output:
    for path in sorted(files):
        info = zipfile.ZipInfo(path.relative_to(root).as_posix(), date_time=(2026, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        output.writestr(info, path.read_bytes())
smoke = root / "results/upload-smoke"
with zipfile.ZipFile(archive) as source:
    assert "bot.ts" in source.namelist()
    assert len(source.namelist()) <= 2000
    assert sum(item.file_size for item in source.infolist()) <= 50_000_000
    assert all(not pathlib.PurePosixPath(name).is_absolute() and ".." not in pathlib.PurePosixPath(name).parts for name in source.namelist())
    source.extractall(smoke)
    for path in [smoke / "bot.ts", *sorted((smoke / "src").rglob("*.ts"))]:
        for specifier in re.findall(r'from ["\']([^"\']+)["\']', path.read_text()):
            if specifier.startswith("node:"):
                continue
            target = (path.parent / specifier).resolve()
            assert target.is_relative_to(smoke.resolve()) and target.is_file(), specifier
assert archive.stat().st_size <= 10_000_000

graph = {"0": {"1": 1, "2": 2}, "1": {"0": 1, "3": 1}, "2": {"0": 2, "3": 1}, "3": {"1": 1, "2": 1}}
for side in ("elf", "goblin"):
    static = {"side": side, "graph": graph, "n_nodes": 4, "my_units": [0], "t_max": 200,
              "destroy_ticks": 3, "goblin_max_dwell": 3, "n_roadblocks": 0, "n_slow_tiles": 1, "slow_ticks": 8}
    if side == "elf":
        static["gift_dests"] = {"0": 3}
    messages = [{"type": "init", "static": static}]
    if side == "elf":
        messages.extend([{"type": "loadout", "view": {"gift_ids": [0], "n_elves": 1}},
                         {"type": "slow_tiles", "view": {"n_slow_tiles": 1, "slow_ticks": 8, "carrying": {"0": [0]}}},
                         {"type": "elf_starts", "view": {"n_elves": 1, "carrying": {"0": [0]}, "goblin_starts": [1],
                                                       "roadblocks": [], "default_starts": [0]}}])
    else:
        messages.append({"type": "goblin_setup", "view": {"n_elves": 1, "n_goblins": 1, "n_roadblocks": 0, "default_starts": [1]}})
    elf = {"idx": 0, "node": 0, "transit": None}
    goblin = {"idx": 0, "node": 1, "transit": None, "destroy_timer": 0, "dwell": 3}
    unit = elf if side == "elf" else goblin
    legal = [int(node) for node in graph[str(unit["node"])]]
    obs = {"tick": 17, "score": 0, "elves": [elf], "goblins": [goblin], "gifts": [], "roadblocks": [],
           "my": [{**unit, "legal_targets": legal}]}
    if side == "elf":
        obs["carrying"] = {"0": [0]}
    messages.extend([{"type": "obs", "obs": obs}, {"type": "game_over", "result": {}}])
    process = subprocess.run(["node", str(smoke / "bot.ts")], input="".join(json.dumps(m) + "\n" for m in messages),
                             text=True, capture_output=True, timeout=5, cwd=smoke)
    assert process.returncode == 0 and not process.stderr, process.stderr
    replies = [json.loads(line) for line in process.stdout.splitlines()]
    assert len(replies) == len(messages) - 1
    assert replies[0]["type"] == "ready"
    action = replies[-1]
    assert action["type"] == "action" and action["tick"] == 17
    assert len(action["moves"]) == 1 and (action["moves"][0] is None or action["moves"][0] in legal)

manifest = {"archive": str(archive), "bytes": archive.stat().st_size,
            "sha256": hashlib.sha256(archive.read_bytes()).hexdigest(), "archive_smoke": {"elf": "pass", "goblin": "pass"},
            "files": {path.relative_to(root).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest() for path in sorted(files)}}
(root / "results/package-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
print(json.dumps({key: value for key, value in manifest.items() if key != "files"}, indent=2))
