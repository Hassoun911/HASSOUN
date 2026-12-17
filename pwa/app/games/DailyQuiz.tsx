"use client";

import { useState } from "react";
import { dailyQuizQuestions, practiceQuizQuestions, type QuizLocale, type QuizMode } from "./islamicQuiz";

function localDate() {
  const today = new Date();
  return [today.getFullYear(), today.getMonth() + 1, today.getDate()].map(value => String(value).padStart(2, "0")).join("-");
}

type Round = { mode: QuizMode; practice: boolean; date: string; number: number; seed: string; best: number };
const bestKey = (round: Round) => `hassoun-web-quiz:best:v2:${round.mode}:${round.practice ? "practice" : "daily"}`;
function readBest(round: Round) {
  try { return Math.max(0, Number(localStorage.getItem(bestKey(round))) || 0); }
  catch { return 0; }
}

export default function DailyQuiz({ onBack }: { onBack: () => void }) {
  const [lang, setLang] = useState<QuizLocale>("en");
  const [mode, setMode] = useState<QuizMode>("kids");
  const [practice, setPractice] = useState(false);
  const [round, setRound] = useState<Round | null>(null);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const t = (en: string, ar: string) => lang === "ar" ? ar : en;
  const questions = !round ? [] : round.practice ? practiceQuizQuestions(round.mode, round.number, round.seed) : dailyQuizQuestions(round.mode, round.date);
  const question = questions[index];

  function start(previous?: Round) {
    const next: Round = previous ? { ...previous, number: previous.number + 1 } :
      { mode, practice, date: localDate(), number: 0, seed: Math.random().toString(36).slice(2), best: 0 };
    next.best = readBest(next);
    setRound(next); setIndex(0); setSelected(null); setScore(0); setDone(false);
  }
  function advance() {
    if (selected === null || !round) return;
    if (index + 1 < questions.length) { setSelected(null); setIndex(index + 1); return; }
    try { localStorage.setItem(bestKey(round), String(Math.max(round.best, score))); } catch { /* quiz works without storage */ }
    setDone(true);
  }

  return <main className="games-web-page" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
    <button type="button" className="games-back" onClick={onBack}>{t("← Games", "الألعاب")}</button>
    <section className="games-hero compact"><div><div className="eyebrow">{t("DAILY LEARNING", "التعلّم اليومي")}</div>
      <h1>{t("Daily Islamic Quiz", "المسابقة الإسلامية اليومية")}</h1><p>{t("Daily challenge and unlimited practice.", "تحدٍّ يومي وتدريب غير محدود.")}</p></div><div className="hero-badge" aria-hidden="true">🧠</div></section>
    <button className="games-back" type="button" onClick={()=>setLang(lang === "en" ? "ar" : "en")}>{lang === "en" ? "العربية" : "English"}</button>
    {!round ? <section className="quiz-card">
      <fieldset><legend>{t("Difficulty", "الصعوبة")}</legend><label><input type="radio" name="quiz-mode" checked={mode==="kids"} onChange={()=>setMode("kids")}/>{t("Easy · Kids", "سهل · للأطفال")}</label>{" "}
        <label><input type="radio" name="quiz-mode" checked={mode==="adults"} onChange={()=>setMode("adults")}/>{t("Hard · Adults", "صعب · للكبار")}</label></fieldset>
      <fieldset><legend>{t("Play mode", "طريقة اللعب")}</legend><label><input type="radio" name="quiz-round" checked={!practice} onChange={()=>setPractice(false)}/>{t("Daily challenge", "التحدّي اليومي")}</label>{" "}
        <label><input type="radio" name="quiz-round" checked={practice} onChange={()=>setPractice(true)}/>{t("Practice", "التدريب")}</label></fieldset>
      <button type="button" className="primary-action" onClick={()=>start()}>{t("Start quiz", "ابدأ المسابقة")}</button>
    </section> : done ? <section className="quiz-card result">
      <div className="result-score">{score}/{questions.length}</div>
      <p>{t("Best score", "أفضل نتيجة")}: {Math.max(round.best, score)}/{questions.length}</p>
      <button type="button" className="primary-action" onClick={()=>start(round)}>{round.practice ? t("Next practice round", "جولة تدريب أخرى") : t("Replay today’s quiz", "أعد مسابقة اليوم")}</button>
      <button type="button" className="games-back" onClick={()=>setRound(null)}>{t("Change mode", "غيّر الطريقة")}</button>
    </section> : question ? <section className="quiz-card">
      <div className="quiz-progress"><span>{t("Question", "السؤال")} {index+1}/{questions.length}</span><span>{t("Score", "النتيجة")} {score}</span></div>
      <h2>{question.prompt[lang]}</h2><div className="quiz-options">{question.choices.map((answer, i)=><button type="button" key={i}
        disabled={selected !== null} className={selected===null?"":i===question.answerIndex?"correct":i===selected?"wrong":""}
        onClick={()=>{if(selected!==null)return;setSelected(i);if(i===question.answerIndex)setScore(score+1)}}>{answer[lang]}</button>)}</div>
      {selected !== null && <><p role="status">{question.explanation[lang]} <cite>{question.reference}</cite></p>
        <button type="button" className="primary-action" onClick={advance}>{index+1===questions.length?t("Finish", "إنهاء"):t("Next question", "السؤال التالي")}</button></>}
    </section> : null}
  </main>;
}
