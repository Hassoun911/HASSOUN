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
  assert.match(read("App.tsx"), /tabletWallScreen = isPortraitWallTablet \? \(\s*<TabletWallPrayerDisplay/);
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
