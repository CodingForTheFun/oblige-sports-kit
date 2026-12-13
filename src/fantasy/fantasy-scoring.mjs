import { isFullGamePeriod, inningScopeFromLabel } from '../periods/research-period.mjs';

const num = value => typeof value === 'number' && Number.isFinite(value) ? value
  : typeof value === 'string' && /^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value.trim()) ? Number(value) : null;

function rawCount(raw, ...keys) {
  if (!raw || typeof raw !== 'object') return null;
  for (const key of keys) {
    if (!Object.hasOwn(raw, key)) continue;
    const value = raw[key];
    if (String(value ?? '').trim() === '-') return 0;
    return num(value);
  }
  return null;
}

function rawAggregate(raw, aggregateKeys = [], componentGroups = []) {
  const aggregate = rawCount(raw, ...aggregateKeys);
  if (aggregate !== null) return aggregate;
  let total = 0;
  for (const keys of componentGroups) {
    const value = rawCount(raw, ...keys);
    if (value === null) return null;
    total += value;
  }
  return componentGroups.length ? total : null;
}

const SPECS = Object.freeze({
  nba: Object.freeze({
    id: 'nba', sport: 'NBA', platform: 'prizepicks', label: 'Fantasy Score (PrizePicks scoring)', proxyMarket: 'Points', proxyMarketKey: 'player_points',
    weights: Object.freeze({ points: 1, rebounds: 1.2, assists: 1.5, blocks: 3, steals: 3, turnovers: -1 }),
  }),
  wnba: Object.freeze({
    id: 'wnba', sport: 'WNBA', platform: 'prizepicks', label: 'Fantasy Score (PrizePicks basketball scoring)', proxyMarket: 'Points', proxyMarketKey: 'player_points',
    weights: Object.freeze({ points: 1, rebounds: 1.2, assists: 1.5, blocks: 3, steals: 3, turnovers: -1 }),
  }),
  ncaab: Object.freeze({
    id: 'ncaab', sport: 'NCAAB', platform: 'prizepicks', label: 'Fantasy Score (PrizePicks basketball scoring)', proxyMarket: 'Points', proxyMarketKey: 'player_points',
    weights: Object.freeze({ points: 1, rebounds: 1.2, assists: 1.5, blocks: 3, steals: 3, turnovers: -1 }),
  }),
  nfl_qb: Object.freeze({
    id: 'nfl_offense', sport: 'NFL', platform: 'prizepicks', label: 'Fantasy Score (PrizePicks scoring)', proxyMarket: 'Passing Yards', proxyMarketKey: 'player_pass_yds',
  }),
  nfl_rb: Object.freeze({
    id: 'nfl_offense', sport: 'NFL', platform: 'prizepicks', label: 'Fantasy Score (PrizePicks scoring)', proxyMarket: 'Rushing Yards', proxyMarketKey: 'player_rush_yds',
  }),
  nfl_receiver: Object.freeze({
    id: 'nfl_offense', sport: 'NFL', platform: 'prizepicks', label: 'Fantasy Score (PrizePicks scoring)', proxyMarket: 'Receiving Yards', proxyMarketKey: 'player_reception_yds',
  }),
  mlb_hitter: Object.freeze({
    id: 'mlb_hitter', formula: 'mlb_hitter', sport: 'MLB', platform: 'prizepicks', label: 'Hitter Fantasy Score (PrizePicks scoring)', proxyMarket: 'Hits', proxyMarketKey: 'batter_hits', category: 'batting',
    weights: Object.freeze({ singles: 3, doubles: 5, triples: 8, homeRuns: 10, runs: 2, runsBattedIn: 2, walks: 2, hitByPitch: 2, stolenBases: 5 }),
  }),
  mlb_pitcher: Object.freeze({
    id: 'mlb_pitcher', formula: 'mlb_pitcher', sport: 'MLB', platform: 'prizepicks', label: 'Pitcher Fantasy Score (PrizePicks scoring)', proxyMarket: 'Strikeouts', proxyMarketKey: 'pitcher_strikeouts', category: 'pitching',
    weights: Object.freeze({ pitcherWin: 6, qualityStart: 4, earnedRuns: -3, strikeouts: 3, pitchingOuts: 1 }),
  }),
  // Underdog and DraftKings settle MLB fantasy lines on their own published
  // charts; their props came back blank. Same verified box-score components,
  // each platform's weights.
  underdog_mlb_hitter: Object.freeze({
    id: 'underdog_mlb_hitter', formula: 'mlb_hitter', sport: 'MLB', platform: 'underdog', label: 'Fantasy Points (Underdog scoring)', proxyMarket: 'Hits', proxyMarketKey: 'batter_hits', category: 'batting',
    weights: Object.freeze({ singles: 3, doubles: 6, triples: 8, homeRuns: 10, runs: 2, runsBattedIn: 2, walks: 3, hitByPitch: 3, stolenBases: 4 }),
  }),
  underdog_mlb_pitcher: Object.freeze({
    id: 'underdog_mlb_pitcher', formula: 'mlb_pitcher', sport: 'MLB', platform: 'underdog', label: 'Fantasy Points (Underdog scoring)', proxyMarket: 'Strikeouts', proxyMarketKey: 'pitcher_strikeouts', category: 'pitching',
    weights: Object.freeze({ pitcherWin: 5, qualityStart: 5, earnedRuns: -3, strikeouts: 3, pitchingOuts: 1 }),
  }),
  draftkings_mlb_hitter: Object.freeze({
    id: 'draftkings_mlb_hitter', formula: 'mlb_hitter', sport: 'MLB', platform: 'draftkings', label: 'Batter Fantasy Points (DraftKings scoring)', proxyMarket: 'Hits', proxyMarketKey: 'batter_hits', category: 'batting',
    weights: Object.freeze({ singles: 3, doubles: 5, triples: 8, homeRuns: 10, runs: 2, runsBattedIn: 2, walks: 2, hitByPitch: 2, stolenBases: 5 }),
  }),
  // Underdog's basketball chart is PrizePicks': 1 per point, 1.2 per rebound,
  // 1.5 per assist, 3 per block or steal, -1 per turnover (Underdog help,
  // "Pick'em Scoring - NBA"). The formula id stays the basketball one.
  underdog_nba: Object.freeze({
    id: 'nba', sport: 'NBA', platform: 'underdog', label: 'Fantasy Points (Underdog scoring)', proxyMarket: 'Points', proxyMarketKey: 'player_points',
    weights: Object.freeze({ points: 1, rebounds: 1.2, assists: 1.5, blocks: 3, steals: 3, turnovers: -1 }),
  }),
  underdog_wnba: Object.freeze({
    id: 'wnba', sport: 'WNBA', platform: 'underdog', label: 'Fantasy Points (Underdog scoring)', proxyMarket: 'Points', proxyMarketKey: 'player_points',
    weights: Object.freeze({ points: 1, rebounds: 1.2, assists: 1.5, blocks: 3, steals: 3, turnovers: -1 }),
  }),
  underdog_ncaab: Object.freeze({
    id: 'ncaab', sport: 'NCAAB', platform: 'underdog', label: 'Fantasy Points (Underdog scoring)', proxyMarket: 'Points', proxyMarketKey: 'player_points',
    weights: Object.freeze({ points: 1, rebounds: 1.2, assists: 1.5, blocks: 3, steals: 3, turnovers: -1 }),
  }),
  tennis: Object.freeze({
    id: 'tennis', sport: 'TENNIS', platform: 'prizepicks', label: 'Fantasy Score (PrizePicks tennis scoring)', proxyMarket: 'Games Won', proxyMarketKey: 'player_games_won',
    weights: Object.freeze({ matchPlayed: 10, gamesWon: 1, gamesLost: -1, setsWon: 3, setsLost: -3, aces: 0.5, doubleFaults: -0.5 }),
  }),
});

function sourceAndKey(providerMarketKey) {
  const raw = String(providerMarketKey || '').trim().toLowerCase();
  const split = raw.indexOf(':');
  if (split <= 0) return { source: null, key: raw };
  const source = raw.slice(0, split);
  // A relayed key can carry the platform twice ("prizepicks:prizepicks_player_fantasy_score").
  return { source, key: raw.slice(split + 1).replace(new RegExp(`^${source}_`), '') };
}

/**
 * Return only formulas whose platform, sport and market identity are verified.
 * An unqualified "Fantasy Score" is intentionally not enough: platforms can
 * settle the same label with different scoring charts.
 */
export function fantasySpec({ sport, market, providerMarketKey, position, period, playerName } = {}) {
  if (/\s+\+\s+/.test(String(playerName || '')) || /\bcombo\b/i.test(String(market || ''))) return null;
  if (!isFullGamePeriod(period)) return null;
  // A label scoped to early innings is never a full game, whatever period it came with.
  if (inningScopeFromLabel(market)) return null;
  const league = String(sport || '').trim().toUpperCase();
  const { source, key } = sourceAndKey(providerMarketKey);
  const label = String(market || '').trim().toLowerCase();
  const role = String(position || '').trim().toUpperCase();
  const pitcherRole = /^(?:P|SP|RP|LHP|RHP)$/.test(role);
  // Other platforms: MLB and basketball, each on its own chart. Anything else stays line-only.
  if (source === 'underdog' && league === 'MLB' && (key === 'player_fantasy_points' || key === 'player_fantasy_score')) {
    return pitcherRole ? SPECS.underdog_mlb_pitcher : role ? SPECS.underdog_mlb_hitter : null;
  }
  if (source === 'underdog' && (key === 'player_fantasy_points' || key === 'player_fantasy_score')) {
    if (league === 'NBA') return SPECS.underdog_nba;
    if (league === 'WNBA') return SPECS.underdog_wnba;
    if (league === 'NCAAB') return SPECS.underdog_ncaab;
  }
  if (source === 'draftkings' && league === 'MLB' && (key === 'player_batter_fantasy_points' || key === 'player_hitter_fantasy_points')) return SPECS.draftkings_mlb_hitter;
  if (source !== 'prizepicks') return null;
  const genericFantasy = key === 'player_fantasy_score' || key === 'player_fantasy_points'
    || /^(?:fantasy\s+(?:score|points?))$/.test(label);
  if (league === 'NBA' && genericFantasy) return SPECS.nba;
  if (league === 'WNBA' && genericFantasy) return SPECS.wnba;
  if (league === 'NCAAB' && genericFantasy) return SPECS.ncaab;
  if (league === 'TENNIS' && genericFantasy) return SPECS.tennis;
  if (league === 'NFL' && genericFantasy) {
    if (role === 'QB') return SPECS.nfl_qb;
    if (/^(?:RB|HB|FB)$/.test(role)) return SPECS.nfl_rb;
    if (/^(?:WR|TE)$/.test(role)) return SPECS.nfl_receiver;
    // Kicker and defensive fantasy scoring require different charts. Keep them
    // provider-graded rather than reusing the offensive formula.
    return null;
  }
  if (league === 'MLB' && (key === 'player_hitter_fantasy_score' || /hitter\s+fantasy\s+(?:score|points?)/.test(label))) return SPECS.mlb_hitter;
  if (league === 'MLB' && (key === 'player_pitcher_fantasy_score' || /pitcher\s+fantasy\s+(?:score|points?)/.test(label))) return SPECS.mlb_pitcher;
  if (league === 'MLB' && genericFantasy) {
    if (/^(?:P|SP|RP|LHP|RHP)$/.test(role)) return SPECS.mlb_pitcher;
    if (role) return SPECS.mlb_hitter;
  }
  return null;
}

export const fantasyScoringSupported = params => Boolean(fantasySpec(params));

const NFL_ALIASES = Object.freeze({
  passingYards: ['passingYards','passYards','passing_yds'],
  passingTouchdowns: ['passingTouchdowns','passTDs','passing_tds'],
  interceptions: ['interceptions','passingInterceptions'],
  rushingYards: ['rushingYards','rushYards','rushing_yds'],
  rushingTouchdowns: ['rushingTouchdowns','rushTDs','rushing_tds'],
  receptions: ['receptions'],
  receivingYards: ['receivingYards','recYards','receiving_yds'],
  receivingTouchdowns: ['receivingTouchdowns','recTDs','receiving_tds'],
  fumblesLost: ['fumblesLost','fumbles_lost'],
  offensiveFumbleRecoveryTouchdowns: ['offensiveFumbleRecoveryTouchdowns','fumbleRecoveryTouchdowns'],
  twoPointConversions: ['twoPointConversions','twoPointConversion','twoPtConversions'],
  passingTwoPointConversions: ['passingTwoPointConversions','passTwoPointConversions'],
  rushingTwoPointConversions: ['rushingTwoPointConversions','rushTwoPointConversions'],
  receivingTwoPointConversions: ['receivingTwoPointConversions','recTwoPointConversions'],
  returnTouchdowns: ['kickPuntFieldGoalReturnTouchdowns','returnTouchdowns'],
  kickReturnTouchdowns: ['kickReturnTouchdowns'],
  puntReturnTouchdowns: ['puntReturnTouchdowns'],
  fieldGoalReturnTouchdowns: ['fieldGoalReturnTouchdowns'],
});
const NFL_AGGREGATES = Object.freeze({
  twoPointConversions: ['passingTwoPointConversions','rushingTwoPointConversions','receivingTwoPointConversions'],
  returnTouchdowns: ['kickReturnTouchdowns','puntReturnTouchdowns','fieldGoalReturnTouchdowns'],
});
const nflCount = (raw, key) => rawCount(raw, ...NFL_ALIASES[key]);
const nflAggregate = (raw, key) => rawAggregate(raw, NFL_ALIASES[key], NFL_AGGREGATES[key].map(component => NFL_ALIASES[component]));

/** Normalize scoring aliases before supplementing components. Conflicting
 * aliases, partial subtotals and aggregate totals cannot be mixed.
 */
export function mergeNflFantasyComponents(existing = {}, incoming = {}) {
  const merged = { ...existing };
  for (const aliases of Object.values(NFL_ALIASES)) {
    const values = [existing, incoming].flatMap(raw => aliases.map(key => rawCount(raw, key))).filter(value => value !== null);
    if (new Set(values).size > 1) return null;
    if (values.length) merged[aliases[0]] = values[0];
  }
  for (const [aggregate, components] of Object.entries(NFL_AGGREGATES)) {
    const total = nflCount(merged, aggregate);
    const parts = components.map(key => nflCount(merged, key));
    const known = parts.filter(value => value !== null);
    if ([total, ...known].some(value => value !== null && (!Number.isInteger(value) || value < 0))) return null;
    const subtotal = known.reduce((sum, value) => sum + value, 0);
    if (total !== null && (subtotal > total || known.length === parts.length && subtotal !== total)) return null;
  }
  return merged;
}

export function scoreFantasyRow(row, spec, raw = null) {
  if (!spec || !row) return null;
  if (['nba','wnba','ncaab'].includes(spec.id)) {
    const source = raw || row;
    const values = {
      points: rawCount(source, 'points') ?? num(row.value),
      rebounds: rawCount(source, 'totalRebounds', 'rebounds'),
      assists: rawCount(source, 'assists'),
      blocks: rawCount(source, 'blocks', 'blockedShots'),
      steals: rawCount(source, 'steals'),
      turnovers: rawCount(source, 'turnovers'),
    };
    if (Object.values(values).some(value => value === null)) return null;
    return Number(Object.entries(spec.weights).reduce((sum, [key, weight]) => sum + values[key] * weight, 0).toFixed(2));
  }
  if (spec.id === 'tennis') {
    // The upstream raw-game adapter verifies final/non-retired matches and
    // supplies player/opponent games plus the completed set score. PrizePicks'
    // published tennis chart is: +10 played, +/-1 game, +/-3 set,
    // +0.5 ace, -0.5 double fault.
    const values = {
      gamesWon: num(row.value ?? row.gamesWon),
      gamesLost: num(row.opponentValue ?? row.gamesLost),
      setsWon: num(row.setsWon),
      setsLost: num(row.setsLost),
      aces: num(row.aces),
      doubleFaults: num(row.doubleFaults),
    };
    if (Object.values(values).some(value => value === null)) return null;
    return Number((
      10 +
      values.gamesWon -
      values.gamesLost +
      values.setsWon * 3 -
      values.setsLost * 3 +
      values.aces * 0.5 -
      values.doubleFaults * 0.5
    ).toFixed(2));
  }
  if (spec.id === 'nfl_offense') {
    if (!raw) return null;
    const values = {
      passingYards: nflCount(raw, 'passingYards'),
      passingTouchdowns: nflCount(raw, 'passingTouchdowns'),
      interceptions: nflCount(raw, 'interceptions'),
      rushingYards: nflCount(raw, 'rushingYards'),
      rushingTouchdowns: nflCount(raw, 'rushingTouchdowns'),
      receptions: nflCount(raw, 'receptions'),
      receivingYards: nflCount(raw, 'receivingYards'),
      receivingTouchdowns: nflCount(raw, 'receivingTouchdowns'),
      fumblesLost: nflCount(raw, 'fumblesLost'),
      twoPointConversions: nflAggregate(raw, 'twoPointConversions'),
      offensiveFumbleRecoveryTouchdowns: nflCount(raw, 'offensiveFumbleRecoveryTouchdowns'),
      returnTouchdowns: nflAggregate(raw, 'returnTouchdowns'),
    };
    if (Object.values(values).some(value => value === null)) return null;
    return Number((
      values.passingYards * 0.04 +
      values.passingTouchdowns * 4 -
      values.interceptions +
      values.rushingYards * 0.1 +
      values.rushingTouchdowns * 6 +
      values.receptions +
      values.receivingYards * 0.1 +
      values.receivingTouchdowns * 6 -
      values.fumblesLost +
      values.twoPointConversions * 2 +
      values.offensiveFumbleRecoveryTouchdowns * 6 +
      values.returnTouchdowns * 6
    ).toFixed(2));
  }
  if ((spec.formula || spec.id) === 'mlb_hitter') {
    if (!raw) return null;
    const hits = rawCount(raw, 'hits'), doubles = rawCount(raw, 'doubles'), triples = rawCount(raw, 'triples'), homeRuns = rawCount(raw, 'homeRuns');
    const runs = rawCount(raw, 'runs'), rbi = rawCount(raw, 'RBIs', 'runsBattedIn'), walks = rawCount(raw, 'walks');
    const hitByPitch = rawCount(raw, 'hitByPitch'), stolenBases = rawCount(raw, 'stolenBases');
    if ([hits,doubles,triples,homeRuns,runs,rbi,walks,hitByPitch,stolenBases].some(value => value === null)) return null;
    const singles = hits - doubles - triples - homeRuns;
    if (singles < 0) return null;
    const w = spec.weights;
    return Number((singles*w.singles + doubles*w.doubles + triples*w.triples + homeRuns*w.homeRuns + runs*w.runs
      + rbi*w.runsBattedIn + walks*w.walks + hitByPitch*w.hitByPitch + stolenBases*w.stolenBases).toFixed(2));
  }
  if ((spec.formula || spec.id) === 'mlb_pitcher') {
    if (!raw) return null;
    const outs = num(row.pitchingOuts), earnedRuns = rawCount(raw, 'earnedRuns'), strikeouts = rawCount(raw, 'strikeouts');
    if (!Object.hasOwn(raw, 'wins-losses')) return null;
    const decision = String(raw['wins-losses'] ?? '').trim();
    if ([outs,earnedRuns,strikeouts].some(value => value === null) || !decision) return null;
    const pitcherWin = /^W(?:\(|$)/i.test(decision) ? 1 : 0;
    const qualityStart = outs >= 18 && earnedRuns <= 3 ? 1 : 0;
    const w = spec.weights;
    return Number((pitcherWin*w.pitcherWin + qualityStart*w.qualityStart + earnedRuns*w.earnedRuns + strikeouts*w.strikeouts + outs*w.pitchingOuts).toFixed(2));
  }
  return null;
}

export function fantasyScoringMeta(spec) {
  if (!spec) return null;
  return {
    platform: ({ prizepicks: 'PrizePicks', underdog: 'Underdog', draftkings: 'DraftKings' })[spec.platform] || 'PrizePicks',
    formula: spec.id,
    label: spec.label,
    exact: true,
    note: 'Historical fantasy scores are reconstructed from verified game-log statistics using the platform scoring chart. A game is excluded if every required component cannot be verified.',
  };
}
