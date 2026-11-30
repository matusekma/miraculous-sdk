"""Verify frozen full-field evidence and repeats; write a compact, reproducible report."""
import json
import zipfile
from bench import ROOT, manifest


def load(path):
    return json.loads(path.read_text())


def action_hashes(folder):
    return {(r['seed'], r['side'], 'candidate' if '/source/bot.ts' in r['bot'] else 'opponent'): r['action_sha256']
            for r in load(folder / 'protocol-audit.json')}


def replay_hash_input(folder):
    # Ignore only timestamp and run-specific player paths, never game state or actions.
    out = {}
    with zipfile.ZipFile(folder / 'replays.zip') as archive:
        for filename in archive.namelist():
            data = json.loads(archive.read(filename))
            for key in ('time', 'elf', 'goblin'):
                data.pop(key)
            out[(data['seed'], data['game'])] = data
    return out


def main():
    frozen = load(ROOT / 'results/frozen-source.json')
    assert manifest(ROOT) == frozen, 'unbenchmarked runtime changes'
    opponents = sorted(p.name for p in ROOT.parent.iterdir() if p != ROOT and (p / 'bot.ts').is_file())
    totals = dict(wins=0, draws=0, losses=0, margin=0, candidate_delivered=0, opponent_delivered=0)
    rows, audit = [], {}
    for opponent in opponents:
        folder = ROOT / 'results' / ('final-' + opponent)
        result = load(folder / 'summary.json')
        assert result['valid'], opponent + ': faulty suite'
        assert load(folder / 'source-manifest.json') == frozen
        assert manifest(folder / 'source') == frozen
        assert manifest(ROOT.parent / opponent) == load(folder / 'opponent-manifest.json'), opponent + ': source changed'
        assert [g['seed'] for g in result['games']] == list(range(120, 144))
        for key in totals:
            totals[key] += result[key]
        rows.append(dict(opponent=opponent, **{k: result[k] for k in (*totals, 'normalized_margin', 'points')},
                         nonwins=[g for g in result['games'] if g['candidate'] <= g['opponent']]))
        for player, values in result['protocol'].items():
            acc = audit.setdefault(player, dict(observations=0, echoed_action_ticks=0, max_response_ms={}))
            for key in ('observations', 'echoed_action_ticks'):
                acc[key] += values['counts'][key]
            for phase, elapsed in values['max_response_ms'].items():
                acc['max_response_ms'][phase] = max(acc['max_response_ms'].get(phase, 0), elapsed)
    repeats = []
    for original, repeated in [('final-feature-challenger-v6', 'repeat-v6'), ('final-kit-fox-v2', 'repeat-fox')]:
        a, b = [ROOT / 'results' / label for label in (original, repeated)]
        assert load(b / 'summary.json')['valid']
        assert load(b / 'source-manifest.json') == frozen
        assert action_hashes(a) == action_hashes(b), 'action stream differs'
        assert replay_hash_input(a) == replay_hash_input(b), 'replay state differs'
        repeats.append(dict(original=original, repeat=repeated, matching_action_streams=len(action_hashes(a)),
                            matching_replay_halves=len(replay_hash_input(a)), valid=True))
    total_games = sum(totals[k] for k in ('wins', 'draws', 'losses'))
    report = dict(seeds=list(range(120, 144)), frozen_before_holdout=True, games=total_games, **totals,
                  points=totals['wins'] + totals['draws'] / 2,
                  point_rate=(totals['wins'] + totals['draws'] / 2) / total_games,
                  normalized_margin=sum(r['normalized_margin'] for r in rows) / len(rows),
                  comparisons=rows, audit=audit, repeats=repeats, all_valid=True,
                  limits='Local Node 24/macOS host, not the Linux one-core tournament sandbox. No universal dominance guarantee.')
    (ROOT / 'results/report.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps({k: v for k, v in report.items() if k not in ('comparisons', 'seeds')}, indent=2))


if __name__ == '__main__':
    main()
