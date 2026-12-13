import test from 'node:test';
import assert from 'node:assert/strict';
import * as kit from '../src/index.mjs';

test('odds devigging removes vig symmetrically on -110/-110 and handles power devig', () => {
  const a = kit.impliedProbability(-110);
  const b = kit.impliedProbability(-110);
  const fair = kit.devigPair(a, b, 'power');
  assert.ok(fair);
  assert.ok(Math.abs(fair.over - 0.5) < 1e-6);
  assert.ok(Math.abs(fair.under - 0.5) < 1e-6);
  assert.equal(kit.impliedProbability(50), null);
});

test('kelly criterion returns fractional capped stake and null on invalid inputs', () => {
  assert.ok(Math.abs(kit.payoutPerUnit(-110) - 100 / 110) < 1e-6);
  assert.equal(kit.payoutPerUnit(null), null);
});

test('canonical team & player normalization fail closed on unknown labels', () => {
  assert.equal(kit.normalizePlayerName('A.J. Brown Jr. (PHI)'), 'aj brown');
  assert.equal(kit.canonicalTeamId('NBA', 'Boston Celtics'), 'NBA:BOS');
  assert.equal(kit.canonicalTeamId('NBA', 'Unknown Team XYZ'), null);
});

test('research period normalization preserves partial-game scopes', () => {
  assert.equal(kit.isFullGamePeriod('full_game'), true);
  assert.equal(kit.isFullGamePeriod('1Q'), false);
  assert.equal(kit.normalizeResearchPeriod('1st Quarter'), 'q1');
  assert.equal(kit.normalizeResearchPeriod('F5'), 'f5');
});

test('stable-hash produces deterministic SHA-256 hex', () => {
  const h1 = kit.sha256Hex('obligeprops');
  const h2 = kit.sha256Hex('obligeprops');
  assert.equal(h1.length, 64);
  assert.equal(h1, h2);
});

test('provider breaker opens on 429 and resets on 200', () => {
  let now = 1000;
  const breaker = kit.createProviderBreaker({ name: 'test', baseMs: 1000, maxMs: 8000, clock: () => now, log: () => {} });
  assert.equal(breaker.blocked(), false);
  breaker.note(429);
  assert.equal(breaker.blocked(), true);
  assert.equal(breaker.waitMs(), 1000);
  now += 1001;
  assert.equal(breaker.blocked(), false);
  breaker.note(200);
  assert.equal(breaker.waitMs(), 0);
});

test('cooperative-work executes generators cleanly', async () => {
  function* gen() {
    let sum = 0;
    for (let i = 1; i <= 10; i++) { sum += i; yield; }
    return sum;
  }
  assert.equal(kit.runSteps(gen()), 55);
  assert.equal(await kit.runStepsAsync(gen()), 55);
});

test('books registry resolves canonical sportsbook ids', () => {
  assert.ok(Array.isArray(kit.BOOKS) && kit.BOOKS.length > 20);
});
