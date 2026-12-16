import { spawnSync } from "node:child_process";
import { parseLocalTimetable, timetableHeaderField } from "./local-timetable.mjs";

const BYTE_MAX=8*1024*1024, PAGE_MAX=8, LIMIT_MS=45_000, BUFFER=8*1024*1024;
const BIN="/usr/bin/";
const RUNNER=Object.freeze({pdfinfo:BIN+"pdfinfo",pdftotext:BIN+"pdftotext",pdftoppm:BIN+"pdftoppm",tesseract:BIN+"tesseract"});
const HEADER=/^(?:date|التاريخ|تاريخ)(?:\s{2,}|\s*\|)/i;
const HEADER_CELL=/^(?:date|التاريخ|تاريخ)$/i;
const VISUAL_BIDI=/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const DATE_MATCH=/^[0-9٠-٩۰-۹]{4}[-/][0-9٠-٩۰-۹]{1,2}[-/][0-9٠-٩۰-۹]{1,2}$/;
const PNG=Buffer.from([137,80,78,71,13,10,26,10]);

function sniff(b) {
  if (b.length>=24 && b.subarray(0,8).equals(PNG) && b.toString("ascii",12,16)==="IHDR") {
    const w=b.readUInt32BE(16),h=b.readUInt32BE(20);
    if (!w||!h||w>4000||h>4000||w*h>12_000_000) throw new Error("Image dimensions exceed the local OCR budget");
    return "png";
  }
  if (b.length>=3 && b[0]===255 && b[1]===216 && b[2]===255) {
    let i=2;
    while(i+4<b.length) {
      if(b[i++]!==0xff) break;
      while(b[i]===0xff)i++;
      const marker=b[i++], len=b.readUInt16BE(i);
      if(len<2||i+len>b.length) break;
      if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&len>=8) {
        const h=b.readUInt16BE(i+3),w=b.readUInt16BE(i+5);
        if(!w||!h||w>4000||h>4000||w*h>12_000_000) throw new Error("Image dimensions exceed the local OCR budget");
        return "jpeg";
      }
      i+=len;
    }
    throw new Error("Image has no supported JPEG frame");
  }
  if (b.toString("ascii",0,5)==="%PDF-") return "pdf";
  throw new Error("Only PDF, JPEG and PNG are supported");
}

function cmd(tool,args,input,deadline) {
  const left=deadline-Date.now();
  if (left<1) throw new Error("Local timetable extraction timed out");
  const p=spawnSync(BIN+"prlimit",["--as=805306368","--cpu=12:12","--nofile=64","--",RUNNER[tool],...args],{
    input, timeout:Math.min(12_000,left), killSignal:"SIGKILL", maxBuffer:BUFFER,
    env:{LANG:"C.UTF-8",LC_ALL:"C.UTF-8",PATH:"/usr/bin:/bin",OMP_THREAD_LIMIT:"1"}
  });
  if(p.status!==0||p.error) throw new Error("Local "+tool+" failed or exceeded its limits");
  return p.stdout;
}

function tsvRows(raw) {
  const words=[];
  for(const l of raw.toString("utf8").split("\n").slice(1)) {
    const p=l.split("\t");
    if(p.length!==12||p[0]!=="5"||!p[11].trim()) continue;
    const [x,y,w,h,conf]=p.slice(6,11).map(Number);
    if([x,y,w,h,conf].every(Number.isFinite)&&w>0&&h>0) words.push({x,y:y+h/2,w,h,conf,value:p[11].trim()});
  }
  if(words.length>9000) throw new Error("OCR result exceeds the word budget");
  const rows=[];
  for(const word of words.sort((a,b)=>a.y-b.y||a.x-b.x)) {
    const last=rows.at(-1);
    if(last && Math.abs(last.y-word.y)<=Math.min(last.h,word.h)*0.50) last.words.push(word);
    else rows.push({y:word.y,h:word.h,words:[word]});
  }
  return rows.map(r=>r.words.sort((a,b)=>a.x-b.x));
}

function imageTable(image,language,deadline) {
  const rows=tsvRows(cmd("tesseract",["stdin","stdout","-l",language,"--psm","6","tsv"],image,deadline));
  let header, widths, columns;
  const data=[], notes=[];
  for(const row of rows) {
    if (!header) {
      const groups=[];
      for(const token of row) {
        const last=groups.at(-1);
        if(last && token.x-last.right<Math.max(8,token.h*1.25)) {
          last.words.push(token); last.right=token.x+token.w;
        } else groups.push({left:token.x,right:token.x+token.w,words:[token]});
      }
      const text=groups.map(g=>g.words.map(t=>t.value).join(" ").replace(VISUAL_BIDI,""));
      if(groups.length>=2 && text.some(s=>HEADER_CELL.test(s))) {
        if(text.some(s=>!timetableHeaderField(s)&& !/^(?:sunrise|الشروق|شروق)$/i.test(s))) return {text:"",notes:["OCR table has an unrecognized column; verify the headings or supply a text table."]};
        header=text; widths=groups.slice(1).map((g,i)=>(g.left+groups[i].right)/2); columns=groups.length;
      }
      continue;
    }
    const cells=Array.from({length:columns},()=>[]);
    for(const token of row) {
      const col=widths.findIndex(b=>token.x+token.w/2<b);
      cells[col<0?columns-1:col].push(token);
    }
    const values=cells.map(c=>c.map(t=>t.value).join(" ").replace(VISUAL_BIDI,""));
    if(!DATE_MATCH.test(values[header.findIndex(c=>HEADER_CELL.test(c))])) continue;
    data.push(values.map((v,i)=>cells[i].some(t=>t.conf<40) && !HEADER_CELL.test(header[i]) ? "[needs review]" : v));
  }
  if(!header||!data.length) return {text:"",notes};
  notes.push("Image OCR: compare every extracted time and date with the original before using it.");
  return {text:[header,...data].map(row=>row.map(v=>'"'+v.replace(/"/g,'""')+'"').join(",")).join("\n"), notes};
}

function embeddedTable(bytes,page,deadline) {
  const raw=cmd("pdftotext",["-f",String(page),"-l",String(page),"-layout","-enc","UTF-8","-","-"],bytes,deadline).toString("utf8");
  const lines=raw.split("\n").map(s=>s.trim().replace(VISUAL_BIDI,""));
  const h=lines.findIndex(l=>HEADER.test(l));
  if(h<0) return "";
  return [lines[h],...lines.slice(h+1).filter(l=>DATE_MATCH.test(l.split(/ {2,}|\s*\|/)[0]))].join("\n");
}

function parsePage(text,format,clock24) {
  try {return parseLocalTimetable(text,{format,clock24});}
  catch {return null;}
}

export function extractLocalTimetable(input,{language="ara+eng",clock24=false}={}) {
  if (!Buffer.isBuffer(input)||!input.length||input.length>BYTE_MAX) throw new Error("Invalid file size");
  if (!["eng","ara+eng"].includes(language)) throw new Error("Unsupported OCR language configuration");
  const format=sniff(input),deadline=Date.now()+LIMIT_MS;
  const candidates=new Map(),conflicts=new Set(),warnings=[],sources=[];
  let pageCount=1,sourceLength=0;
  if(format==="pdf") {
    const info=cmd("pdfinfo",["-"],input,deadline).toString("utf8"),page=/^Pages:\s*(\d+)\s*$/m.exec(info);
    if(!page||Number(page[1])<1||Number(page[1])>PAGE_MAX||/^Encrypted:\s+yes/im.test(info)) throw new Error("PDF must be unencrypted and contain 1–8 pages");
    pageCount=Number(page[1]);
  }
  for(let page=1;page<=pageCount;page++){
    let result=null,source="",text="",isOcr=false;
    if(format==="pdf") {
      text=embeddedTable(input,page,deadline);
      if(text) result=parsePage(text,"text",clock24);
      if(result?.rows.length && result.warnings.every(w=>w==="Only a partial schedule may have been detected")) source="embedded";
    }
    if(!source) {
      const image=format==="pdf"
        ? cmd("pdftoppm",["-f",String(page),"-l",String(page),"-singlefile","-scale-to","2300","-png","-"],input,deadline)
        : input;
      const ocr=imageTable(image,language,deadline);
      text=ocr.text;
      result=text?parsePage(text,"csv",clock24):null;
      warnings.push(...ocr.notes);
      if(result?.rows.length) {source="ocr"; isOcr=true;}
    }
    if(!result?.rows.length) {warnings.push("Page "+page+": no supported table could be read");continue;}
    sourceLength+=text.length;
    sources.push(source);
    warnings.push(...result.warnings.filter(w=>w!=="Only a partial schedule may have been detected").map(w=>"Page "+page+": "+w));
    for(const row of result.rows) {
      // Even high optical confidence is not proof that a digit was transcribed correctly.
      if(isOcr) row.confidence=Math.min(row.confidence,0.6);
      const old=candidates.get(row.date);
      if(old && Object.keys(row).some(f=>f!=="confidence"&&row[f]!==old[f])) {
        conflicts.add(row.date); candidates.delete(row.date); warnings.push(row.date+": conflict across pages, omitted");
      } else if(!conflicts.has(row.date) && (!old || old.confidence<row.confidence)) candidates.set(row.date,row);
    }
  }
  const rows=[...candidates.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(0,370);
  if(candidates.size>370) warnings.push("Only the first 370 dated rows are included");
  if(rows.length<28) warnings.push("Only a partial schedule may have been detected");
  return {ok:true,rows,warnings:[...new Set(warnings)],sourceLength,extraction:sources};
}
