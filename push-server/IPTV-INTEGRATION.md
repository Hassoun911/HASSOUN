# HASS IPTV integration v1

Worker base (existing production host, new routes not deployed): https://wopt-prayer-push.wopt-windsor.workers.dev

Native client: after user opts into automatic location, GET /iptv/location directly from the TV, not through an IPTV backend proxy (which would geolocate the proxy). No IP parameter, GPS permission, device identifier or token is required. Response is private/no-store. Location is approximate; offer manual city/timezone override, especially for VPNs. On 503 or network failure retain last confirmed location or ask for manual location; never assume Windsor. Use the returned timezone for prayer calculations and confirm the chosen calculation method. No prayer timetable is returned by these two routes.

GET /iptv/config returns v1 manifest, fixed HTTPS audio/logo links pinned to an immutable commit, official store links and ordered audio keys per prayer. Fajr plays its dedicated audio only; other prayers play adhan then dua. Cache media locally after successful fetch, restrict downloads to manifest URLs, and allow manual mute/stop. These recordings are existing publicly referenced assets, not a private entitlement service. No credential should be embedded in the APK.

Android package ca.wopt.windsorprayertimes; iOS store ID 6804563934. Both public listings located. Actual playback and installation on hardware remain acceptance tests.

Review: from push-server run npm ci, npm run typecheck, npm test. Verify location from multiple real regions and a VPN using a non-production Worker; verify all media URLs return playable content and the logo renders. Native HASS IPTV client integration belongs to its own repository and is not modified here. No production deploy or merge authorized.

## Android integration contract (testing only)

Request GET /iptv/config?platform=android. Version remains 1; mediaProfile is android-v1 and listeningApprovalRequired is true. assets and assetMetadata have matching keys fajr, adhan, dua, logo. The regular Azan and Dua URLs are pinned to media commit ba454eb89c9fa114133a05ff151690b9b91ccad2. Fajr and logo remain pinned to the original revision. Missing platform or platform=original preserves the existing manifest; unsupported platform returns 400. Android must not silently fall back to the known defective original regular Azan or Dua. Verify HTTPS, exact bytes and SHA-256 before atomically saving in private cache keyed by hash. Reject invalid downloads; retain last verified compatible asset if available, otherwise skip unavailable audio and inform user. Do not play unapproved candidates in a public release. Fajr only plays fajr; four other prayers play adhan followed by dua. Location endpoint unchanged, opt-in direct network request, 503/manual fallback; no prayer timetable included.

Candidate adhan: 3634616 bytes, SHA-256 6799e1d180d7f9fd59473ba2713b4be632425e95330ad0075dd26e619a468b7e. Candidate dua: 277567 bytes, SHA-256 1f608bb9c57df14f5904c9d4f0267124330776fef5943ba0e571b24696d6646d. Original media remain unchanged. Listening review by project manager and Android hardware playback are release gates. No production deploy or merge.
