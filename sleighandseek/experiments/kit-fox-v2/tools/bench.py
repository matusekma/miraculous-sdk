"""Snapshot and audit side-swapped games using the unchanged player-kit engine.
Usage (Node 24 on PATH): python3 tools/bench.py LABEL OPPONENT [SEEDS]
OPPONENT is a sibling experiment name; SEEDS defaults to 0-11.
"""
import collections
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def manifest(root):
    files = [root / 'bot.ts', *sorted((root / 'src').rglob('*.ts'))]
    if (root / 'package.json').exists():
        files.append(root / 'package.json')
    return {str(p.relative_to(root)): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}


def summarize(folder):
    rows = json.loads((folder / 'protocol-audit.json').read_text())
    games = collections.defaultdict(dict)
    protocol = {}
    candidate_entry = (folder / 'source' / 'bot.ts').resolve()
    for label, candidate in [('candidate', True), ('opponent', False)]:
        selected = [r for r in rows if (Path(r['bot']).resolve() == candidate_entry) == candidate]
        counts = collections.Counter()
        timings = collections.defaultdict(float)
        for r in selected:
            counts.update(r['counts'])
            for key, ms in r['max_response_ms'].items():
                timings[key] = max(timings[key], ms)
            if r['side'] == 'elf':
                games[r['seed']][label] = r['result']['score']
                games[r['seed']]['gifts'] = r['result']['n_gifts']
        protocol[label] = dict(counts=dict(counts), max_response_ms=dict(timings),
            deadline_overruns={phase:ms for phase,ms in timings.items() if ms >= (100 if phase == 'action' else 5000)},
            faults={k:v for k,v in counts.items() if k not in ('observations','echoed_action_ticks') and v},
            forfeits=sum(bool(r['forfeit']) for r in selected), stderr_processes=sum(bool(r['stderr_tail']) for r in selected))
    assert len(rows) == 4 * len(games), 'incomplete or duplicate process audits'
    assert games and all('candidate' in g and 'opponent' in g for g in games.values()), 'incomplete paired games'
    result = dict(wins=0, draws=0, losses=0, candidate_delivered=0, opponent_delivered=0, normalized_margin=0, games=[], protocol=protocol)
    for seed, game in sorted(games.items()):
        delta = game['candidate'] - game['opponent']
        result['wins' if delta > 0 else 'losses' if delta < 0 else 'draws'] += 1
        result['candidate_delivered'] += game['candidate']
        result['opponent_delivered'] += game['opponent']
        result['normalized_margin'] += delta / game['gifts'] / len(games)
        result['games'].append(dict(seed=seed, **game))
    result['margin'] = result['candidate_delivered'] - result['opponent_delivered']
    result['points'] = result['wins'] + result['draws'] / 2
    result['runner_valid'] = all(not p['faults'] and not p['forfeits'] and not p['stderr_processes'] for p in protocol.values())
    result['valid'] = result['runner_valid'] and all(not p['deadline_overruns'] for p in protocol.values())
    (folder / 'summary.json').write_text(json.dumps(result, indent=2) + '\n')
    return result


def compress_replays(folder):
    replays = folder / 'replays'
    if not replays.exists():
        return
    with zipfile.ZipFile(folder / 'replays.zip', 'w', compression=zipfile.ZIP_DEFLATED) as z:
        for file in sorted(replays.rglob('*')):
            if file.is_file():
                z.write(file, file.relative_to(replays))
    # Only generated replays beneath this newly created run directory are removed.
    shutil.rmtree(replays)


def run(label, opponent, seeds):
    folder = ROOT / 'results' / label
    folder.mkdir(parents=True, exist_ok=False)
    rival = ROOT.parent / opponent
    before = manifest(rival)
    snapshot = folder / 'source'
    snapshot.mkdir()
    shutil.copytree(ROOT / 'src', snapshot / 'src')
    for name in ('bot.ts','package.json'):
        shutil.copy2(ROOT / name, snapshot / name)
    own = manifest(snapshot)
    for name, data in [('source-manifest.json', own), ('opponent-manifest.json', before)]:
        (folder / name).write_text(json.dumps(data, indent=2) + '\n')
    command = [sys.executable, '-u', str(ROOT / 'tools/run-match.py'), str(snapshot / 'bot.ts'), str(rival / 'bot.ts'), '--seeds', seeds, '--log', str(folder / 'replays')]
    (folder / 'command.json').write_text(json.dumps(dict(argv=command, node=subprocess.check_output(['node','--version'],text=True).strip(), python=sys.version),indent=2)+'\n')
    start = time.monotonic()
    with (folder / 'transcript.txt').open('w') as out:
        subprocess.run(command, check=True, stdout=out, stderr=subprocess.STDOUT, env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1'))
    assert manifest(snapshot) == own and manifest(rival) == before, 'source changed during match'
    result = summarize(folder)
    result['elapsed_seconds'] = time.monotonic() - start
    (folder / 'summary.json').write_text(json.dumps(result,indent=2)+'\n')
    compress_replays(folder)
    print(json.dumps({k:result[k] for k in ('wins','draws','losses','margin','normalized_margin','valid','elapsed_seconds')}),flush=True)


if __name__ == '__main__':
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    run(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv)>3 else '0-11')
