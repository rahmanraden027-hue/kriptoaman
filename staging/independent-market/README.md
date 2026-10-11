# Independent market staging prototype

Audit: 11 October 2026, approximately 21:35 WIB. Base commit 8479b55f0bf598b22ed0333f7f3a8eff02e0adaa.

## Confirmed dependency
Production market-snapshot.js stores snapshots, rolling backup, chunks and provider circuit state through AUTH_DB (D1). market-snapshot-page.js uses D1 sessions, isolate memory and Cloudflare edge rescue cache. GitHub market-snapshot-warm.yml invokes the production Cloudflare endpoint with health=1&refresh=1; it is not an independent collector. Do not invoke that URL during read-only diagnosis.

The current collector's single-flight lock is isolate-local, not a distributed lock. Publication of the full snapshot precedes chunk writes; a concurrent reader can temporarily fall back to full-row delivery. These are architectural observations, not confirmed causes of the October incident. Provider assets are deduplicated by symbol in production; this prototype preserves provider IDs, so asset counts may differ. Do not compare only symbols or silently change production identity contracts.

DigitalOcean indexer 604790138 is active with 4 vCPU, 8 GB RAM, 160 GB disk and backups. Internal service health and disk headroom are UNKNOWN: no SSH execution capability is exposed in this session.

## Isolation
This Python standard-library prototype has no Cloudflare binding, authentication database access, chain RPC, production route changes or automatic CI triggers. It uses a separate SQLite database to validate snapshot semantics on a single host. SQLite is a prototype store, not an approved production database or high-availability design. API binds only 127.0.0.1.

Collector only supports CoinLore at present. Provider failover, circuit breaker, distributed locking, rate-limit Retry-After handling, metrics retention and PostgreSQL integration remain required before production acceptance. Full collection is staged before an atomic local database transaction. Invalid or partial collections preserve the previous snapshot. Capture time is collection start, conservatively representing age of the oldest samples. Twelve snapshots are retained locally; separate backup/restore verification is still required.

## Local validation
python -m unittest discover -s staging/independent-market -v

Six tests passed (five unit behaviors and one HTTP integration scenario): failed refresh retention, invalid values/duplicate identity, timestamp regression, stale pagination and empty store behavior. HTTP integration verified pagination, stale health HTTP 503, invalid input HTTP 400, unknown route HTTP 404, POST rejection and no snapshot mutation. Live upstream collection, VPS installation and 24/72h endurance tests have NOT been performed.

## Proposed staging installation, after host access is verified
Audit services, listening ports, available RAM/disk and existing indexer role read-only first. Use a dedicated unprivileged service account and a separate staging data directory. Do not reuse AUTH_DB, chain databases or validator services.

Collect: python3 collector.py collect --db /var/lib/kriptoaman-market-staging/snapshots.sqlite
Serve: python3 collector.py serve --db /var/lib/kriptoaman-market-staging/snapshots.sqlite --port 8787

Included systemd templates passed systemd-analyze verify locally. The timer waits five minutes after collection finishes (not fixed wall-clock cadence); flock prevents overlap and TimeoutStartSec limits collection to eight minutes. No timer or service has been installed. SSH executable is present but no SSH agent, default identity, host config or known_hosts entry is available in this session. DigitalOcean API access does not provide shell execution. Keep API localhost-only behind authenticated staging access; do not expose a public IP listener or change DNS.

## Acceptance and rollback
Compare provider IDs, numeric values, counts, source and capture timestamps against independent evidence. Confirm >=4500 assets, preferred age <=15 minutes and hard age <=30 minutes. Exercise provider failures, database lock/full-disk failures and process interruption. Verify API read-only behavior, backup restore, external monitoring and 24/72h observations.

Production cutover is separately approved only after compatibility, failover and rollback tests. Existing production stays unchanged. Rollback for staging stops only the dedicated staging services; never stop existing indexer, RPC or validator processes.
