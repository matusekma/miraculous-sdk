// Deterministic work caps; tune only through reproducible source snapshots.
export const PARAMS = {
  balance: 1.4, sacrificeIsolation: 0.35, roadblockCandidates: 160,
  startSafety: 0.35, risk: 6, dangerRisk: 10, crossingLoss: 30,
  secondThreat: 1.5, horizon: 20, recoveryTicks: 14,
  goalWeight: 0.5,
  reserveCatches: true,
  tacticalSearch: false,
  tacticalCargoLimit: 3,
  timeForecast: false,
  elfBottlenecks: true,
  goblinBottlenecks: false,
  pocketRisk: 10,
  forecastTicks: 12,
  forecastDepth: 12,
  forecastTasks: 49,
};
export const HUNTER = {
  movement: {exits: 4, depth: 3, endgame: 100, loop: 3, inertia: 1.2},
  contain: {late: 1, early: 0.25, crowd: 5},
  intercept: {late: 1.5, early: 0.45, crowd: 3},
  sweep: {late: 0.8, early: 0.6, crowd: 4},
  finish: {late: 0.9, early: 0.4, crowd: 2},
};
