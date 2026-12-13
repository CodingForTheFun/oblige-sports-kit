// Leakage-safe evaluation metrics for settled player-prop predictions.
// Pure functions only: no training, provider, or production-model behavior changes.

const strictNum = (value) => {
  if (value === null || value === undefined || typeof value === 'boolean' || typeof value === 'object') return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

// American prices are at least 100 in magnitude; anything else is not a price.
const validAmerican = (o) => o !== null && Number.isFinite(o) && Math.abs(o) >= 100;

export function americanProfit(odds, stake = 1) {
  const o = strictNum(odds);
  if (!validAmerican(o)) return null;
  return o > 0 ? stake * (o / 100) : stake * (100 / Math.abs(o));
}

export function americanImpliedProbability(odds) {
  const o = strictNum(odds);
  if (!validAmerican(o)) return null;
  return o > 0 ? 100 / (o + 100) : Math.abs(o) / (Math.abs(o) + 100);
}

export function noVigProbability(overOdds, underOdds) {
  const over = americanImpliedProbability(overOdds);
  const under = americanImpliedProbability(underOdds);
  if (over === null || under === null || over + under <= 0) return null;
  return over / (over + under);
}

const clampProbability = (value) => Math.min(1 - 1e-12, Math.max(1e-12, Number(value)));

export function brier(probability, outcome) {
  const p = strictNum(probability);
  const y = strictNum(outcome);
  if (p === null || y === null || p < 0 || p > 1 || ![0, 1].includes(y)) return null;
  return (p - y) ** 2;
}

export function logLoss(probability, outcome) {
  const p0 = strictNum(probability);
  const y = strictNum(outcome);
  if (p0 === null || y === null || p0 < 0 || p0 > 1 || ![0, 1].includes(y)) return null;
  const p = clampProbability(p0);
  return -(y * Math.log(p) + (1 - y) * Math.log(1 - p));
}

export function brierSkillScore(modelBrier, baselineBrier) {
  const m = strictNum(modelBrier);
  const b = strictNum(baselineBrier);
  if (m === null || b === null || b <= 0) return null;
  return 1 - m / b;
}

/**
 * Equal-width reliability buckets + Expected/Max Calibration Error (ECE / MCE).
 * Each pair is [predictedProbability, binaryOutcome (0|1)].
 */
export function calibrationBuckets(pairs = [], binCount = 10) {
  const count = Math.max(2, Math.min(20, Math.floor(Number(binCount) || 10)));
  // Normalize to numbers before summing: a numeric string otherwise turns sumP into string concatenation.
  const valid = (Array.isArray(pairs) ? pairs : []).flatMap((item) => {
    if (!Array.isArray(item) || (item[1] !== 0 && item[1] !== 1)) return [];
    const p = strictNum(item[0]);
    return p !== null && p >= 0 && p <= 1 ? [[p, item[1]]] : [];
  });
  const bins = Array.from({ length: count }, (_, idx) => ({
    index: idx,
    low: Number((idx / count).toFixed(4)),
    high: Number(((idx + 1) / count).toFixed(4)),
    count: 0,
    sumP: 0,
    sumY: 0,
  }));
  for (const [p, y] of valid) {
    const idx = Math.min(count - 1, Math.floor(p * count));
    bins[idx].count += 1;
    bins[idx].sumP += p;
    bins[idx].sumY += y;
  }
  const n = valid.length;
  let ece = 0;
  let mce = 0;
  const buckets = bins.map((bin) => {
    const avgPredicted = bin.count ? bin.sumP / bin.count : null;
    const empiricalRate = bin.count ? bin.sumY / bin.count : null;
    const gap = bin.count ? Math.abs(avgPredicted - empiricalRate) : null;
    if (gap !== null) {
      ece += (bin.count / n) * gap;
      mce = Math.max(mce, gap);
    }
    return {
      low: bin.low,
      high: bin.high,
      count: bin.count,
      avgPredicted,
      empiricalRate,
      absGap: gap,
    };
  });
  return {
    rows: n,
    ece: n ? ece : null,
    mce: n ? mce : null,
    buckets,
  };
}

/** Deterministic game-clustered bootstrap 95% CI for mean(values) where items are { game, value }. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gameClusteredBootstrapInterval(items = [], { reps = 1000, seed = 17, minClusters = 10 } = {}) {
  const byGame = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const v = strictNum(item?.value);
    if (v === null) continue;
    // Missing game identity cannot establish independent clusters for a confidence interval.
    const game = item?.game ?? item?.gameId;
    const key = game === null || game === undefined ? '' : String(game).trim();
    if (!key) continue;
    const list = byGame.get(key) || [];
    list.push(v);
    byGame.set(key, list);
  }
  const clusters = [...byGame.values()];
  if (clusters.length < Math.max(2, Number(minClusters) || 10)) return null;
  const boundedReps = Math.max(100, Math.min(5000, Math.floor(Number(reps) || 1000)));
  const rand = mulberry32(seed);
  const means = [];
  for (let i = 0; i < boundedReps; i += 1) {
    let sum = 0;
    let n = 0;
    for (let j = 0; j < clusters.length; j += 1) {
      const cluster = clusters[Math.floor(rand() * clusters.length)];
      for (const v of cluster) {
        sum += v;
        n += 1;
      }
    }
    if (n > 0) means.push(sum / n);
  }
  if (!means.length) return null;
  means.sort((a, b) => a - b);
  return [
    Number(means[Math.floor(means.length * 0.025)].toFixed(6)),
    Number(means[Math.floor(means.length * 0.975)].toFixed(6)),
  ];
}

/**
 * Closing Line Value in probability points toward the selected side.
 * Only computed when verified closing odds at the exact same line exist — never fabricated.
 */
export function closingLineValue(row) {
  const side = String(row?.selectedSide || '').toUpperCase();
  if (side !== 'OVER' && side !== 'UNDER') return null;
  const line = strictNum(row?.line);
  // A closing price without its verified line cannot prove same-line CLV.
  const closingLine = strictNum(row?.closingLine);
  if (line === null || closingLine === null || Math.abs(closingLine - line) > 1e-9) return null;
  const openOver = noVigProbability(row?.overOdds, row?.underOdds);
  const closeOver = strictNum(row?.closingProbabilityOver) ?? noVigProbability(row?.closingOverOdds, row?.closingUnderOdds);
  if (openOver === null || closeOver === null || closeOver <= 0 || closeOver >= 1) return null;
  const toward = side === 'OVER' ? 1 : -1;
  return toward * (closeOver - openOver);
}

export function settlePrediction(row) {
  const p = strictNum(row?.probabilityOver);
  const actual = strictNum(row?.actual);
  const line = strictNum(row?.line);
  if (p === null || actual === null || line === null) return null;
  if (p < 0 || p > 1) return null;
  // Prospective only: a prediction counts when it was captured before the
  // game started. Rows without both timestamps, or captured at or after the
  // start, could carry knowledge of the outcome and are excluded.
  const capturedAt = Date.parse(String(row?.createdAt ?? ''));
  const startsAt = Date.parse(String(row?.gameStartTime ?? row?.startTime ?? ''));
  if (!Number.isFinite(capturedAt) || !Number.isFinite(startsAt) || capturedAt >= startsAt) return null;

  const outcome = actual === line ? null : actual > line ? 1 : 0;
  if (outcome === null) return { ...row, outcome: null, push: true, modelBrier: null, modelLogLoss: null, profit: 0, clv: closingLineValue(row) };

  const side = String(row?.selectedSide || '').toUpperCase();
  const hasBet = side === 'OVER' || side === 'UNDER';
  const selectedOdds = hasBet ? strictNum(side === 'OVER' ? row?.overOdds : row?.underOdds) : null;
  const won = hasBet ? (side === 'OVER' ? outcome === 1 : outcome === 0) : null;
  const winProfit = hasBet ? americanProfit(selectedOdds, 1) : null;
  const profit = !hasBet || winProfit === null ? null : won ? winProfit : -1;
  const marketP = noVigProbability(row?.overOdds, row?.underOdds);
  const histP = strictNum(row?.historicalProbabilityOver);
  const filteredP = strictNum(row?.filteredProbabilityOver);

  return {
    ...row,
    outcome,
    push: false,
    won,
    modelBrier: brier(p, outcome),
    modelLogLoss: logLoss(p, outcome),
    marketProbabilityOver: marketP,
    marketBrier: marketP === null ? null : brier(marketP, outcome),
    marketLogLoss: marketP === null ? null : logLoss(marketP, outcome),
    historicalBrier: histP !== null && histP >= 0 && histP <= 1 ? brier(histP, outcome) : null,
    filteredBrier: filteredP !== null && filteredP >= 0 && filteredP <= 1 ? brier(filteredP, outcome) : null,
    clv: closingLineValue(row),
    profit,
  };
}

// A push is a wager only when a side was selected at a real price.
const isWager = (row) => {
  const side = String(row?.selectedSide || '').toUpperCase();
  return (side === 'OVER' || side === 'UNDER') && americanProfit(side === 'OVER' ? row?.overOdds : row?.underOdds) !== null;
};

const avg = (values) => {
  const xs = values.filter(Number.isFinite);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
};

export function summarize(rows, { minRows = 100, minGames = 20 } = {}) {
  const settled = rows.map(settlePrediction).filter(Boolean);
  const graded = settled.filter((row) => !row.push);
  const withMarket = graded.filter((row) => Number.isFinite(row.marketBrier));
  const withClv = settled.filter((row) => Number.isFinite(row.clv));
  // Unit-stake ROI: every captured wager was staked, pushes included (their
  // stake comes back, profit 0); pushes stay out of win/loss and scoring.
  const bets = settled.filter((row) => Number.isFinite(row.profit) && (!row.push || isWager(row)));
  const decided = graded.filter((row) => Number.isFinite(row.profit));
  const games = new Set(graded.map((row) => row.gameId).filter(Boolean));
  const modelBrier = avg(graded.map((row) => row.modelBrier));
  const comparableModelBrier = avg(withMarket.map((row) => row.modelBrier));
  const marketBrier = avg(withMarket.map((row) => row.marketBrier));
  const roi = bets.length ? bets.reduce((sum, row) => sum + row.profit, 0) / bets.length : null;
  const calibration = calibrationBuckets(graded.map((row) => [strictNum(row.probabilityOver), row.outcome]));
  const brierDeltaVsMarketInterval = gameClusteredBootstrapInterval(
    withMarket.map((row) => ({ game: row.gameId, value: row.modelBrier - row.marketBrier })),
  );
  return {
    rows: graded.length,
    pushes: settled.length - graded.length,
    games: games.size,
    withMarketRows: withMarket.length,
    modelBrier,
    marketBrier,
    comparableModelBrier,
    brierEdgeVsMarket: comparableModelBrier !== null && marketBrier !== null ? marketBrier - comparableModelBrier : null,
    brierSkillVsMarket: brierSkillScore(comparableModelBrier, marketBrier),
    brierDeltaVsMarketInterval,
    modelLogLoss: avg(graded.map((row) => row.modelLogLoss)),
    comparableModelLogLoss: avg(withMarket.map((row) => row.modelLogLoss)),
    marketLogLoss: avg(withMarket.map((row) => row.marketLogLoss)),
    calibrationError: calibration.ece,
    maxCalibrationError: calibration.mce,
    calibrationBuckets: calibration.buckets,
    clvRows: withClv.length,
    avgClv: avg(withClv.map((row) => row.clv)),
    wins: decided.filter((row) => row.won).length,
    losses: decided.filter((row) => !row.won).length,
    pushedBets: bets.length - decided.length,
    roi,
    readyForPerformanceClaim: graded.length >= minRows && games.size >= minGames,
  };
}

/**
 * Expanding-window chronological walk-forward splits purged by gameStartTime
 * with an embargo gap so same-slate games never leak across train/test.
 */
export function walkForwardSplits(rows = [], { folds = 4, minTrainRows = 20, embargoMs = 6 * 3_600_000 } = {}) {
  const dated = (Array.isArray(rows) ? rows : [])
    .map((row) => ({ row, startMs: Date.parse(String(row?.gameStartTime ?? row?.startTime ?? '')) }))
    .filter((entry) => Number.isFinite(entry.startMs))
    .sort((a, b) => a.startMs - b.startMs);
  if (dated.length < minTrainRows + folds) return [];
  const uniqueTimes = [...new Set(dated.map((d) => d.startMs))];
  if (uniqueTimes.length < folds + 1) return [];

  // Partition by unique start times so a game slate can never land in two test folds.
  const testTimes = uniqueTimes.filter((time) => time >= dated[minTrainRows].startMs);
  const foldSize = Math.max(1, Math.ceil(testTimes.length / folds));
  const out = [];
  for (let f = 0; f < folds; f += 1) {
    const testStartIdx = f * foldSize;
    if (testStartIdx >= testTimes.length) break;
    const testStartMs = testTimes[testStartIdx];
    const testEndMs = testTimes[Math.min(testTimes.length - 1, testStartIdx + foldSize - 1)];
    const trainCutoffMs = testStartMs - Math.max(0, Number(embargoMs) || 0);
    const train = dated.filter((d) => d.startMs < trainCutoffMs).map((d) => d.row);
    const test = dated.filter((d) => d.startMs >= testStartMs && d.startMs <= testEndMs).map((d) => d.row);
    if (!train.length || !test.length) continue;
    out.push({
      fold: f + 1,
      trainCutoffIso: new Date(trainCutoffMs).toISOString(),
      testStartIso: new Date(testStartMs).toISOString(),
      testEndIso: new Date(testEndMs).toISOString(),
      train,
      test,
    });
  }
  return out;
}

/**
 * Compare candidate model directly against paired baselines on the exact same settled rows:
 *   1. No-Vig Sportsbook Consensus
 *   2. Unfiltered Historical Hit-Rate baseline (`historicalProbabilityOver`)
 *   3. Filtered Match-Tonight Hit-Rate baseline (`filteredProbabilityOver`)
 */
export function compareAgainstBaselines(rows = [], options = {}) {
  const settled = rows.map(settlePrediction).filter((row) => row && !row.push);
  const pairScore = (field) => {
    const matched = settled.filter((row) => Number.isFinite(row[field]));
    if (!matched.length) return { rows: 0, modelBrier: null, baselineBrier: null, brierImprovement: null, interval: null, beatsBaseline: false };
    const modelB = avg(matched.map((r) => r.modelBrier));
    const baseB = avg(matched.map((r) => r[field]));
    const interval = gameClusteredBootstrapInterval(
      matched.map((r) => ({ game: r.gameId, value: r.modelBrier - r[field] })),
    );
    return {
      rows: matched.length,
      modelBrier: modelB,
      baselineBrier: baseB,
      brierImprovement: baseB - modelB,
      brierSkill: brierSkillScore(modelB, baseB),
      deltaInterval: interval,
      // Strictly negative upper bound of (modelBrier - baselineBrier) means statistically better than baseline.
      beatsBaseline: Boolean(interval && interval[1] < 0),
    };
  };
  return {
    overall: summarize(rows, options),
    vsMarket: pairScore('marketBrier'),
    vsHistorical: pairScore('historicalBrier'),
    vsFiltered: pairScore('filteredBrier'),
  };
}

export function breakdown(rows, key, options) {
  const groups = new Map();
  for (const row of rows) {
    const value = row?.[key] ?? 'UNKNOWN';
    if (!groups.has(value)) groups.set(value, []);
    groups.get(value).push(row);
  }
  return [...groups.entries()].map(([value, group]) => ({ [key]: value, ...summarize(group, options) }));
}
