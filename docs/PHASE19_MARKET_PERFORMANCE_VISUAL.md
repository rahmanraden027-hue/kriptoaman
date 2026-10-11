# Phase 19A–19E — market performance and visual consistency

Status: PARTIAL. Candidate branch only; no production release or merge.
Branch: phase19-market-performance-visual
Baseline: 8479b55f0bf598b22ed0333f7f3a8eff02e0adaa

## Scope and findings

19A — PASS (source audit): Market independently starts catalog, hot collector, snapshot fallback and FX reads. It does not await network-health. Catalog page zero precedes the remaining pages; those hydrate in batches of two with generation checks. Previously, catalog cache became available only in an effect after the first render. The browser snapshot fallback could overwrite a newer collector price, and receipt time was exposed as observation time. Missing FX could render a zero IDR price.

Endpoint audit: market-hot already provides durable-first cold reads, a 1,800 ms public cold response budget, timestamped archived fallback (up to 365 days), and background refresh. market-snapshot-page uses memory metadata, chunk generation validation, single-flight page builds and edge/rescue cache. Its cold database path has no explicit overall deadline in this handler; the browser has a 12-second request timeout. network-health has a 500 ms durable read budget and a 6,500 ms cold live-response budget, separate from Market rendering. These are source-configured budgets, not measured production latency. No endpoint or database was changed.

19B — PASS (local behavior tests): validated browser catalog cache initializes the first render. Cache remains available while refresh and incremental catalog hydration run. Old snapshots cannot overwrite newer per-asset observations. Source timestamps are retained across cache persistence; missing/future catalog timestamps are rejected. Snapshot age updates every 30 seconds, and the date is included in the displayed update label. Corrupt/blocked storage is tolerated. Catalog cache writes now occur at page zero and once after hydration instead of after every batch. The authoritative asset count is restored from cache.

19C — PARTIAL: Market background and blue/gold accent classes use #050B16, #2D8CFF and #D7AF63. Green/red directional price semantics and asset brand colors remain. Existing shared surface styles remain in use; visual consistency across every ecosystem screen is outside this patch. Visual browser approval is pending.

19D — PARTIAL: chart modal is lazy-loaded. Content-visibility was removed from asset rows after a fixture screenshot exposed a transient blank row following search. Existing responsive grid and Android bottom safe-area remain. Missing FX displays a dash. Desktop/Android screenshots, real device testing and scroll/layout acceptance are pending.

19E — PARTIAL: lint and build PASS; 885/885 tests PASS, including seven new freshness/cache behavior tests. Typecheck FAIL with 714 baseline errors; baseline and candidate diagnostic output are byte-identical at the recorded measurement. No new typecheck diagnostics detected. The existing jsconfig excludes src/lib from direct inclusion; the new helper has behavior tests.

## Before/after evidence

| Measurement | Before | After |
|---|---:|---:|
| Cached fixture assets in first React render | 0 | 1 |
| Loading on first render with valid cache | true | false |
| Two-hour cache identified stale on first render | false | true |
| Market chunk bytes | 23,082 | 20,697 |
| Market chunk gzip bytes | 7,793 | 7,255 |
| Typecheck errors | 714 | 714 |

The first-render measurement uses React server rendering of the actual hook with a one-asset localStorage fixture. It verifies initial state, not browser paint or end-to-end API latency. Chunk measurements compare Vite production builds on the same dependency installation; the Market chunk is about 10.3% smaller (gzip about 6.9%). This does not represent total application transfer size.

Evidence: docs/evidence/phase19/measurements.json, lint-final.log, build-final.log and test-summary.log. The cache regression test was updated to recognize lazy initial state rather than requiring the old effect-based cache application; executable first-render tests cover cached, corrupt and blocked storage.

## QA limitations and release gate

A local Vite server started, but Playwright could not launch because Chromium is unavailable. Browser installation failed with a truncated/invalid download. No browser screenshot, LCP/INP, Android/desktop visual PASS, staging deployment, or externally reachable preview URL is claimed. Production before/after latency cannot be compared because this candidate has not been deployed. No API traffic, transaction or production probe was required for these tests.

Next gate: fix the pre-existing typecheck failures or obtain an explicit documented exception, then run browser/device QA and staging waterfall measurements before requesting production approval. Do not merge or deploy based on this PARTIAL report.

## Safety

No DNS, genesis, validator, keys, balances, liquidity, blockchain configuration or transaction calls were modified. No production deployment workflow was dispatched. Changes are limited to frontend market presentation, freshness utilities, tests and this evidence report.

## Continuation — type declarations and branch-only browser QA

Added Vite client declarations to the existing typecheck inclusion list. Full typecheck errors decreased from 714 to 699; the gate still fails. No checkJs suppression or weakened compiler gate was introduced. Lint and 885 tests pass locally; build was repeated.

A new branch-only workflow, Phase 19 Market Candidate QA, runs lint, tests, build, full typecheck and six Playwright cases (393×852 Android emulation and 1440×900 desktop; cached outage, empty outage, and collector/catalog/archive race). It uses a temporary isolated Market harness, records request timing, verifies no horizontal overflow, tests search and incremental rows, and uploads screenshots plus JSON evidence. It intercepts all API reads and blocks external browser traffic. Browser timing is fixture timing, not production performance. The full typecheck gate remains enforced after browser evidence upload.

This is not a public staging deployment. No preview URL exists. Workflow results must be inspected before changing any QA status to PASS.

The first remote QA run revealed harness selector/viewport errors, corrected in 135cd60. A subsequent candidate removes row content-visibility to avoid transient blank filtered rows; screenshot capture waits for two animation frames. Earlier fixture screenshots are diagnostic evidence, not visual approval.
