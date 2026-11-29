# HASS IPTV integration v1

Worker base (existing production host, new routes not deployed): https://wopt-prayer-push.wopt-windsor.workers.dev

Native client: after user opts into automatic location, GET /iptv/location directly from the TV, not through an IPTV backend proxy (which would geolocate the proxy). No IP parameter, GPS permission, device identifier or token is required. Response is private/no-store. Location is approximate; offer manual city/timezone override, especially for VPNs. On 503 or network failure retain last confirmed location or ask for manual location; never assume Windsor. Use the returned timezone for prayer calculations and confirm the chosen calculation method. No prayer timetable is returned by these two routes.

GET /iptv/config returns v1 manifest, fixed HTTPS audio/logo links pinned to an immutable commit, official store links and ordered audio keys per prayer. Fajr plays its dedicated audio only; other prayers play adhan then dua. Cache media locally after successful fetch, restrict downloads to manifest URLs, and allow manual mute/stop. These recordings are existing publicly referenced assets, not a private entitlement service. No credential should be embedded in the APK.

Android package ca.wopt.windsorprayertimes; iOS store ID 6804563934. Both public listings located. Actual playback and installation on hardware remain acceptance tests.

Review: from push-server run npm ci, npm run typecheck, npm test. Verify location from multiple real regions and a VPN using a non-production Worker; verify all media URLs return playable content and the logo renders. Native HASS IPTV client integration belongs to its own repository and is not modified here. No production deploy or merge authorized.
