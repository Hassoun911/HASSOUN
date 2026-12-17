const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { transformSync } = require("@babel/core");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const source = read("src/TabletWallPrayerDisplay.tsx");
const funcs = source.slice(source.indexOf("function finalCountdownSeconds"), source.indexOf("function remainingLabel"));
const { code } = transformSync(funcs, { filename:"fixture.ts",configFile:false,babelrc:false,plugins:["@babel/plugin-transform-typescript"] });
const { finalCountdownSeconds, finalCountdownLabel } = new Function(code+"; return { finalCountdownSeconds, finalCountdownLabel };")();
const next = secondsRemaining => ({ prayer:"maghrib", secondsRemaining, isTomorrow:false });

test("Tablet countdown takes over exactly at ten minutes, including tomorrow's prayer", () => {
  assert.equal(finalCountdownSeconds(next(601),null,true), null);
  assert.equal(finalCountdownSeconds(next(600),null,true), 600);
  assert.equal(finalCountdownSeconds(next(1),null,true), 1);
  assert.equal(finalCountdownSeconds(next(0),null,true), null);
  assert.equal(finalCountdownSeconds(null,null,true),null);
  assert.equal(finalCountdownSeconds(next(300),null,false),null);
  assert.equal(finalCountdownSeconds(next(300),"asr",true),null);
  assert.equal(finalCountdownSeconds({...next(463), prayer:"fajr", isTomorrow:true},null,true),463);
  assert.equal(finalCountdownLabel(600,"en"),"10:00");
  assert.equal(finalCountdownLabel(463,"en"),"07:43");
  assert.equal(finalCountdownLabel(1,"ar"),"٠٠:٠١");
});

test("The portrait tablet route uses the countdown card without replacing the wall clock or bottom strip", () => {
  assert.match(read("App.tsx"), /tabletWallScreen = isPortraitWallTablet \? <MasjidDisplayPage/);
  assert.match(read("App.tsx"), /isMasjidTv \? masjidTvScreen : tabletWallScreen \?\?/);
  const wall = source.slice(source.indexOf('testID="wall-final-countdown"'), source.indexOf(") : <><View style={styles.cardOrnamentTop}"));
  assert.match(wall,/finalCountdownLabel\(countdownSeconds, locale\)/);
  assert.match(wall, /NAMES\[next\.prayer\]\.ar/);
  assert.match(wall, /NAMES\[next\.prayer\]\.en/);
  assert.match(wall, /finalCountdownProgress/);
  assert.doesNotMatch(wall, /Adhan On|formatPrayerTime/);
  assert.match(source, /const active = index === visibleIndex/);
  assert.ok(source.indexOf("styles.clockArea") < source.indexOf('testID="wall-final-countdown"'));
  assert.ok(source.indexOf("styles.bottomStrip") > source.indexOf('testID="wall-final-countdown"'));
});

test("Only countdown digits pulse, and Reduce Motion keeps them steady", async () => {
  const src = source.slice(source.indexOf("function useFinalCountdownPulse("), source.indexOf("function remainingLabel("));
  const { code: hookCode } = transformSync(src,{ filename:"fixture.ts",configFile:false,babelrc:false,plugins:["@babel/plugin-transform-typescript"] });
  const jobs=[], steps=[], values=[];
  let reduced=true, calls=0, stopped=0, started=0, removed=0, onChange;
  const opacity = { setValue: v => values.push(v) };
  const Animated = { timing: (_, props) => { steps.push(props); return props; },
    sequence: steps => steps, loop: () => ({start: () => started++, stop: () => stopped++}) };
  const AccessibilityInfo = {
    addEventListener: (_, listener) => { onChange=listener; return {remove:()=>removed++}; },
    isReduceMotionEnabled: async () => true
  };
  const useState = () => calls++ % 2 === 0 ? [opacity,()=>{}] : [reduced, v=>reduced=v];
  const useEffect = fn => jobs.push(fn);
  const hook = new Function("useState","useEffect","Animated","AccessibilityInfo",hookCode+"; return useFinalCountdownPulse;")(useState,useEffect,Animated,AccessibilityInfo);
  assert.equal(hook(true),opacity);
  const cleanup=jobs[0](); jobs[1]();
  await Promise.resolve();
  assert.deepEqual(values,[1]);
  assert.equal(started,0);
  onChange(false);
  hook(true);
  const stop=jobs[3]();
  assert.equal(started,1);
  assert.deepEqual(steps.map(s=>[s.toValue,s.duration,s.useNativeDriver]),[[0.76,850,true],[1,850,true]]);
  stop(); cleanup();
  assert.equal(stopped,1); assert.equal(removed,1); assert.equal(values.at(-1),1);
  hook(false); jobs[5]();
  assert.equal(started,1);
  assert.equal(source.match(/opacity: finalCountdownOpacity/g)?.length,1);
  assert.match(source, /<Animated\.Text numberOfLines=\{1\}[\s\S]*?opacity: finalCountdownOpacity[\s\S]*?finalCountdownLabel/);
});

test("The APK Displays menu reaches the tablet Countdown and Quick Controls route", () => {
  const menu=read("src/SettingsHub.tsx");
  const actual=read("src/MasjidDisplayPage.tsx");
  const card=read("src/TabletCountdownCard.tsx");
  const quick=read("src/TabletQuickControls.tsx");
  assert.match(menu,/page === "masjidDisplay".*<MasjidDisplayPage/);
  assert.match(actual,/finalCountdown && finalPrayer[\s\S]*?<TabletCountdownCard/);
  assert.match(card,/seconds > 0 && seconds <= 600/);
  assert.match(card,/testID="tablet-display-final-digits"[\s\S]*?opacity/);
  assert.match(actual,/TabletSettingsGear[\s\S]*?onPress=\{\(\) => setSetup\(true\)\}/);
  assert.match(actual,/<TabletQuickControls locale=\{locale\} theme=\{remoteTheme\} onChange=\{quickControls.update\}/);
  assert.match(actual,/merged|\{ \.\.\.pairedTheme, \.\.\.quickControls.local \}/);
  assert.match(actual,/start=\{pageGradientStart\} end=\{pageGradientEnd\}/);
  assert.match(quick,/AsyncStorage\.setItem\(KEY,JSON.stringify\(next\)\)/);
  assert.match(quick,/Show Adhan badge/);
  assert.doesNotMatch(quick,/schedulePrayerNotifications|scheduleAndroidPrayerAudio/);
});

test("Both native tablet routes use 12-hour clock digits with no AM/PM",()=>{
  const card=read("src/TabletCountdownCard.tsx");
  const src=card.slice(card.indexOf("export function tabletClock12"),card.indexOf("export function nextTabletCountdown"));
  const {code}=transformSync(src,{filename:"clock.ts",configFile:false,babelrc:false,plugins:["@babel/plugin-transform-typescript"]});
  const f=new Function(code.replace("export ","")+"; return tabletClock12;")();
  assert.equal(f(0,3,9,true),"12:03:09");
  assert.equal(f(12,3,9,false),"12:03");
  assert.equal(f(14,8,7,true),"02:08:07");
  assert.equal(f(23,59,59,false),"11:59");
  assert.match(read("src/MasjidDisplayPage.tsx"),/tabletClock12\(forcedClockPartsV1033.hour/);
  assert.match(source,/return tabletClock12\(now.getHours\(\)/);
  assert.doesNotMatch(read("src/TabletQuickControls.tsx"),/clock24Hour/);
});


test("Portrait TVs use Tablet Mode, wide screens use TV Mode, and bands fit",()=>{
  const card=read("src/TabletCountdownCard.tsx");
  const src=card.slice(card.indexOf("export function displayViewportMode"),card.indexOf("export function tabletClock12"));
  const {code}=transformSync(src,{filename:"display.ts",configFile:false,babelrc:false,plugins:["@babel/plugin-transform-typescript"]});
  const {displayViewportMode,tabletDisplayBands}=new Function(code.replaceAll("export ","")+";return {displayViewportMode,tabletDisplayBands};")();
  assert.equal(displayViewportMode(393,850),"app");
  assert.equal(displayViewportMode(820,1180),"tablet");
  assert.equal(displayViewportMode(1080,1920,true),"tablet");
  assert.equal(displayViewportMode(540,960,true),"tablet");
  assert.equal(displayViewportMode(1920,1080,true),"tv");
  assert.equal(displayViewportMode(1280,720),"tv");
  assert.equal(displayViewportMode(800,600),"tablet");
  for(const [w,h,bottom] of [[320,490,24],[820,1180,20],[1050,1240,30],[500,320,20]]) {
    const b=tabletDisplayBands(w,h,bottom,4,5);
    assert.equal(b.clock+b.strip+b.hero+10+bottom+34+7,h);
    assert.ok(b.hero>0 && b.strip>40);
  }
  const display=read("src/MasjidDisplayPage.tsx");
  assert.match(display,/testID="tablet-full-width-clock"/);
  assert.match(display,/height: miniBandHeight, alignSelf/);
  assert.match(display,/followViewport onExitDisplay=\{onBack\}/);
  const tv=read("src/MasjidTvDisplay.tsx");
  assert.match(tv,/TabletSettingsGear[\s\S]*?setAdminOpen\(true\)/);
  assert.match(tv,/adminOpen[\s\S]*?tv-settings-exit-display/);
  assert.match(read("App.tsx"),/autoDisplay = activeTab === "home" && !displayDismissed/);
});
