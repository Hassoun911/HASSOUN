"use strict";

const LEGACY_API_ORIGIN = "https://wopt-prayer-push.wopt-windsor.workers.dev";

// Keep this shared between Expo's build config and the native runtime. The
// configured value is an HTTPS origin, not a credential or a path prefix.
function resolveApiOrigin(value) {
  if (typeof value !== "string") return LEGACY_API_ORIGIN;
  const match = /^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?::([0-9]{1,5}))?\/*$/i.exec(value.trim());
  if (!match || (match[2] && (+match[2] < 1 || +match[2] > 65535))) return LEGACY_API_ORIGIN;
  const port = match[2] && +match[2] !== 443 ? `:${+match[2]}` : "";
  return `https://${match[1].toLowerCase()}${port}`;
}

module.exports = { LEGACY_API_ORIGIN, resolveApiOrigin };
