# Web and CRM API-origin rehearsal

The PWA and its in-tree CRM share `NEXT_PUBLIC_PUSH_API_URL`. An absent or invalid
override leaves normal API calls on the legacy hostname. Browser push registration
continues to require an explicit URL and existing push configuration. URLs are
embedded in the static output: rebuilding/redeploying is required to change them.
This branch updates source only; it does not configure or deploy a live URL.

Keep the production setting unchanged while the direct OVH route is read-only.
Build a separate staging copy with `NEXT_PUBLIC_PUSH_API_URL=https://api.hassoun.app`
only after agreeing to its scope. A successful `GET /health` checks reachability,
not sign-in or writes. In an isolated write-enabled rehearsal, verify the website,
a signed-out CRM request (must deny access), CRM login/read/refresh/logout with a
test user, email verification and unsubscribe with synthetic links, and web push,
support, games and display controls. No production token or real-user record is
needed for these checks.

The in-tree CRM uses browser local storage and an explicit `Authorization: Bearer`
header rather than cross-origin cookies. Test preflight from both
`https://hassoun.app` and `https://admin.hassoun.app` for `Authorization`,
`Content-Type`, and permitted methods. Confirm that an unrelated origin is not
allowed, and that authenticated and unauthenticated actual responses both carry
the appropriate CORS headers. Do not enable wildcard credentialed CORS or add
`credentials: include` just to get the test working. If the standalone CRM has an
additional authentication layer, validate it independently.

Keep the compatibility proxy for installed apps and for verification,
unsubscribe, reset or account-linking URLs already issued with the legacy host.
Do not resend or rewrite existing tokens and do not retry failed write requests
against the old host. To revert a staged bundle, rebuild with the original URL.
