const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const { test } = require("node:test");
const { transformSync } = require("@babel/core");
const nested = name => path.join(__dirname, "../src/quran", name);
const source = fs.readFileSync(nested("QuranV3.tsx"), "utf8");
const settings = fs.readFileSync(nested("quranRendering.tsx"), "utf8");
const { code } = transformSync(fs.readFileSync(nested("quranData.ts"), "utf8"), {
  filename: "quranData.ts", configFile: false, babelrc: false,
  plugins: ["@babel/plugin-transform-typescript", "@babel/plugin-transform-modules-commonjs"]
});
const exportsObject = {};
vm.runInNewContext(code, { exports: exportsObject, require: () => require(nested("generated/quran-data.json")) });
const data = exportsObject;
const compileBody = s => transformSync(s, { filename: "fixture.ts", configFile: false, babelrc: false,
  plugins: ["@babel/plugin-transform-typescript"] }).code;
const fragment = source.slice(source.indexOf("  const focusedSurah ="), source.indexOf("  const activeAyahOnVisiblePage"));
const pageAyahsSrc = source.slice(source.indexOf("function pageAyahsFor("), source.indexOf("function pageSegmentsFor("));
const pageAyahsFor = new Function("absoluteIndex", "getSurahAyahs", compileBody(pageAyahsSrc) + "; return pageAyahsFor;")(data.absoluteIndex, data.getSurahAyahs);
const getView = new Function("position", "appearance", "spreadMode", "currentPage", "readerAyahs", "pageForAyah", "pageAyahsFor", "pages", compileBody(fragment) + "; return { visibleReaderPages, readerPageAyahs };");
const view = (surah, ayah, surahLayout, spreadMode) => getView(
  { surah, ayah }, { surahLayout }, spreadMode, data.pageForAyah(surah, ayah), data.getSurahAyahs(surah),
  data.pageForAyah, pageAyahsFor, data.allPages()
);
const refs = xs => Array.from(xs, v => [v.surah, v.ayah]);
test("Page 597 stays shared by default and preserves both chapters in focused mode", () => {
  assert.match(settings, /surahLayout: "mushaf"/);
  assert.equal(data.pageForAyah(95, 8), 597);
  assert.equal(data.pageForAyah(96, 1), 597);
  const original = refs(view(95, 8, "mushaf", false).readerPageAyahs(597));
  assert.ok(original.some(([surah, ayah]) => surah === 95 && ayah === 8));
  assert.ok(original.some(([surah, ayah]) => surah === 96 && ayah === 1));
  const tin = refs(view(95, 8, "focused", false).readerPageAyahs(597));
  const alaq = refs(view(96, 1, "focused", false).readerPageAyahs(597));
  assert.deepEqual(tin, original.filter(([surah]) => surah === 95));
  assert.deepEqual(alaq, original.filter(([surah]) => surah === 96));
  assert.match(source, /openReader\(focusedSurah \+ 1, 1\)/);
  assert.deepEqual(Array.from(view(95, 8, "focused", true).visibleReaderPages), [597]);
});
test("Focused reading keeps continuation pages in long surahs", () => {
  const long = view(2, 20, "focused", true);
  assert.ok(long.visibleReaderPages.length > 0);
  for (const page of long.visibleReaderPages) {
    assert.ok(long.readerPageAyahs(page).length > 0);
    assert.ok(long.readerPageAyahs(page).every(v => v.surah === 2));
  }
  assert.deepEqual(Array.from(view(114, 6, "focused", true).visibleReaderPages), [604]);
});
