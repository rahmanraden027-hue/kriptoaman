# Phase 19A–19E — candidate verification

Overall: PARTIAL. No merge or production release.
Branch: phase19-market-performance-visual
Code tested: a13c6e80c56c700b6f2fdded40c656f9a45e4f42
Baseline: 8479b55f0bf598b22ed0333f7f3a8eff02e0adaa
Browser evidence timestamp: 2026-10-11 08:45:15 UTC / 15:45:15 WIB.

## Implemented behavior

Catalog cache initializes the first React render. Refresh and incremental catalog hydration do not block cached data. Source timestamps remain attached to prices and are persisted without turning receipt time into observation time. Older snapshots cannot overwrite newer prices; the catalog and hot cache also select the newer observation. Invalid/future catalog timestamps are rejected, and cache age updates every 30 seconds.

Cache, watchlist and privacy-mode storage failures are tolerated. Missing FX displays a dash. No-data/no-cache now displays “Sumber belum tersedia”, not “Snapshot tersimpan”. Catalog cache writes occur at page zero and once after hydration, and cached authoritative asset totals are restored.

Market background and primary accents use #050B16, #2D8CFF and #D7AF63. Directional green/red and asset identities remain. The chart modal loads lazily. Asset rows render normally; deferred content-visibility was removed after a screenshot exposed a transient blank filtered row. Existing responsive layouts and bottom safe-area remain.

Vite client declarations are now included in the existing typecheck configuration. checkJs and the full compiler gate remain enabled.

## Audit findings

Market starts catalog, collector, hot fallback and FX reads independently; it does not await network-health. Catalog page zero precedes remaining pages, hydrated in batches of two with snapshot generation checks.

market-hot already has durable-first cold reads, a 1,800 ms public cold response budget, timestamped archived fallback up to 365 days, and background refresh. market-snapshot-page has memory metadata, chunk generation validation, single-flight builds and edge/rescue cache. Its cold database path has no explicit overall handler deadline; the browser request timeout is 12 seconds. network-health has a 500 ms durable read budget and a 6,500 ms cold live-response budget, separate from Market rendering. These are configured source budgets, not measured production latency. No endpoint or database was changed.

## Checks and limits

| Check | Result |
|---|---|
| Lint | PASS, local and GitHub Actions |
| Unit/regression tests | PASS, 885/885 |
| Build | PASS, local and GitHub Actions |
| Full typecheck | FAIL, 699 errors; down from 714 after fixing Vite declarations, zero new diagnostics |
| Android emulation 393×852 | PASS, three API fixture scenarios |
| Desktop 1440×900 | PASS, three API fixture scenarios |
| Fixture runtime errors | None |
| Fixture horizontal overflow | None |
| Preview HTML /Market | PASS, HTTPS HTTP 200 |
| Real preview API/DB isolation | Not verified; live API calls withheld |
| Physical Android, complete app shell, production LCP/INP | Not verified |

The six Playwright cases cover cached outage, empty outage and collector/catalog/archive races. They verify retained stale cache after a failed refresh, missing FX, correct source-unavailable copy, search, incremental rows, no network-health dependency, and unchanged newer prices after a delayed older snapshot. External browser traffic is blocked and API responses are intercepted. This tests the actual Market component in a temporary isolated Vite harness, not a real production backend or the complete authenticated app shell.

The workflow is branch-only, has contents:read, uses no deployment secrets and uploads evidence before enforcing the full typecheck gate. The overall workflow conclusion is FAILURE because the full typecheck gate fails, although the browser step passes. No exception or release approval is implied.

## Before/after performance evidence

| Measurement | Before | Final candidate |
|---|---:|---:|
| Cached fixture assets on first React render | 0 | 1 |
| Loading on first render with valid cache | true | false |
| Two-hour cache identified stale on first render | false | true |
| Market chunk bytes | 23,082 | 20,653 |
| Market chunk gzip bytes | 7,793 | 7,218 |
| Full typecheck errors | 714 | 699 |

The Market chunk is about 10.5% smaller, gzip about 7.4%. These are Vite bundle measurements on the same dependency installation, not total application transfer size. First-render measurements use the actual hook with a one-asset storage fixture. Browser timings are recorded in browser-final.json, but include development compilation and simulated API delay and are not production latency or LCP. No production before/after latency claim is made.

## Preview and evidence

Cloudflare Pages independently published a branch preview for the tested code commit:
https://4541f486.kriptoaman.pages.dev/Market

The GitHub Cloudflare Pages check identifies a13c6e8 and reports deployment success. The preview HTML route was verified HTTP 200. Preview data/API behavior was not exercised because separate preview database bindings are not confirmed. No production deployment was requested.

GitHub Actions run:
https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38125765067

Screenshots, complete logs and results artifact (14-day retention):
https://github.com/rahmanraden027-hue/kriptoaman/actions/runs/38125765067/artifacts/11696857428

Persistent summaries: docs/evidence/phase19/browser-final.json and continuation.json. measurements.json retains the initial candidate measurement; the table above records the final candidate.

## Remaining release gate

Resolve the 699 pre-existing typecheck errors, verify preview database isolation, then test the full preview app and physical Android behavior before requesting production approval. Broader shared-surface visual consistency remains PARTIAL. The fixture QA PASS does not make the ecosystem or production release PASS.

No DNS, genesis, validator, keys, balances, liquidity, blockchain configuration or transaction calls were modified. No production deployment workflow was dispatched.
