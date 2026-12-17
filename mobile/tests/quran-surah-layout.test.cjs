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
vm.runInNewContext(code, { exports: exportsObject, require: id => require(nested(id)) });
const data = exportsObject;
const compileBody = s => transformSync(s, { filename: "fixture.ts", configFile: false, babelrc: false,
  plugins: ["@babel/plugin-transform-typescript"] }).code;
const fragment = source.slice(source.indexOf("  const focusedSurah ="), source.indexOf("  const activeAyahOnVisiblePage"));
const pageAyahsSrc = source.slice(source.indexOf("function pageAyahsFor("), source.indexOf("function pageSegmentsFor("));
const pageAyahsFor = new Function("absoluteIndex", "getSurahAyahs", compileBody(pageAyahsSrc) + "; return pageAyahsFor;")(data.absoluteIndex, data.getSurahAyahs);
const getView = new Function("layoutOverride", "position", "appearance", "spreadMode", "currentPage", "readerAyahs", "pageForAyah", "pageAyahsFor", "pages", compileBody(fragment) + "; return { visibleReaderPages, readerPageAyahs };");
const view = (surah, ayah, surahLayout, spreadMode) => getView(
  null, { surah, ayah }, { surahLayout }, spreadMode, data.pageForAyah(surah, ayah), data.getSurahAyahs(surah),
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
test("Index links every actual shared page to its companion surahs and starting ayah", () => {
  const sharedSource = source.slice(source.indexOf("type SharedMushafPage"), source.indexOf("function pageAyahsFor("));
  const buildIndex = new Function("absoluteIndex", compileBody(sharedSource) + "; return sharedMushafPages;")(data.absoluteIndex);
  const index = buildIndex(data.allPages(), data.allSurahs());
  assert.equal(index.has(1), false);
  const tin = index.get(95).find(v=>v.page===597);
  const alaq = index.get(96).find(v=>v.page===597);
  assert.ok(tin.companions.includes(96));
  assert.ok(alaq.companions.includes(95));
  assert.equal(data.pageForAyah(95, tin.firstAyah),597);
  assert.equal(data.pageForAyah(96, alaq.firstAyah),597);
  const lastPage = index.get(114).find(v=>v.page===604);
  assert.ok(lastPage.companions.includes(112) && lastPage.companions.includes(113));
  assert.equal(data.pageForAyah(114,lastPage.firstAyah),604);
  assert.match(source,/openReader\(layoutPickerSurah.number, choice.firstAyah, "surahs", layout\)/);
  assert.match(source,/layoutOverride \?\? appearance.surahLayout/);
});
test("Reciter picker keeps seven reciters and finds English and Arabic variants", () => {
  const list = source.slice(source.indexOf("const RECITERS:"), source.indexOf("function QuranMenuShortcutIcon"));
  const helpers = source.slice(source.indexOf("function normalizeReciterQuery"), source.indexOf("function clamp("));
  const filter = new Function(compileBody("type Reciter = any;\n" + list + helpers) + "; return filterReciters;")();
  assert.equal(filter("").length, 7);
  assert.deepEqual(filter("al-husary").map(x=>x.id), ["ar.husary"]);
  assert.deepEqual(filter("العَفَاسي").map(x=>x.id), ["ar.alafasy"]);
  assert.deepEqual(filter("عبدالباسط").map(x=>x.id), ["ar.abdulbasit"]);
  assert.equal(filter("not a reciter").length, 0);
  const menu = source.slice(source.indexOf("  const menu = ("),source.indexOf("  let body = home"));
  assert.match(menu,/READING LAYOUT/);
  assert.match(menu,/onPress=\{\(\) => chooseReciter\(item.id\)\}/);
  assert.doesNotMatch(menu,/ScrollView horizontal/);
});


test("Appearance gives both Surah Layout choices a diagram for the actual shared page", () => {
  const section = settings.slice(settings.indexOf('t("SURAH LAYOUT"'), settings.indexOf('t("PAGE BROWSING"'));
  assert.match(section, /surah-layout-example-/);
  assert.match(section, /accessibilityState=\{\{ checked: selected \}\}/);
  assert.match(section, /surahLayout: mode/);
  assert.match(section, /surah-layout-diagram-/);
  for (const label of ["PAGE 597", "At-Tin", "Through verse 8", "Al-‘Alaq begins", "From verse 1", "Next: Al-‘Alaq"]) {
    assert.ok(section.includes(label), label);
  }
  assert.equal(data.pageForAyah(95, 8), 597);
  assert.equal(data.pageForAyah(96, 1), 597);
});
