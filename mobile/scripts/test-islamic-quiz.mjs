// Run with: node scripts/test-islamic-quiz.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { transformSync } from "@babel/core";

function loadModule(file, dependencies = {}) {
  const source = readFileSync(new URL("../src/" + file + ".ts", import.meta.url), "utf8");
  const { code } = transformSync(source, { filename: file + ".ts", configFile: false, babelrc: false,
    plugins: ["@babel/plugin-transform-typescript", "@babel/plugin-transform-modules-commonjs"]
  });
  const exports = {};
  vm.runInNewContext(code, {
    exports, require: (id) => {
      assert(Object.hasOwn(dependencies, id), "Unexpected import: " + id);
      return dependencies[id];
    }
  }, { filename: file + ".ts" });
  return exports;
}
const bank = loadModule("islamicPracticeBank");
const storage = new Map();
const { dailyQuizQuestions, practiceQuizQuestions, loadQuizStats, recordQuizWin, completedToday } = loadModule("islamicQuiz", {
  "./islamicPracticeBank": bank,
  "@react-native-async-storage/async-storage": {
    getItem: async (key) => storage.get(key),
    setItem: async (key, value) => storage.set(key, value)
  }
});
const ids = (questions) => Array.from(questions, (question) => question.id);
for (const mode of ["kids", "adults"]) {
  const days = Array.from({ length: 24 }, (_, i) => ids(dailyQuizQuestions(mode, "2026-12-" + String(i + 1).padStart(2, "0"))));
  assert(days.every((day) => day.length === 3));
  assert.equal(new Set(days.slice(0, 12).flat()).size, 36);
  assert.deepEqual(days[0], days[12]);
  const rounds = Array.from({ length: 12 }, (_, i) => ids(practiceQuizQuestions(mode, i, "test")));
  assert(rounds.every((round) => round.length === 5));
  assert.equal(new Set(rounds.slice(0, 6).flat()).size, 30);
  assert.deepEqual(rounds[0], rounds[6]);
}
assert.equal(storage.size, 0);
const first = await recordQuizWin(await loadQuizStats(), "kids", "2026-12-01");
assert(completedToday(first, "kids", "2026-12-01"));
assert.equal((await recordQuizWin(first, "kids", "2026-12-01")).totalWins, 1);
assert.equal((await recordQuizWin(first, "kids", "2026-12-02")).streak, 2);
console.log("Islamic quiz: daily, practice, duplicate win and streak checks passed.");
