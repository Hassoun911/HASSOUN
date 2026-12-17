const PRAYERS = ["fajr","dhuhr","asr","maghrib","isha"] as const;
type Prayer = typeof PRAYERS[number];
type Day = Partial<Record<Prayer,string>>;
const pad = (n:number) => String(n).padStart(2,"0");

export function verifiedWallUpcoming(now: Date, today?: Day, tomorrow?: Day) {
  // No official countdown is shown while today's schedule is unverified.
  if(!today) return null;
  for(const [dayOffset,times] of [today,tomorrow].entries()){
    if(!times)continue;
    for(const prayer of PRAYERS){
      const time=/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/.exec(times[prayer]?.trim()??"");
      if(!time||Number(time[1])>23)continue;
      const target=new Date(now.getFullYear(),now.getMonth(),now.getDate()+dayOffset,+time[1],+time[2],+(time[3]??0));
      const seconds=Math.ceil((target.getTime()-now.getTime())/1000);
      if(seconds>0)return {prayer,seconds,tomorrow:dayOffset===1,text:`${pad(Math.floor(seconds/60))}:${pad(seconds%60)}`};
    }
  }
  return null;
}
