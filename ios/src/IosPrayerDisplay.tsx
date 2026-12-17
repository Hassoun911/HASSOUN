import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import TabletCountdownCard, { tabletClock12, tabletDisplayBands } from "./TabletCountdownCard";
import { PRAYER_KEYS, type PrayerDay, type PrayerKey } from "./types";

type Next = { prayer: PrayerKey; time: string; secondsRemaining: number; isTomorrow: boolean };
type Props = { locale: "en" | "ar"; mode: "tablet" | "tv"; now: Date; timeZone: string; today?: PrayerDay; next: Next | null; onExit: () => void };
const names: Record<PrayerKey, {en: string; ar: string}> = {
  fajr:{en:"Fajr",ar:"الفجر"}, dhuhr:{en:"Dhuhr",ar:"الظهر"}, asr:{en:"Asr",ar:"العصر"}, maghrib:{en:"Maghrib",ar:"المغرب"}, isha:{en:"Isha",ar:"العشاء"}
};
type DisplayPreferences = { seconds: boolean; prayerPeriod: boolean; countdown: boolean; theme: "emerald" | "midnight" };
const DEFAULT_DISPLAY_PREFS: DisplayPreferences = { seconds:false, prayerPeriod:false, countdown:true, theme:"emerald" };
const DISPLAY_PREFS_KEY = "hassoun:ios-display-preferences:v2";
let pendingDisplaySave = Promise.resolve();
function prayerClock(value: string | undefined, locale: Props["locale"], showPeriod: boolean) {
  const m=/^(\d{1,2}):(\d{2})$/.exec(value ?? "");
  if (!m) return "–";
  const hour = Number(m[1]);
  const time = tabletClock12(hour,Number(m[2]),0,false);
  return showPeriod ? time + (locale === "ar" ? (hour>=12?" م":" ص") : (hour>=12?" PM":" AM")) : time;
}

export default function IosPrayerDisplay({ locale, mode, now, timeZone, today, next, onExit }: Props) {
  const [box, setBox] = useState({width:0,height:0});
  const [settings,setSettings] = useState(false);
  const [prefs,setPrefs] = useState(DEFAULT_DISPLAY_PREFS);
  const prefsRef = useRef(DEFAULT_DISPLAY_PREFS);
  const touched = useRef(false);
  const ar = locale === "ar";
  const tr=(en:string,arabic:string)=>ar?arabic:en;
  useEffect(()=>{
    let active=true;
    void pendingDisplaySave.then(async () => {
      const saved = await AsyncStorage.getItem(DISPLAY_PREFS_KEY);
      const oldSeconds = saved ? null : await AsyncStorage.getItem("hassoun:ios-display-seconds:v1");
      if (!active || touched.current) return;
      const parsed = saved ? JSON.parse(saved) as Partial<DisplayPreferences> : {};
      const next: DisplayPreferences = {
        seconds: typeof parsed.seconds === "boolean" ? parsed.seconds : oldSeconds === "true",
        prayerPeriod: parsed.prayerPeriod === true,
        countdown: parsed.countdown !== false,
        theme: parsed.theme === "midnight" ? "midnight" : "emerald"
      };
      prefsRef.current = next;
      setPrefs(next);
    }).catch(()=>{});
    return ()=>{active=false;};
  },[]);
  function updatePref(patch: Partial<DisplayPreferences>) {
    touched.current = true;
    const next = { ...prefsRef.current, ...patch };
    prefsRef.current = next;
    setPrefs(next);
    pendingDisplaySave = pendingDisplaySave.then(() => AsyncStorage.setItem(DISPLAY_PREFS_KEY, JSON.stringify(next))).catch(()=>{});
  }
  const open = (url: string) => { void Linking.openURL(url).catch(() => Alert.alert(tr("Could not open this display", "تعذّر فتح هذه الشاشة"))); };
  const tv = mode === "tv";
  const midnight = prefs.theme === "midnight";
  const parts=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone,hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(now).map(p=>[p.type,p.value]));
  const clock=tabletClock12(Number(parts.hour),Number(parts.minute),Number(parts.second),prefs.seconds).split(":");
  const bands=tabletDisplayBands(box.width,box.height,18);
  const clockWidth = tv ? box.width * .56 : box.width;
  const clockHeight = tv ? bands.hero + bands.clock : bands.clock;
  const point=Math.max(17,Math.min(clockHeight*.84,clockWidth/(prefs.seconds?4.45:3.13)));
  const urgent=next && next.secondsRemaining>0&&next.secondsRemaining<=600;
  const date=new Intl.DateTimeFormat(ar?"ar-CA":"en-CA",{timeZone,weekday:"long",month:"long",day:"numeric"}).format(now);
  return <SafeAreaView style={[styles.safe,midnight&&styles.midnightSafe]}>
    <StatusBar hidden />
    <View style={styles.root} onLayout={({nativeEvent:{layout}})=>setBox(old=>old.width===layout.width&&old.height===layout.height?old:{width:layout.width,height:layout.height})}>
      <View style={styles.bar}>
        <Text style={styles.mode}>{mode==="tv"?tr("TV display","عرض التلفزيون"):tr("Tablet display","عرض الجهاز اللوحي")} · {date}</Text>
        <Pressable testID="ios-display-gear" accessibilityRole="button" accessibilityLabel={tr("Display settings","إعدادات العرض")} onPress={()=>setSettings(true)} style={styles.gear}><Text style={styles.gearText}>⚙</Text></Pressable>
      </View>
      {box.height>0?<View style={styles.body}>
        <View style={[styles.upper,tv&&styles.upperTv,{height:bands.clock + bands.hero}]}>
        <View testID="ios-display-full-width-clock" style={[styles.clock,tv&&styles.tvClock,{height:tv ? "100%" : bands.clock}]}>{clock.map((digits,i)=><View key={i} style={styles.digitGroup}>{i>0?<Text style={[styles.digits,{fontSize:point*.74}]}>:</Text>:null}<Text adjustsFontSizeToFit numberOfLines={1} style={[styles.digits,{fontSize:point}]}>{digits}</Text></View>)}</View>
        <View style={[styles.hero,midnight&&styles.midnightPanel]}>
          {urgent&&next&&prefs.countdown?<TabletCountdownCard locale={locale} seconds={next.secondsRemaining} arabic={names[next.prayer].ar} english={names[next.prayer].en} gold="#f5d382" ink="#fffaf0" size={Math.max(25,Math.min(box.width * (tv ? .15 : .24),(tv ? clockHeight : bands.hero) * .37))}/>:next?<View style={styles.next}>
            <Text style={styles.eyebrow}>{tr("Next prayer","الصلاة القادمة")}</Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.nextTitle,{fontSize:Math.max(20,Math.min(74,(tv ? clockHeight : bands.hero)*.35))}]}>{names[next.prayer][locale]} · {prayerClock(next.time,locale,prefs.prayerPeriod)}</Text>
            <Text style={styles.eyebrow}>{next.isTomorrow?tr("Tomorrow","غداً"):tr("Today","اليوم")}</Text>
          </View>:<Text style={styles.eyebrow}>{tr("Prayer times unavailable","مواقيت الصلاة غير متاحة")}</Text>}
        </View>
        </View>
        <View testID="ios-display-five-prayers" style={[styles.strip,{height:bands.strip}]}>{PRAYER_KEYS.map(prayer=>{
          const active=next?.prayer===prayer;
          return <View key={prayer} style={[styles.mini,midnight&&styles.midnightPanel,active&&styles.miniActive]}><Text adjustsFontSizeToFit numberOfLines={1} style={[styles.prayerName,{fontSize:14*bands.miniText}]}>{names[prayer][locale]}</Text><Text adjustsFontSizeToFit numberOfLines={1} style={[styles.prayerTime,{fontSize:22*bands.miniText}]}>{prayerClock(active&&next?.isTomorrow?next.time:today?.[prayer],locale,prefs.prayerPeriod)}</Text>{active&&next?.isTomorrow?<Text numberOfLines={1} style={[styles.prayerName,{fontSize:9*bands.miniText}]}>{tr("Tomorrow","غداً")}</Text>:null}</View>;
        })}</View>
      </View>:null}
    </View>
    <Modal visible={settings} transparent onRequestClose={()=>setSettings(false)} animationType="fade">
      <SafeAreaProvider><SafeAreaView style={styles.overlay}><View style={styles.sheet}>
        <ScrollView contentContainerStyle={styles.options} keyboardShouldPersistTaps="handled">
          <Text style={styles.sheetTitle}>{tr("Display settings","إعدادات العرض")}</Text>
          {([
            ["seconds",tr("Show clock seconds","إظهار الثواني")],
            ["prayerPeriod",tr("Show prayer AM / PM","إظهار ص / م لأوقات الصلاة")],
            ["countdown",tr("Show final countdown","إظهار العد التنازلي الأخير")]
          ] as const).map(([key,label])=><View key={key} style={styles.option}>
            <Text style={styles.mode}>{label}</Text><Switch accessibilityLabel={label} value={prefs[key]} onValueChange={v=>updatePref({[key]:v})}/>
          </View>)}
          <Text style={styles.mode}>{tr("Display theme","ألوان الشاشة")}</Text>
          <View style={styles.themes}>{(["emerald","midnight"] as const).map(theme=><Pressable key={theme}
            testID={`ios-display-theme-${theme}`} accessibilityRole="radio" accessibilityState={{checked:prefs.theme===theme}}
            style={[styles.action,styles.themeAction,prefs.theme===theme&&styles.themeSelected]} onPress={()=>updatePref({ theme })}>
              <Text style={styles.actionText}>{theme==="emerald"?tr("Emerald","أخضر زمردي"):tr("Midnight","أزرق ليلي")}</Text>
          </Pressable>)}</View>
          <Pressable accessibilityRole="link" style={styles.action} onPress={()=>open("https://hassoun.app/")}><Text style={styles.actionText}>{tr("Open Website Mode","فتح وضع الموقع")}</Text></Pressable>
          <Pressable accessibilityRole="link" style={styles.action} onPress={()=>open("https://hassoun.app/masjid-tv/")}><Text style={styles.actionText}>{tr("Open TV display in browser","فتح شاشة التلفزيون في المتصفح")}</Text></Pressable>
        </ScrollView>
        <Pressable accessibilityRole="button" testID="ios-display-exit" style={styles.action} onPress={()=>{setSettings(false);onExit();}}><Text style={styles.actionText}>{tr("Exit to app","العودة إلى التطبيق")}</Text></Pressable>
        <Pressable accessibilityRole="button" style={styles.action} onPress={()=>setSettings(false)}><Text style={styles.actionText}>{tr("Done","تم")}</Text></Pressable>
      </View></SafeAreaView></SafeAreaProvider>
    </Modal>
  </SafeAreaView>;
}

const styles=StyleSheet.create({
  safe:{flex:1,backgroundColor:"#0c221d"},root:{flex:1,paddingHorizontal:10,paddingTop:5,paddingBottom:8},
  bar:{height:44,flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:6},
  mode:{color:"#dbece1",fontSize:13,fontWeight:"600",flexShrink:1},
  gear:{width:44,height:44,alignItems:"center",justifyContent:"center",borderRadius:11,backgroundColor:"#224b3d"},
  gearText:{fontSize:23,color:"#f5d382"},
  body:{flex:1,gap:4},upper:{flexDirection:"column",gap:4},upperTv:{flexDirection:"row",alignItems:"center",gap:8},tvClock:{width:"56%"},
  clock:{flexDirection:"row",justifyContent:"space-between",width:"100%",alignItems:"center"},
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
  sheet:{width:"100%",maxHeight:"96%",maxWidth:460,padding:16,borderRadius:22,backgroundColor:"#133b31",gap:8},
  options:{gap:8,paddingBottom:6},
  themes:{flexDirection:"row",gap:8},themeAction:{flex:1,paddingHorizontal:4},themeSelected:{borderWidth:2,borderColor:"#f5d382"},
  midnightSafe:{backgroundColor:"#121f34"},midnightPanel:{backgroundColor:"#243959",borderColor:"#56698c"},
  sheetTitle:{color:"#fffaf0",fontSize:22,fontWeight:"900"},
  option:{minHeight:44,flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:7},
  action:{minHeight:44,borderRadius:12,backgroundColor:"#245343",justifyContent:"center",alignItems:"center"},
  actionText:{color:"#fffaf0",fontWeight:"800"}
});
