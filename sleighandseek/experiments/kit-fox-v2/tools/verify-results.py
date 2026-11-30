"""Verify qualified final snapshots and repeated action streams; retain failed trials separately."""
import json
from pathlib import Path
from bench import ROOT, manifest, summarize, compress_replays

RUNS=['final-v4-retry','final-v5']
REPEATS=['final-fox','final-fox-repeat']
current=manifest(ROOT)
report={'qualified':{},'repeatability_only':{},'other_runs':{},'incomplete':[]}
for folder in sorted((ROOT/'results').iterdir()):
    if not folder.is_dir() or not (folder/'source-manifest.json').exists():
        continue
    recorded=json.loads((folder/'source-manifest.json').read_text())
    assert recorded==manifest(folder/'source'),f'snapshot drift: {folder.name}'
    if not (folder/'protocol-audit.json').exists():
        report['incomplete'].append(folder.name)
        compress_replays(folder)
        continue
    summary=summarize(folder)
    if folder.name in RUNS + REPEATS:
        assert recorded==current,f'final source drift: {folder.name}'
        command=json.loads((folder/'command.json').read_text())
        rival=Path(command['argv'][4]).parent
        assert manifest(rival)==json.loads((folder/'opponent-manifest.json').read_text()),f'opponent drift: {folder.name}'
        if folder.name in RUNS:
            assert summary['valid'],f'faulted final suite: {folder.name}'
            report['qualified'][folder.name]=summary
        else:
            assert summary['runner_valid'],f'runner faults in repeatability evidence: {folder.name}'
            report['repeatability_only'][folder.name]=summary
    else:
        report['other_runs'][folder.name]={k:summary[k] for k in ('wins','draws','losses','margin','normalized_margin','valid')}
    compress_replays(folder)
assert set(report['qualified'])==set(RUNS),'missing qualification run'

def streams(name):
    folder=ROOT/'results'/name
    rows=json.loads((folder/'protocol-audit.json').read_text())
    candidate=(folder/'source/bot.ts').resolve()
    return {(r['seed'],r['side'],Path(r['bot']).resolve()==candidate):r['action_sha256'] for r in rows}

assert streams('final-fox')==streams('final-fox-repeat'),'repeated action streams differ'
report['matching_repeat_streams']=len(streams('final-fox'))
# The original Kit Fox remains byte-identical to the control's recorded opponent.
assert manifest(ROOT.parent/'kit-fox')==json.loads((ROOT/'results/00-control/opponent-manifest.json').read_text()),'original Kit Fox changed'
report['original_fox_unchanged']=True
(ROOT/'results/verification.json').write_text(json.dumps(report,indent=2)+'\n')
for name,s in report['qualified'].items():
    print(name,{k:s[k] for k in ('wins','draws','losses','margin','valid')})
print('Matching player action streams:',report['matching_repeat_streams'])
print('Incomplete, excluded:',report['incomplete'])
print('Runner faults or measured overruns, excluded:',[name for name,s in report['other_runs'].items() if not s['valid']])
print('Repeatability only (wall-clock overruns prevent timing qualification):',REPEATS)
