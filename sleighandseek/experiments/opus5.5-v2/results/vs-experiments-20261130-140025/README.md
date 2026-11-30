# Opus 5.5 v2 vs other experiments

Node v24.18.0; direct official play.py; seeds 0–11; roles swapped on each map. All runtime sources were frozen before evaluation.

| Opponent | Opus v2 W/D/L | Opus v2 deliveries | Opponent deliveries | Margin | Forfeits |
| --- | --- | ---: | ---: | ---: | ---: |
| astra | 12/0/0 | 1130 | 927 | +203 | 0 |
| feature-challenger | 12/0/0 | 1140 | 998 | +142 | 0 |
| feature-challenger-v2 | 12/0/0 | 1164 | 995 | +169 | 0 |
| feature-challenger-v3 | 7/1/4 | 1045 | 1021 | +24 | 0 |
| feature-challenger-v4 | 7/0/5 | 1045 | 1024 | +21 | 0 |
| kit-fox | 11/0/1 | 1257 | 1059 | +198 | 0 |
| opus5.5-v1 | 7/0/5 | 1061 | 993 | +68 | 0 |
| sol56 | 12/0/0 | 1438 | 826 | +612 | 0 |
| sol61 | 12/0/0 | 1303 | 919 | +384 | 0 |

Total: 92 wins, 1 draws, 15 losses in 108 matches / 216 halves.

Each matchup retains its command, transcript, scores and full compressed replay halves. Decompress .json.gz before opening a replay in the official viewer. Source archives/manifests and runnable snapshots live here too. No bot source was modified. No independent per-response timeout audit was collected; zero forfeits alone does not prove zero timeouts. This is one local fixed-corpus run, not a tournament or sandbox guarantee.

Live sources changed during evaluation: ['kit-fox']. Results still describe the unchanged frozen copies.
