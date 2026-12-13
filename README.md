# `oblige-sports-kit`

Zero-dependency Node.js (`>=20`, ESM) primitives for sports odds devigging, fractional Kelly sizing, leakage-safe prediction evaluation metrics, canonical multi-sport team and player normalization, DFS fantasy scoring, and resilient async utilities.

Built and extracted from [ObligeProps](https://www.obligeprops.com) by founder, owner, and primary maintainer **Ty Siler** ([@CodingForTheFun](https://github.com/CodingForTheFun)).

## Modules

| Import Path | Description |
| :--- | :--- |
| `src/odds/devig.mjs` | American odds to raw implied probability and power/proportional two-way devigging (`impliedProbability`, `devigPair`). |
| `src/betting/kelly.mjs` | Fractional Kelly stake sizing with configurable bankroll caps (`payoutPerUnit`, `DEFAULT_KELLY_FRACTION`, `MAX_BANKROLL_FRACTION`). |
| `src/evaluation/metrics.mjs` | Leakage-safe evaluation metrics for settled predictions (Brier score, log-loss, calibration, profit, and implied probability helpers). |
| `src/periods/research-period.mjs` | Full-game vs. partial-game period normalization (`1Q`–`4Q`, `1H`/`2H`, `1P`–`3P`, `F3`/`F5`/`F7`, `first_inning`). |
| `src/fantasy/fantasy-scoring.mjs` | Multi-sport DFS fantasy point calculators with explicit component validation. |
| `src/identity/canonical-teams.mjs` | Fail-closed canonical multi-sport team ID resolver (e.g., `NBA:BOS`) across aliases and abbreviations. |
| `src/identity/player-name.mjs` | Diacritic, punctuation, team-tag, and suffix (`Jr`/`Sr`/`II`–`V`) player name normalizer. |
| `src/constants/books.mjs` | Canonical sportsbook, DFS, sweepstakes, and prediction-exchange registry. |
| `src/utils/stable-hash.mjs` | Isomorphic (Node + browser) deterministic SHA-256 of canonical JSON. |
| `src/runtime/cooperative-work.mjs` | Cooperative time-sliced generator runner that yields to the event loop during CPU-heavy passes. |
| `src/runtime/provider-breaker.mjs` | Exponential-backoff circuit breaker for HTTP `401`/`403`/`429` refusals honoring `Retry-After`. |

## Quick Start

```js
import {
  impliedProbability,
  devigPair,
  canonicalTeamId,
  normalizePlayerName,
  createProviderBreaker,
} from './src/index.mjs';

const fair = devigPair(impliedProbability(-110), impliedProbability(-110), 'power');
// { over: 0.5, under: 0.5 }

canonicalTeamId('NBA', 'Boston Celtics'); // 'NBA:BOS'
normalizePlayerName('A.J. Brown Jr. (PHI)'); // 'aj brown'

const breaker = createProviderBreaker({ name: 'odds-feed' });
breaker.note(429, 60);
```

## Testing

```bash
npm test
```

## Maintainer & Ownership

- **Founder, Owner & Primary Maintainer:** Ty Siler ([@CodingForTheFun](https://github.com/CodingForTheFun))
- **Website:** [https://www.obligeprops.com](https://www.obligeprops.com)
- **Contact:** support@obligeprops.com

See [MAINTAINERS.md](./MAINTAINERS.md), [CONTRIBUTING.md](./CONTRIBUTING.md), and [SECURITY.md](./SECURITY.md) for governance and disclosure policies.

## License

Licensed under the [Apache License, Version 2.0](./LICENSE). Copyright 2026 Ty Siler / ObligeProps.
