// Only known full-game aliases may use full-game history. Unknown scopes stay
// distinct; quarters, halves, sets and seasons must never borrow game totals.
export function isFullGamePeriod(value) {
  const period = String(value ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '');
  return !period || ['game', 'full', 'fullgame', 'match', 'singlestat'].includes(period);
}

export function normalizeResearchPeriod(value) {
  if (isFullGamePeriod(value)) return 'game';
  const raw = String(value).trim().toLowerCase();
  const compact = raw.replace(/[\s_-]+/g, '');
  const ord = { '1st': '1', '2nd': '2', '3rd': '3', '4th': '4', first: '1', second: '2', third: '3', fourth: '4' };
  const qMatch = compact.match(/^(?:([1-4])q|q([1-4])|(1st|2nd|3rd|4th|first|second|third|fourth)(?:quarter|qtr))$/);
  if (qMatch) return 'q' + (qMatch[1] || qMatch[2] || ord[qMatch[3]]);
  const hMatch = compact.match(/^(?:([12])h|h([12])|(1st|2nd|first|second)?half|halftime)$/);
  if (hMatch) return 'h' + (hMatch[1] || hMatch[2] || ord[hMatch[3]] || '1');
  const pMatch = compact.match(/^(?:([1-3])p|p([1-3])|(1st|2nd|3rd|first|second|third)period)$/);
  if (pMatch) return 'p' + (pMatch[1] || pMatch[2] || ord[pMatch[3]]);
  if (/^f[357]$/.test(compact)) return compact;
  if (/^(?:1st|first)innings?$/.test(compact)) return 'first_inning';
  return raw;
}

// Baseball partial-game scopes that live only in the stat label: PrizePicks
// "1+2+3+4+5 Inning Hitter Fantasy Score", "First 5 Innings Strikeouts", "F5".
// Returns the period ('first_inning' or 'first_N_innings'), or null.
export function inningScopeFromLabel(label) {
  const value = String(label ?? '');
  const summed = value.match(/(?:^|\s)1(?:\s*\+\s*[2-9])+\s+innings?\b/i);
  if (summed) {
    const last = Number.parseInt(summed[0].trim().split('+').pop(), 10);
    return last > 1 ? `first_${last}_innings` : 'first_inning';
  }
  const named = value.match(/\b(?:first|1st)\s+([2-9])\s+innings\b/i) || value.match(/(?:^|\s)F([2-9])(?=\s|$)/);
  if (named) return `first_${named[1]}_innings`;
  if (/\b(?:first|1st)\s+inning\b/i.test(value)) return 'first_inning';
  return null;
}

/** The customer-facing name of an innings scope, e.g. "First 5 Innings". */
export function inningScopeLabel(period) {
  if (period === 'first_inning') return '1st Inning';
  const n = String(period ?? '').match(/^first_([2-9])_innings$/)?.[1];
  return n ? `First ${n} Innings` : null;
}
