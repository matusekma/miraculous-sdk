// Deterministic work caps; tune only through reproducible source snapshots.
export const PARAMS = {
  balance: 1.4, sacrificeIsolation: 0.35, roadblockCandidates: 160,
  startSafety: 0.35, risk: 6, dangerRisk: 10, crossingLoss: 30,
  secondThreat: 1.5, horizon: 20, recoveryTicks: 14,
  bayesWeight: 0.65, cutterRadius: 28, cutterNodes: 220,
  squadHysteresis: 4, cutterChase: 0.006, cutterSlow: 0.035,
};
