/**
 * One spelling per player name for exact matching: lower case, accents and
 * punctuation removed, a trailing "(TEAM)" tag dropped, initials joined ("A.J."
 * is "aj"), Jr/Sr/II/III/IV/V dropped. Two different players can share the
 * result, so callers treat a name that maps to two ids as ambiguous.
 */
export function normalizePlayerName(name) {
  return String(name ?? '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[.'’]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter((token) => token && !['jr', 'sr', 'ii', 'iii', 'iv', 'v'].includes(token))
    .join(' ');
}
