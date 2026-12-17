const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../modules/hassoun-widget/android/src/main');
const read = f => fs.readFileSync(path.join(root,f),'utf8');

test('Hassoun logo sits behind content at the right edge, sized to each home widget', () => {
  for(const [suffix, size] of Object.entries({'':148, _vertical:90, _square:79, _slim:73, _micro:48})){
    const xml = read(`res/layout/hassoun_prayer_widget${suffix}.xml`);
    const art = xml.match(/<ImageView[^\n]*widget_hero_art[^\n]*>/)?.[0];
    assert.ok(art);
    for(const prop of [`layout_width="${size}dp"`, 'layout_gravity="right|center_vertical"', 'src="@drawable/hassoun_widget_watermark"', 'importantForAccessibility="no"'])
      assert.ok(art.includes(prop));
    assert.ok(xml.indexOf(art) < xml.indexOf('widget_next_name'));
  }
  assert.doesNotMatch(read('res/layout/hassoun_prayer_widget_lockscreen.xml'), /hassoun_widget_watermark/);
  const asset = fs.readFileSync(path.join(root,'res/drawable-nodpi/hassoun_widget_watermark.png'));
  assert.equal(asset[25], 6); // RGBA
});

test('native widget and preview honour Show Hassoun logo without doubling the logo', () => {
  const provider = read('java/ca/wopt/hassounwidget/HassounPrayerWidgetProvider.kt');
  assert.match(provider,/setViewVisibility\(R.id.widget_hero_art, if \(showLogo\) View.VISIBLE else View.GONE\)/);
  assert.match(provider,/setViewVisibility\(R.id.widget_logo, if \(showLogo && isLockScreen\)/);
  assert.doesNotMatch(provider,/setImageViewResource\(R.id.widget_hero_art/);
  const preview = fs.readFileSync(path.join(__dirname, '../src/PrayerWidgetPreview.tsx'), 'utf8');
  assert.match(preview,/!lockScreen && p.showLogo/);
  assert.match(preview,/p.showLogo && lockScreen/);
  assert.match(preview,/hassoun_widget_watermark\.png/);
});
