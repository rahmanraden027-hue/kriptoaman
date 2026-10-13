# Independent market watchdog

Run on one existing Linux operations host with Node.js 22 or newer and outbound HTTPS to kriptoaman.com. Do not install on every validator. No blockchain RPC writes, custody access or provider credentials are used. GitHub remains a second watchdog.

Deployment (root, from the reviewed repository checkout):

```sh
useradd --system --no-create-home --shell /usr/sbin/nologin kriptoaman-market-watchdog
install -d -m 0755 /opt/kriptoaman-market-watchdog
install -m 0644 scripts/check-market-health.mjs /opt/kriptoaman-market-watchdog/check-market-health.mjs
install -m 0644 ops/market-watchdog/kriptoaman-market-watchdog.service /etc/systemd/system/
install -m 0644 ops/market-watchdog/kriptoaman-market-watchdog.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now kriptoaman-market-watchdog.timer
systemctl start kriptoaman-market-watchdog.service
systemctl status kriptoaman-market-watchdog.timer kriptoaman-market-watchdog.service
journalctl -u kriptoaman-market-watchdog.service --since '30 minutes ago'
```

Skip user creation if the dedicated account already exists. Verify Node.js 22+ is installed in the system service PATH (/usr/local/bin or /usr/bin). The endpoint refreshes only when due; checks do not force new provider collection every five minutes. Failed requests or stale data produce a failed service and must feed existing operations alerts. The timer retries on the next interval. A timer alone does not establish continuous uptime.

Acceptance: service returns exit 0 with >=4500 assets, snapshot <=15 minutes and healthy=true; repeated journal observations are five minutes apart; capture advances when due. A 403 is an access failure, not healthy. Inspect policy through supported administration rather than disabling firewall protections.

Rollback: `systemctl disable --now kriptoaman-market-watchdog.timer`. Remove the two unit files, then `systemctl daemon-reload`. No genesis, validator, DNS or balance changes are needed.

This package is prepared for deployment; its presence in Git does not mean a host timer is installed.
