# Network provider budget repair

The reviewed network-health implementation starts all 54 configured provider requests concurrently, before any provider response is known. Dogecoin appears last and its two Trezor providers did not yield usable direct observations on 13 October 2026. AtomicWallet and BlockCypher returned valid matching Dogecoin height 6413655 from the audit environment. Production reported all Dogecoin providers unavailable at 22:47 WIB. This does not establish a Dogecoin chain outage.

Cloudflare's current Free Workers limit is 50 external subrequests per invocation (official changelog: https://developers.cloudflare.com/changelog/post/2026-02-11-subrequests-limit/). The account plan and runtime exception logs were not available, so quota exhaustion is a supported hypothesis, not a confirmed production root cause.

The repair races two providers per network and starts additional fallbacks only when both fail. All networks share a hard 45-fetch budget. Automatic redirects are disabled to prevent hidden follow-up requests; a redirect remains a provider failure eligible for fallback. The two directly responsive Dogecoin providers are tried first. A budget-exhausted probe is explicitly reported and never counted as online. Existing response deadlines, cache gates and last-known-good semantics stay intact.

Runtime regression tests simulate a 50-fetch environment with blocked Trezor providers and verify all 21 networks can be observed without exceeding the budget. Total provider failure is capped at 45 requests and returns no current online claims. Actual production activation and sustained network coverage still require verification after deployment.
