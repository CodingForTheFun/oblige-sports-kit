// Fair two-way probabilities from a book's two prices.
//
// Power method: the fair chances are a^k and b^k with a^k + b^k = 1, where a
// and b are the raw implied probabilities. Unlike proportional scaling it takes
// more of the book's margin from the longshot, where books put it (the
// favourite-longshot bias), so a +300 side is not left looking likelier than
// it is. On an evenly priced market (-110/-110) both methods agree.
//
const EPS = 1e-12;

/** American odds -> raw implied probability, or null. */
export function impliedProbability(american) {
  const price = Number(american);
  if (american === null || american === undefined || american === '' || !Number.isFinite(price) || Math.abs(price) < 100) return null;
  return price > 0 ? 100 / (price + 100) : -price / (-price + 100);
}

/** { over, under } fair probabilities from raw implied a (over) and b (under), or null. */
export function devigPair(a, b, method = 'power') {
  if (!(a > 0 && b > 0 && a < 1 && b < 1)) return null;
  const total = a + b;
  if (method !== 'power' || total <= 1 + EPS) return { over: a / total, under: b / total };
  let low = 1, high = 64;
  for (let i = 0; i < 80; i += 1) {
    const k = (low + high) / 2;
    if (a ** k + b ** k > 1) low = k; else high = k;
  }
  const k = (low + high) / 2, over = a ** k, under = b ** k, sum = over + under;
  return { over: over / sum, under: under / sum };
}

/** The fair over probability from two American prices, or null. */
export function fairOver(overPrice, underPrice, method = 'power') {
  return devigPair(impliedProbability(overPrice), impliedProbability(underPrice), method)?.over ?? null;
}
