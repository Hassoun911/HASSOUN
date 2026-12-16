# Hassoun cutover candidate (not active)

Keep the installed-client HTTPS origin unchanged. The existing Worker stays at
`wopt-prayer-push.wopt-windsor.workers.dev` and routes to the dedicated OVH
origin only in edge mode. Do not repoint DNS for `workers.dev`.

## Ownership states
- Unset or `source`: original Worker routes and scheduled handlers unchanged.
- `freeze`: only the static /health and /config probes run on the source.
  All DB-dependent routes, including mutating GETs, return retryable 503.
  Cloudflare scheduled handlers do not begin new work.
- `edge-read-only`: forward only defined health/runtime and signed-out probes;
  the OVH listener must independently run with HASSOUN_READ_ONLY=1. Keep both
  schedulers off. Use this interval only for a bounded production-entry test.
- `edge`: forward to OVH using the separate origin key and don't invoke the
  source app or scheduler. No automatic fallback or retry on origin failure;
  an upstream may already have committed a write.

Install the origin key as a Worker encrypted secret and a private 0600 file
mounted read-only on OVH. Never store it as a configuration variable, URL,
client credential, proxy rule, or log value. The server needs it on any
non-loopback listener and must strip it before invoking the application.
Only the fixed dedicated HTTPS origin may receive forwarded requests. Its
public-facing URL binding must still be the established workers.dev hostname.
Verify its certificate and expiry and verify direct unauthenticated denial;
do not enable proxying to a temporary fixture.

## Checkpoints before changing production
1. Prevent GitHub or another deployment path from reapplying old configuration
   or a cron during the migration window. Preserve exact known-good deployments
   and obtain an independent encrypted recovery copy with verified recovery.
2. Deploy source-compatible guard first only after comparing exact production
   revision and build; do not change traffic ownership just by deploying code.
3. In a bounded maintenance window put source in freeze and disable original
   cron. Verify the freeze has reached the live endpoint. Cloudflare Cron
   changes can take up to 15 minutes; separately check active invocations,
   external schedules and provider acknowledgements. Do not clear ambiguous
   claims. An empty ledger alone doesn't prove no invocations are running.
4. Take a new consistent authorized export, not the earlier preview backup.
   `restore-verify.py restore dump.sql new.db` writes only a new mode-0600
   file. Verify integrity, table data, foreign keys and SQLite sequences
   against an independent restore/snapshot, and run `restore-verify.py drain
   new.db`. Keep all files private and never switch the staging preview data
   into production. Reconcile any in-flight provider result before opening.
5. Start OVH read-only, no scheduler marker. Test the established public client
   endpoint and actual installed Android/iOS plus the CRM signed-out contract.
   Validate key app reads, API origins, browser CORS and failed unauthenticated
   access. After routing checks, open OVH writes; keep source frozen. Enable
   exactly one scheduler on OVH only after positive source drain. Observe the
   first genuine due event and confirm by ledger/provider without sending tests
   to customers.
6. Before OVH has accepted writes, rollback may safely return to the verified
   untouched source, with OVH scheduler off. After any OVH write or real send,
   first freeze and drain OVH. Reconcile all new durable rows and delivery state
   back to D1, verify reverse import and provider acceptance, then restore
   source ownership. A failed rehearsal is not permission to use a stale
   snapshot; keep the scheduler disabled while reconciling.

The masked synthetic HTTPS rehearsal proved real Cloudflare-to-OVH transport,
an encoded query, no-store, allowed browser preflight, 401 on the signed-out
CRM fixture, and rejection of unsigned requests and writes. Temporary
origin and Worker were removed. This is not live mobile, final data parity,
or a proven reverse D1 import.
