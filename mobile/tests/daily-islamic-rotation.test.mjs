// Run with Node 24+: node --test tests/daily-islamic-rotation.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { dailyIslamicContentForDate as pick } from "../src/dailyIslamicContent.ts";

test("90 unique bilingual verses and Hadith across the cycle and year boundaries", () => {
  for (const zone of ["America/Toronto", "Asia/Riyadh", "Asia/Beirut", "Pacific/Auckland", "UTC"]) {
    const seq = Array.from({ length: 1500 }, (_, i) => pick(new Date(Date.UTC(2024, 0, 1 + i, 12)), zone));
    for (const kind of ["ayah", "hadith"]) for (const field of ["ar", "en", "source"]) {
      assert.equal(new Set(seq.slice(0, 90).map(x => x[kind][field])).size, 90);
      for (let i = 90; i < seq.length; i++) assert.equal(seq[i][kind][field], seq[i - 90][kind][field]);
    }
  }
});
test("rotation changes at local midnight across DST", () => {
  const zone = "America/Toronto";
  for (const [before, midnight, after] of [
    ["2027-03-14T04:59:59Z", "2027-03-14T05:00:00Z", "2027-03-15T03:59:59Z"],
    ["2027-11-07T03:59:59Z", "2027-11-07T04:00:00Z", "2027-11-08T04:59:59Z"]
  ]) {
    assert.notDeepEqual(pick(new Date(before), zone), pick(new Date(midnight), zone));
    assert.deepEqual(pick(new Date(midnight), zone), pick(new Date(after), zone));
  }
});
