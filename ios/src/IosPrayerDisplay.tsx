import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import TabletCountdownCard, { tabletClock12, tabletDisplayBands } from "./TabletCountdownCard";
import { PRAYER_KEYS, type PrayerDay, type PrayerKey } from "./types";

type Next = { prayer: PrayerKey; time: string; secondsRemaining: number; isTomorrow: boolean };
type Props = { locale: "en" | "ar"; mode: "tablet" | "tv"; now: Date; timeZone: string; today?: PrayerDay; next: Next | null; onExit: () => void };
const names: Record<PrayerKey, {en: string; ar: string}> = {
  fajr:{en:"Fajr",ar:"الفجر"}, dhuhr:{en:"Dhuhr",ar:"الظهر"}, asr:{en:"Asr",ar:"العصر"}, maghrib:{en:"Maghrib",ar:"المغرب"}, isha:{en:"Isha",ar:"العشاء"}
};
function prayerClock(value?: string) {
  const m=/^(\d{1,2}):(\d{2})$/.exec(value ?? "");
  return m ? tabletClock12(Number(m[1]),Number(m[2]),0,false) : "–";
}

export default function IosPrayerDisplay({ locale, mode, now, timeZone, today, next, onExit }: Props) {
  const [box, setBox] = useState({width:0,height:0});
  const [settings,setSettings] = useState(false);
  const [seconds,setSeconds] = useState(false);
  const ar = locale === "ar";
  const tr=(en:string,arabic:string)=>ar?arabic:en;
  useEffect(()=>{
    let active=true;
    void AsyncStorage.getItem("hassoun:ios-display-seconds:v1").then(v=>{if(active)setSeconds(v==="true");}).catch(()=>{});
    return ()=>{active=false;};
  },[]);
  const parts=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone,hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(now).map(p=>[p.type,p.value]));
  const clock=tabletClock12(Number(parts.hour),Number(parts.minute),Number(parts.second),seconds).split(":");
  const bands=tabletDisplayBands(box.width,box.height,8);
  const point=Math.max(17,Math.min(bands.clock*.84,box.width/(seconds?4.45:3.13)));
  const urgent=next && next.secondsRemaining>0&&next.secondsRemaining<=600;
  const date=new Intl.DateTimeFormat(ar?"ar-CA":"en-CA",{timeZone,weekday:"long",month:"long",day:"numeric"}).format(now);
  return <SafeAreaView style={styles.safe}>
    <View style={styles.root} onLayout={({nativeEvent:{layout}})=>setBox(old=>old.width===layout.width&&old.height===layout.height?old:{width:layout.width,height:layout.height})}>
      <View style={styles.bar}>
        <Text style={styles.mode}>{mode==="tv"?tr("TV display","عرض التلفزيون"):tr("Tablet display","عرض الجهاز اللوحي")} · {date}</Text>
        <Pressable testID="ios-display-gear" accessibilityRole="button" accessibilityLabel={tr("Display settings","إعدادات العرض")} onPress={()=>setSettings(true)} style={styles.gear}><Text style={styles.gearText}>⚙</Text></Pressable>
      </View>
      {box.height>0?<View style={styles.body}>
        <View testID="ios-display-full-width-clock" style={[styles.clock,{height:bands.clock}]}>{clock.map((digits,i)=><View key={i} style={styles.digitGroup}>{i>0?<Text style={[styles.digits,{fontSize:point*.74}]}>:</Text>:null}<Text adjustsFontSizeToFit numberOfLines={1} style={[styles.digits,{fontSize:point}]}>{digits}</Text></View>)}</View>
        <View style={styles.hero}>
          {urgent&&next?<TabletCountdownCard locale={locale} seconds={next.secondsRemaining} arabic={names[next.prayer].ar} english={names[next.prayer].en} gold="#f5d382" ink="#fffaf0" size={Math.max(.44,Math.min(1.65,bands.hero/265))}/>:next?<View style={styles.next}>
            <Text style={styles.eyebrow}>{tr("Next prayer","الصلاة القادمة")}</Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.nextTitle,{fontSize:Math.max(20,Math.min(74,bands.hero*.35))}]}>{names[next.prayer][locale]} · {prayerClock(next.time)}</Text>
            <Text style={styles.eyebrow}>{next.isTomorrow?tr("Tomorrow","غداً"):tr("Today","اليوم")}</Text>
          </View>:<Text style={styles.eyebrow}>{tr("Prayer times unavailable","مواقيت الصلاة غير متاحة")}</Text>}
        </View>
        <View testID="ios-display-five-prayers" style={[styles.strip,{height:bands.strip}]}>{PRAYER_KEYS.map(prayer=>{
          const active=next?.prayer===prayer;
          return <View key={prayer} style={[styles.mini,active&&styles.miniActive]}><Text adjustsFontSizeToFit numberOfLines={1} style={[styles.prayerName,{fontSize:14*bands.miniText}]}>{names[prayer][locale]}</Text><Text adjustsFontSizeToFit numberOfLines={1} style={[styles.prayerTime,{fontSize:22*bands.miniText}]}>{prayerClock(active&&next?.isTomorrow?next.time:today?.[prayer])}</Text>{active&&next?.isTomorrow?<Text numberOfLines={1} style={[styles.prayerName,{fontSize:9*bands.miniText}]}>{tr("Tomorrow","غداً")}</Text>:null}</View>;
        })}</View>
      </View>:null}
    </View>
    <Modal visible={settings} transparent onRequestClose={()=>setSettings(false)} animationType="fade">
      <SafeAreaProvider><SafeAreaView style={styles.overlay}><View style={styles.sheet}>
        <Text style={styles.sheetTitle}>{tr("Display settings","إعدادات العرض")}</Text>
        <View style={styles.option}><Text style={styles.mode}>{tr("Show clock seconds","عرض الثواني")}</Text><Switch value={seconds} onValueChange={v=>{setSeconds(v);void AsyncStorage.setItem("hassoun:ios-display-seconds:v1",String(v)).catch(()=>{});}}/></View>
        <Pressable accessibilityRole="button" testID="ios-display-exit" style={styles.action} onPress={()=>{setSettings(false);onExit();}}><Text style={styles.actionText}>{tr("Exit to app","العودة إلى التطبيق")}</Text></Pressable>
        <Pressable accessibilityRole="button" style={styles.action} onPress={()=>setSettings(false)}><Text style={styles.actionText}>{tr("Done","تم")}</Text></Pressable>
      </View></SafeAreaView></SafeAreaProvider>
    </Modal>
  </SafeAreaView>;
}

const styles=StyleSheet.create({
  safe:{flex:1,backgroundColor:"#0c221d"},root:{flex:1,paddingHorizontal:10,paddingTop:5,paddingBottom:8},
  bar:{height:34,flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:6},
  mode:{color:"#dbece1",fontSize:13,fontWeight:"600",flexShrink:1},
  gear:{width:44,height:34,alignItems:"center",justifyContent:"center",borderRadius:11,backgroundColor:"#224b3d"},
  gearText:{fontSize:23,color:"#f5d382"},
  body:{flex:1,gap:4},clock:{flexDirection:"row",justifyContent:"space-between",width:"100%",alignItems:"center"},
  digitGroup:{flexGrow:1,minWidth:0,flexDirection:"row",justifyContent:"space-evenly",alignItems:"center"},
  digits:{color:"#f5d382",fontWeight:"900",fontVariant:["tabular-nums"],flexShrink:1,textAlign:"center"},
  hero:{flex:1,minHeight:0,overflow:"hidden",borderRadius:18,backgroundColor:"#133b31",justifyContent:"center",alignItems:"center",padding:8},
  next:{width:"100%",alignItems:"center",justifyContent:"center"},
  eyebrow:{color:"#d0e1d8",fontWeight:"800",fontSize:12,textAlign:"center"},
  nextTitle:{color:"#fffaf0",fontWeight:"900",textAlign:"center"},
  strip:{flexDirection:"row",flexShrink:0,gap:4},
  mini:{flex:1,minWidth:0,borderRadius:12,backgroundColor:"#163d32",justifyContent:"center",paddingHorizontal:2,paddingVertical:2,borderWidth:1,borderColor:"#31584a"},
  miniActive:{borderColor:"#f5d382",backgroundColor:"#245343"},
  prayerName:{color:"#dbece1",textAlign:"center",fontWeight:"700"},
  prayerTime:{color:"#fffaf0",textAlign:"center",fontWeight:"900",fontVariant:["tabular-nums"]},
  overlay:{flex:1,backgroundColor:"rgba(0,0,0,.5)",alignItems:"center",justifyContent:"center",padding:12},
  sheet:{width:"100%",maxWidth:420,padding:18,borderRadius:22,backgroundColor:"#133b31",gap:12},
  sheetTitle:{color:"#fffaf0",fontSize:22,fontWeight:"900"},
  option:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:7},
  action:{minHeight:44,borderRadius:12,backgroundColor:"#245343",justifyContent:"center",alignItems:"center"},
  actionText:{color:"#fffaf0",fontWeight:"800"}
});
