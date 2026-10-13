# Market freshness recovery — 13 October 2026

## Observed problem

Main checkpoint: c7cbb02dd17566e641afd317a1ccb6b71fad0153. Scheduled warm runs on 13 October began at 08:15:04, 14:42:45 and 22:16:14 WIB despite the reviewed five-minute cron. The all-workflow ledger covered 07:02:39–22:16:14 WIB. This establishes sparse execution, not the reason GitHub delayed or omitted schedules.

Phase 16E run 38395743641 failed with snapshot age 2,274,634 ms against the former 1,800,000 ms hard limit. Phase 16F run 38414457483 correctly remained FAILED. Its 24h window had four hourly buckets and three failed runs; its 72h window had fifteen buckets and seven failed runs. Earlier failures are not erased by a later healthy snapshot.

At 22:16:35 WIB warm run 38420601336 validated 4,986 assets, source coinlore, age 11,906 ms and 50/50 chunks. Direct RPC and Explorer sample at height 750051 had identical hash. These are bounded samples, not continuous uptime or independent validator finality.

## Repair

- Healthy snapshot metadata now requires <=15-minute age. Last-known-good data stays available with stale status.
- First-page reads schedule provider refresh in the background when the captured snapshot is >=10 minutes old, including cached responses. Existing provider failover and single-flight remain active. A per-isolate one-minute retry bound prevents repeated immediate retries. This is not a distributed lock across all Cloudflare isolates.
- Stale paged responses carry explicit stale headers. No UI or asset changes.
- Phase 16E aligns its hard freshness limit to 15 minutes and writes a FAILED artifact with assertion details or a sanitized error when collection/validation throws. Failed workflow exit status is retained. Arbitrary upstream response bodies are excluded.
- A systemd watchdog package runs the existing bounded health/recovery script independently of GitHub every five minutes. Deployment must be verified on one authorized operations host; package creation alone does not activate it.

The watchdog's ten-minute target provides headroom within the public fifteen-minute maximum. It is intentionally stricter, not a separate definition of healthy.

## Acceptance and remaining deployment work

Deploy the reviewed API changes through the existing release path. Install the host timer using ops/market-watchdog/README.md, then verify repeated journal success and capture advancement. Monitor at least one provider refresh cycle and demonstrate failed provider recovery while retaining truthful stale state.

Phase 16F retains its existing thresholds: >=20 hourly buckets and >=23-hour span in the 24h window; >=60 hourly buckets and >=70-hour span in the 72h window. Failed runs and invalid evidence must be absent in the evaluated window. No reset, timestamp fabrication or lowering of coverage is permitted.

No claims of production activation, private QBFT finality, wallet acceptance, liquidity or swap readiness follow from these code tests. No host shell or Cloudflare deployment capability was available while preparing this patch. Public API probes returning 403 from this audit route did not establish an outage.
