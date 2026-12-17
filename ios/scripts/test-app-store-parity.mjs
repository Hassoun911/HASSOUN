// Node 24+: node scripts/test-app-store-parity.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import vm from "node:vm";

function load(path, imports) {
  const code = stripTypeScriptTypes(readFileSync(new URL("../src/" + path, import.meta.url), "utf8"));
  const named = [...code.matchAll(/export (?:async )?(?:function|const) (\w+)/g)].map((match) => match[1]);
  const body = code.replace(/^import .*;\r?$/gm, "").replace(/^export /gm, "");
  const context = vm.createContext(imports);
  return vm.runInContext(body + ';({ ' + named.join(",") + ' })', context);
}

const parse = (path) => JSON.parse(readFileSync(new URL("../src/quran/generated/" + path, import.meta.url), "utf8"));
const bundleJson = parse("quran-data.json");
const englishBundle = parse("quran-english-pickthall.json");
assert.equal(Object.keys(englishBundle.verses).length, 6236);
const quran = load("quran/quranData.ts", { bundleJson, englishBundle });
const english = quran.quranExactSearch("mercy");
const arabic = quran.quranExactSearch("رحمة");
assert.equal(english.language, "en");
assert.equal(arabic.language, "ar");
assert(english.occurrences >= english.verseCount && english.verseCount > 0);
assert(arabic.occurrences >= arabic.verseCount && arabic.verseCount > 0);
assert.equal(quran.pageForAyah(113, 1), 604);
assert.equal(quran.pageForAyah(114, 1), 604);
const { ISLAMIC_PRACTICE_BANK } = load("islamicPracticeBank.ts", {});
let writes = 0;
const quiz = load("islamicQuiz.ts", { ISLAMIC_PRACTICE_BANK, AsyncStorage: { setItem: async () => ++writes } });
for (const mode of ["kids", "adults"]) {
  const ids = new Set(Array.from({length: 6}, (_, round) => Array.from(
    quiz.practiceQuizQuestions(mode, round, "test"), (item) => item.id
  )).flat());
  assert.equal(ids.size, 30);
}
assert.equal(writes, 0);
console.log("iOS English and Arabic exact search, page sharing, and untimed Practice rotation passed.");
