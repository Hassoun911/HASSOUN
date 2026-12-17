const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const res = path.join(__dirname,'../modules/hassoun-widget/android/src/main/res');
const read = f => fs.readFileSync(path.join(res,f),'utf8');
const shapes = {
  wide:['prayer',4,2],
  square:['square',2,2],
  vertical:['vertical',2,4],
  slim:['slim',4,1],
};
test('all four Android picker previews retain their grid size and have populated artwork', () => {
  for(const [shape,[id,x,y]] of Object.entries(shapes)){
    const xml=read(`xml/hassoun_${id}_widget_info.xml`);
    assert.ok(xml.includes(`android:targetCellWidth="${x}"`),shape);
    assert.ok(xml.includes(`android:targetCellHeight="${y}"`),shape);
    assert.ok(xml.includes(`android:previewImage="@drawable/hassoun_picker_${shape}"`),shape);
    assert.ok(xml.includes(`android:previewLayout="@layout/hassoun_picker_${shape}"`),shape);
    assert.ok(read(`layout/hassoun_picker_${shape}.xml`).includes(`android:src="@drawable/hassoun_picker_${shape}"`),shape);
    assert.ok(read('values/hassoun_widget_picker_strings.xml').includes(`name="hassoun_picker_${shape}_description"`),shape);
    assert.ok(read('values-ar/hassoun_widget_picker_strings.xml').includes(`name="hassoun_picker_${shape}_description"`),shape);
    const pic=fs.readFileSync(path.join(res,`drawable-nodpi/hassoun_picker_${shape}.png`));
    assert.equal(pic.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    const aspect=pic.readUInt32BE(16)/pic.readUInt32BE(20);
    assert.ok(Math.abs(aspect-x/y)<Math.max(.23,x/y*.25),`${shape}: unexpected ratio ${aspect}`);
  }
});
