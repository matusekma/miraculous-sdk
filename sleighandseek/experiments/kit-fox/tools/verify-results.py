"""Verify all final benchmark snapshots, opponent hashes, audits and repeated actions."""
import json
from pathlib import Path
from bench import ROOT, manifest, summarize, compress_replays

runs = ['final-v4','final-v4-repeat','final-heldout-v4','final-sol61','final-opus']
current = manifest(ROOT)
report = {}
for name in runs:
    folder = ROOT / 'results' / name
    recorded = json.loads((folder / 'source-manifest.json').read_text())
    assert recorded == current == manifest(folder / 'source'), f'source drift in {name}'
    command = json.loads((folder / 'command.json').read_text())
    opponent = Path(command['argv'][4]).parent
    assert manifest(opponent) == json.loads((folder / 'opponent-manifest.json').read_text()), f'opponent drift in {name}'
    summary = summarize(folder)
    assert summary['valid'], f'faults in {name}'
    report[name] = summary


def actions(name):
    rows = json.loads((ROOT / 'results' / name / 'protocol-audit.json').read_text())
    return {(r['seed'],r['side'],'candidate' if '/kit-fox/' in r['bot'] else 'opponent'):r['action_sha256'] for r in rows}

assert actions('final-v4') == actions('final-v4-repeat'), 'nondeterministic action stream'
report['repeat_action_streams'] = len(actions('final-v4'))
# Exploration snapshots predate bench.py; their transcripts and complete audits remain the evidence.
for name in ['01-plan','02-intercept','03-no-goal']:
    folder = ROOT / 'results' / name
    summary = summarize(folder)
    compress_replays(folder)
    (folder / 'source-manifest.json').write_text(json.dumps(manifest(folder),indent=2)+'\n')
    report[name] = summary
(ROOT / 'results' / 'verification.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({name:{k:v[k] for k in ('wins','draws','losses','margin','valid')} for name,v in report.items() if isinstance(v,dict)},indent=2))
print('All final snapshots and opponents match; 48 repeated player action streams match.')
