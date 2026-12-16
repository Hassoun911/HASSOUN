import { parseLocalTimetable as parse } from "./local-timetable.mjs";
function eq(actual, expected) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(JSON.stringify({actual,expected}));
  }
}
{
  const x = "Date,Fajr Adhan,Fajr Iqama,Dhuhr,Asr,Maghrib,Isha,Sunrise\r\n2026-01-04,6:22 AM,6:45 a.m.,12:26 PM,3:17 PM,5:10 PM,6:30 PM,\"7:30 AM, ignore\"";
  eq(parse(x),{ok:true,rows:[{date:"2026-01-04",fajr:"6:22 AM",fajrIqama:"6:45 AM",dhuhr:"12:26 PM",dhuhrIqama:"",asr:"3:17 PM",asrIqama:"",maghrib:"5:10 PM",maghribIqama:"",isha:"6:30 PM",ishaIqama:"",confidence:1}],warnings:["Only a partial schedule may have been detected"],sourceLength:x.length});
}
{
  const p=parse("إقامة العشاء\tالتاريخ\tأذان الفجر\tالظهر\tالعصر\n۷:۳۵ م\t٢٠٢٨/٠٢/٢٩\t٦:٢٢ ص\t١٢:٠٠ م\t١٥:٢٠");
  eq(p.rows[0],{date:"2028-02-29",fajr:"6:22 AM",fajrIqama:"",dhuhr:"12:00 PM",dhuhrIqama:"",asr:"3:20 PM",asrIqama:"",maghrib:"",maghribIqama:"",isha:"",ishaIqama:"7:35 PM",confidence:1});
}
{
  const p=parse(JSON.stringify([{date:"2026-02-29",fajr:"6:22 AM"},{date:"2026-03-01",fajr:"07:20",asr:"99:50 PM",isha:"12:00 AM",fajrIqama:"—"}]));
  eq(p.rows.map(r=>[r.date,r.fajr,r.asr,r.isha,r.confidence]),[["2026-03-01","","","12:00 AM",0.5]]);
  eq(p.warnings.slice(0,2),["Skipped invalid date in record 1","2026-03-01: review fajr, asr"]);
}
{
  const p=parse("Date | Fajr | Asr\n2026-02-28 | 07:20 | 15:05",{clock24:true});
  eq(p.rows.map(r=>[r.fajr,r.asr]),[["7:20 AM","3:05 PM"]]);
}
{
  const p=parse("Date,Fajr,Isha\n2026-03-01,7:20 AM,7:35 PM\n2026-03-01,7:21 AM,7:35 PM\n2026-03-01,7:20 AM,7:35 PM\n2026-03-03,7:20 AM\n2026-03-04,7:20 AM,7:35 PM");
  eq(p.rows.map(r=>r.date),["2026-03-04"]);
  eq(p.warnings.includes("2026-03-01: conflicting rows, omitted"),true);
  eq(p.warnings.includes("Skipped misaligned data row 4"),true);
}
{
  for(const x of ["Date,Fajr,Fajr Adhan\n2026-03-01,7:20 AM,7:30 AM", "Date,Fajr\n2026-03-01,\"7:20 AM"]) {
    let failed=false; try { parse(x); } catch { failed=true; } eq(failed,true);
  }
}
console.log("Six local timetable golden scenarios passed");
