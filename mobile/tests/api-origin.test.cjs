const assert = require("node:assert/strict");
const test = require("node:test");
const { LEGACY_API_ORIGIN, resolveApiOrigin } = require("../src/apiOriginConfig");

test("uses the legacy host by default and for invalid or non-origin settings", () => {
  assert.equal(LEGACY_API_ORIGIN, "https://wopt-prayer-push.wopt-windsor.workers.dev");
  for (const invalid of [undefined, null, "", "http://api.example.com", "https://api.example.com/path",
    "https://api.example.com?query", "https://api.example.com/#hash", "https://u:p@api.example.com",
    "https://api.example.com:0", "https://api.example.com:65536", "https://api.example.com\\evil.com"]) {
    assert.equal(resolveApiOrigin(invalid), LEGACY_API_ORIGIN, String(invalid));
  }
});

test("normalizes the chosen HTTPS origin without retaining trailing slashes or default port", () => {
  assert.equal(resolveApiOrigin(" HTTPS://API.Example.COM:443/// "), "https://api.example.com");
  assert.equal(resolveApiOrigin("https://api.example.com:8443/"), "https://api.example.com:8443");
});
