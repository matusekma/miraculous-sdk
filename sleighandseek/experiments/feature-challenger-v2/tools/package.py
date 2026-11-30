import hashlib
import json
import pathlib
import subprocess
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / "feature-challenger-v2-upload.zip"
paths = [ROOT / "bot.ts", ROOT / "tools/compiler.ts", ROOT / "tools/generate.ts"]
paths.extend((ROOT / "src").rglob("*.ts"))
paths.extend((ROOT / "features").glob("*.feature"))
entries = {str(path.relative_to(ROOT)): path.read_bytes() for path in sorted(paths)}
entries["package.json"] = b'{"name":"sleigh-seek-feature-challenger-v2","version":"2.0.0","type":"module","engines":{"node":">=24"}}\n'
with zipfile.ZipFile(ARCHIVE, "w", compression=zipfile.ZIP_DEFLATED) as archive:
    for name, data in sorted(entries.items()):
        info = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        archive.writestr(info, data)

folder = ROOT / "results/package-smoke"
folder.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(ARCHIVE) as archive:
    assert archive.testzip() is None
    assert "bot.ts" in archive.namelist()
    archive.extractall(folder)
subprocess.run(["node", "tools/generate.ts", "--check"], cwd=folder, check=True, timeout=5)

for side in ["elf", "goblin"]:
    graph = {"0": {"1": 1, "3": 2}, "1": {"0": 1, "2": 1}, "2": {"1": 1, "3": 1}, "3": {"0": 2, "2": 1}}
    static = {"side": side, "graph": graph, "n_nodes": 4, "my_units": [0], "t_max": 20,
              "goblin_max_dwell": 3, "destroy_ticks": 3, "n_roadblocks": 1}
    if side == "elf":
        static["gift_dests"] = {"0": 2}
    elf = {"idx": 0, "node": 0, "transit": None}
    goblin = {"idx": 0, "node": 2, "transit": None, "destroy_timer": 0, "dwell": 3}
    unit = {**(elf if side == "elf" else goblin), "legal_targets": [1, 3]}
    obs = {"tick": 7, "score": 0, "elves": [elf], "goblins": [goblin], "my": [unit], "gifts": [], "roadblocks": []}
    messages = [{"type": "init", "static": static}]
    if side == "elf":
        obs["carrying"] = {"0": [0]}
        messages.extend([
            {"type": "loadout", "view": {"gift_ids": [0], "n_elves": 1}},
            {"type": "slow_tiles", "view": {"n_slow_tiles": 1, "slow_ticks": 8, "carrying": {"0": [0]}}},
            {"type": "elf_starts", "view": {"n_elves": 1, "carrying": {"0": [0]}, "goblin_starts": [2], "roadblocks": [], "default_starts": [0]}}
        ])
    else:
        messages.append({"type": "goblin_setup", "view": {"n_goblins": 1, "n_roadblocks": 1, "n_elves": 1, "default_starts": [2]}})
    messages.extend([{"type": "obs", "obs": obs}, {"type": "game_over", "result": {}}])
    result = subprocess.run(["node", "bot.ts"], cwd=folder, input="".join(json.dumps(m) + "\n" for m in messages),
                            text=True, capture_output=True, timeout=5, check=True)
    replies = [json.loads(line) for line in result.stdout.splitlines()]
    assert len(replies) == len(messages) - 1 and replies[0]["type"] == "ready"
    assert not result.stderr
    assert replies[-1]["type"] == "action" and replies[-1]["tick"] == 7
    assert len(replies[-1]["moves"]) == 1 and replies[-1]["moves"][0] in [None, 1, 3]
    if side == "goblin":
        assert replies[-1]["moves"][0] is not None

report = {"archive": str(ARCHIVE), "bytes": ARCHIVE.stat().st_size, "sha256": hashlib.sha256(ARCHIVE.read_bytes()).hexdigest(),
          "files": sorted(entries), "generated_check": "PASS", "elf_smoke": "PASS", "goblin_smoke": "PASS"}
(ROOT / "results/package.json").write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps(report, indent=2))
