import { strict as assert } from "node:assert";
import { extractLocalTimetable } from "./document-extraction.mjs";
import { spawnSync } from "node:child_process";
const fixtureCode = "from PIL import Image, ImageDraw, ImageFont\nfrom reportlab.pdfgen import canvas\nfrom reportlab.lib.utils import ImageReader\nimport io,sys\nmode=sys.argv[1]\nif mode == \"embedded\":\n    c=canvas.Canvas(sys.stdout.buffer)\n    for y,fields in [(730, (\"Date\",\"Fajr\",\"Isha\")),(695,(\"2026-12-16\",\"6:22 AM\",\"7:35 PM\"))]:\n        for x,value in zip((60,280,460), fields):\n            c.drawString(x,y,value)\n    c.save()\nelse:\n    im=Image.new(\"RGB\",(1500,500),\"white\")\n    d=ImageDraw.Draw(im)\n    f=ImageFont.truetype(\"/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf\",44)\n    for y,fields in [(80,(\"Date\",\"Fajr\",\"Isha\")),(190,(\"2026-12-16\",\"6:22 AM\",\"7:35 PM\"))]:\n        for x,value in zip((80,650,1120),fields):\n            d.text((x,y),value,font=f,fill=\"black\")\n    if mode==\"scan\":\n        c=canvas.Canvas(sys.stdout.buffer,pagesize=(750,250))\n        c.drawImage(ImageReader(im),0,0,width=750,height=250)\n        c.save()\n    else:\n        im.save(sys.stdout.buffer,format=\"PNG\" if mode==\"png\" else \"JPEG\")\n"
for(const [mode,method] of [["embedded","embedded"],["png","ocr"],["jpeg","ocr"],["scan","ocr"]]) {
  const f=spawnSync("python",["-c",fixtureCode,mode],{maxBuffer:2*1024*1024});
  assert.equal(f.status,0,"Synthetic fixture generator failed: "+mode);
  const result=extractLocalTimetable(f.stdout,{language:"eng"});
  assert.deepEqual(result.extraction,[method],mode);
  assert.deepEqual(result.rows.map(r=>[r.date,r.fajr,r.isha,r.confidence]),[["2026-12-16","6:22 AM","7:35 PM",method==="ocr"?0.6:1]],mode);
  console.log(mode+" exact match via "+method);
}
assert.throws(()=>extractLocalTimetable(Buffer.from("not a document")), /Only PDF/);
assert.throws(()=>extractLocalTimetable(Buffer.alloc(8*1024*1024+1)), /Invalid file size/);
const hugePng=Buffer.alloc(24);
Buffer.from([137,80,78,71,13,10,26,10]).copy(hugePng);
hugePng.write("IHDR",12);
hugePng.writeUInt32BE(5000,16);
hugePng.writeUInt32BE(5000,20);
assert.throws(()=>extractLocalTimetable(hugePng), /Image dimensions/);
const longPdf=spawnSync("python",["-c","from reportlab.pdfgen import canvas; import sys; c=canvas.Canvas(sys.stdout.buffer); [c.showPage() for _ in range(9)]; c.save()"]);
assert.equal(longPdf.status,0);
assert.throws(()=>extractLocalTimetable(longPdf.stdout), /1–8 pages/);
console.log("Invalid signature, input bytes, image dimensions and PDF page limits passed");