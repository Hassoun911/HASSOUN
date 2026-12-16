import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../lib/hassoun-api-origin.js", import.meta.url), "utf8");
async function loadWith(value) {
  const old = process.env.NEXT_PUBLIC_PUSH_API_URL;
  try {
    if (value === undefined) delete process.env.NEXT_PUBLIC_PUSH_API_URL;
    else process.env.NEXT_PUBLIC_PUSH_API_URL = value;
    return await import("data:text/javascript," + encodeURIComponent(source + "\n// " + String(value)));
  } finally {
    if (old === undefined) delete process.env.NEXT_PUBLIC_PUSH_API_URL;
    else process.env.NEXT_PUBLIC_PUSH_API_URL = old;
  }
}
test("unset and invalid overrides preserve legacy API and do not enable web push", async () => {
  for (const value of [undefined, "", "http://api.example.test", "https://api.example.test/x",
    "https://u:p@api.example.test", "https://api.example.test/?q=x", "https://api.example.test/#a"]) {
    const m = await loadWith(value);
    assert.equal(m.hassounApiOrigin, "https://wopt-prayer-push.wopt-windsor.workers.dev");
    assert.equal(m.configuredHassounApiOrigin, "");
  }
});
test("valid build origin is normalized and used across clients", async () => {
  const m = await loadWith(" https://API.Example.test:443/// ");
  assert.equal(m.hassounApiOrigin, "https://api.example.test");
  assert.equal(m.configuredHassounApiOrigin, m.hassounApiOrigin);
});
