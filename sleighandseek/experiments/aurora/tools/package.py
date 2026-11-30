"""Build a runtime-only upload and smoke-test the extracted archive on both sides."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import zipfile
from bench import ROOT, manifest

current = manifest(ROOT)
subprocess.run([sys.executable, str(ROOT/'tools/report.py')], check=True, stdout=subprocess.DEVNULL)
assert current == json.loads((ROOT/'results/frozen-source.json').read_text()), 'unbenchmarked source'
assert json.loads((ROOT/'results/report.json').read_text())['all_valid'], 'faulted qualification'
archive = ROOT / 'aurora-upload.zip'
with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED) as z:
    for relative in sorted(current):
        data = (ROOT/relative).read_bytes()
        info = zipfile.ZipInfo(relative,date_time=(2026,1,1,0,0,0))
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        z.writestr(info,data)
assert archive.stat().st_size <= 10*1024*1024
with tempfile.TemporaryDirectory(prefix='aurora-package-') as tmp:
    root = Path(tmp).resolve()  # macOS /var is a symlink to /private/var.
    with zipfile.ZipFile(archive) as z:
        assert len(z.infolist()) <= 2000 and sum(i.file_size for i in z.infolist()) <= 50*1024*1024
        assert 'bot.ts' in z.namelist()
        assert all(not n.startswith(('results/','tools/','test/')) for n in z.namelist())
        z.extractall(root)
    assert manifest(root) == current
    for path in root.rglob('*.ts'):
        for imp in re.findall(r'from\s+["\']([^"\']+)["\']',path.read_text()):
            if imp.startswith('.'):
                resolved = (path.parent/imp).resolve()
                assert resolved.is_relative_to(root) and resolved.is_file(), imp
            else:
                assert imp == 'node:readline', imp
    raw = {'0':{'1':1,'3':2},'1':{'0':1,'2':1},'2':{'1':1,'3':1},'3':{'0':2,'2':1}}
    for side in ['elf','goblin']:
        stat = dict(side=side,graph=raw,n_nodes=4,my_units=[0],t_max=40,n_roadblocks=1,destroy_ticks=3,goblin_max_dwell=3)
        if side == 'elf': stat['gift_dests'] = {'0':2}
        elf = dict(idx=0,node=0,transit=None)
        goblin = dict(idx=0,node=3,transit=None,destroy_timer=0,dwell=3)
        own = elf if side == 'elf' else goblin
        obs = dict(tick=7,score=0,elves=[elf],goblins=[goblin],roadblocks=[],gifts=[dict(gid=0,status='carried')],
                   my=[dict(**own,legal_targets=list(map(int,raw[str(own['node'])])))])
        if side == 'elf': obs['carrying'] = {'0':[0]}
        drafts = ([dict(type='loadout', view=dict(gift_ids=[0], n_elves=1)),
                   dict(type='slow_tiles', view=dict(n_slow_tiles=0, slow_ticks=1, n_elves=1, n_goblins=1, carrying={'0':[0]})),
                   dict(type='elf_starts', view=dict(n_elves=1, carrying={'0':[0]}, goblin_starts=[3], roadblocks=[], default_starts=[0]))]
                  if side == 'elf' else [dict(type='goblin_setup', view=dict(n_goblins=1, n_elves=1, n_gifts=1, n_roadblocks=0, default_starts=[3]))])
        messages = [dict(type='init',static=stat), *drafts, dict(type='obs',obs=obs), dict(type='game_over',result={})]
        data = '\n'.join(json.dumps(m) for m in messages)+'\n'
        result = subprocess.run(['node',str(root/'bot.ts')],input=data,text=True,capture_output=True,timeout=5,check=True)
        assert not result.stderr,result.stderr
        replies = [json.loads(s) for s in result.stdout.splitlines()]
        assert [r['type'] for r in replies] == ['ready', *[d['type'] for d in drafts], 'action']
        assert replies[-1]['tick'] == 7 and len(replies[-1]['moves']) == 1
        move = replies[-1]['moves'][0]
        assert move is None or move in obs['my'][0]['legal_targets']

report = dict(archive=archive.name,sha256=hashlib.sha256(archive.read_bytes()).hexdigest(),bytes=archive.stat().st_size,members=current,
              node=subprocess.check_output(['node','--version'],text=True).strip(),extracted_smoke_sides=['elf','goblin'])
(ROOT/'results/package-manifest.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items() if k!='members'},indent=2))
