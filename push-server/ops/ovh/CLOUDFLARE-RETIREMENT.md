# Hassoun direct API rollout and Cloudflare retirement

**Default: keep the existing compatibility Worker and timetable importer.** OVH is the sole production database and scheduler. This runbook never restarts the Cloudflare scheduler, transfers data back to an old copy, changes mail, or changes unrelated domains.

## Run in parallel

| Track | Already passed | Evidence required before activation |
| --- | --- | --- |
| Direct API + web/CRM | Exact first-party origins on read-only HTTPS; staged web build; synthetic sign-in, logout and push registration | Identify the exact deployed standalone CRM source/version. Verify build and public page parity, authentication and cookies/bearer behavior through the HTTPS preview, then switch one client at a time. Do not activate endpoints not exercised. |
| Mobile | Android and iOS project generation, iOS QuranAudio linked and unsigned simulator compiled, synthetic push registration | Existing install remains functional. Opt-in Android and iPhone with real Firebase/APNs registrations and one approved test notification to a designated recipient only. No default-origin flip or store submission as part of this runbook. |
| Alexa and issued links | Synthetic code exchange, refresh rotation, replay rejection | Verify account linking and authorized Alexa requests on a private test skill/client. Keep the original authorize and token endpoints and existing invite/preference links working until their actual expiry or an approved replacement. |
| Timetable imports | Exact Western-digit fixtures on selected RTL layout | Arabic-Indic numerals and other active formats must pass independently blinder-checked exact dates and all prayer fields, or keep the existing importer. Any partial or low-confidence extraction is review-only, never published automatically. |

## Switch without stranding existing clients

1. Verify public health and the sole OVH scheduler. Retain an owner-only encrypted backup with a verified recovery key and rollback artifact. Confirm the public legacy proxy routes to OVH and the old cron remains disabled.
2. Start from an isolated HTTPS environment with synthetic accounts/data and no provider sending. Verify sign-in/session lifecycle, unsubscribe and opt-out, wrong-origin rejection, origin authorization, and no retry after a possibly committed write. Document exact host, paths and deployed revision. Do not expose administrative bootstrap or internal migration paths.
3. Only after the relevant checks pass, switch individual client deployments to the stable first-party API behind their existing release process. Verify functionality on both addresses. Roll back the client configuration or route to the previously verified compatibility proxy, which still points to the same current OVH database. Never roll back by restoring stale Cloudflare data.
4. Compare legacy use using aggregate counts only, by small route category and app version when available. Exclude health checks, and do not collect account/device identifiers, credentials, request bodies or query strings. Record required legacy links and clients even if recent aggregate volume is zero.
5. **Do not remove the legacy Worker merely because the new API works.** Remove it in a scoped window only after verifying no supported installed client or issued link requires it, real device and Alexa checks have passed, and Arabic timetable imports support all in-use formats without the old service. If the workers.dev hostname remains embedded in installed apps, retain the compatibility bridge or obtain explicit approval to end support for those builds. Hold recoverable retirement configuration and get a go/no-go approval for final removal. Keep the old scheduler off throughout.

## Evidence
- [Unsigned iOS simulator with QuranAudio](https://github.com/Hassoun911/HASSOUN/actions/runs/49914238553)
- [Current Android/iOS build preparation](https://github.com/Hassoun911/HASSOUN/actions/runs/49914239648)
- [Staged website build and render test](https://github.com/Hassoun911/HASSOUN/actions/runs/49914356432)
