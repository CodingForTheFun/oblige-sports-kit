// A provider that is refusing us is left alone for a while.
//
// refusals. After a refusal (429, 401, 403, or a 200 the provider marked unsuccessful) requests are skipped for a
// wait that doubles each time, never shorter than the provider's Retry-After, capped at `maxMs`. One success closes it.
// A timeout or a 5xx is an outage, not a refusal, and is still retried as before.

const REFUSALS = new Set([401, 403, 429, -1]);

export function createProviderBreaker({ name = 'provider', baseMs = 30_000, maxMs = 15 * 60_000, clock = Date.now, log = console.log } = {}) {
  let until = 0, strikes = 0, skipped = 0, lastStatus = null;
  return {
    /** Milliseconds left before the provider is asked again; 0 when it may be asked now. */
    waitMs() { return Math.max(0, until - clock()); },
    /** True when the request should not be sent. */
    blocked() {
      if (until <= clock()) return false;
      skipped += 1;
      return true;
    },
    /** Record one answer. retryAfterSeconds is the provider's Retry-After header, when it sent one. */
    note(status, retryAfterSeconds = null) {
      if (!REFUSALS.has(status)) {
        if (status >= 200 && status < 300 && strikes) {
          log(`[tennis-provider] ${JSON.stringify({ provider: name, state: 'recovered', skipped })}`);
          strikes = 0; skipped = 0; until = 0;
        }
        return;
      }
      strikes += 1;
      lastStatus = status;
      const asked = Number(retryAfterSeconds);
      const wait = Math.min(maxMs, Math.max(baseMs * 2 ** Math.min(strikes - 1, 10), Number.isFinite(asked) && asked > 0 ? asked * 1000 : 0));
      until = clock() + wait;
      log(`[tennis-provider] ${JSON.stringify({ provider: name, state: 'paused', status, waitSeconds: Math.round(wait / 1000), strikes, skipped })}`);
    },
    stats() { return { paused: until > clock(), waitMs: Math.max(0, until - clock()), strikes, skipped, lastRefusal: lastStatus }; },
  };
}

/**
 * A provider's own words for a refusal, short and with nothing that could be a key.
 * nothing, so the message and its code are read from the result rows when the error is only a flag.
 */
export function refusalReason(body, key = '') {
  const words = (value) => (typeof value === 'string' ? value.trim() : '');
  const flag = (value) => /^\d{0,3}$/.test(words(value) || String(typeof value === 'number' ? value : ''));
  const rows = Array.isArray(body?.result) ? body.result : [];
  const stated = rows.map((row) => (words(row?.msg) ? `${words(row.msg)}${row?.cod != null ? ` (${row.cod})` : ''}` : '')).filter(Boolean).join('; ');
  const error = body?.error && typeof body.error === 'object' ? words(body.error.msg ?? body.error.message) : words(body?.error);
  let text = stated || (flag(error) ? '' : error) || words(body?.message) || words(body?.result) || (flag(body?.error) && body?.error != null && String(body.error) !== '' && String(body.error) !== '0' ? `error ${body.error}` : '');
  text = text.replace(/\s+/g, ' ').trim();
  if (key) text = text.split(key).join('[key]');
  return text.replace(/[A-Za-z0-9]{24,}/g, '[redacted]').slice(0, 160) || null;
}
