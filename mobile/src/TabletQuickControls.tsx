import { useEffect,useRef,useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert, Linking, Pressable, StyleSheet, Switch, Text, View } from "react-native";

const KEY = "hassoun:native-tablet-quick-controls:v1";
type Locale = "en" | "ar";
type QuickTheme = Partial<{showSeconds:boolean;clock24Hour:boolean;showPrayerPeriod:boolean;showAdhan:boolean;pageGradientA:string;pageGradientB:string;pageGradientAngle:number}>;
const COLORS = ["#11aa91","#078f79","#0b5e50","#102c36","#f5f1e7","#efe2cc"];

export function useTabletQuickControls() {
  const [local,setLocal] = useState<QuickTheme>({});
  const current=useRef<QuickTheme>({});
  const edited=useRef(false);
  const queue=useRef(Promise.resolve());
  useEffect(()=>{
    let mounted=true;
    void AsyncStorage.getItem(KEY).then(raw=>{
      if (!mounted || edited.current || !raw) return;
      const saved=JSON.parse(raw);
      if (saved && typeof saved==="object") { current.current=saved;setLocal(saved); }
    }).catch(()=>{});
    return ()=>{mounted=false;};
  },[]);
  function update(patch:QuickTheme) {
    edited.current=true;
    const next={...current.current,...patch};
    current.current=next;
    setLocal(next);
    queue.current=queue.current.then(()=>AsyncStorage.setItem(KEY,JSON.stringify(next))).catch(()=>{});
  }
  return {local,update};
}

export function TabletSettingsGear({ locale, onPress, color }: { locale:Locale; onPress:()=>void; color:string }) {
  return <Pressable testID="tablet-settings-gear" accessibilityRole="button" accessibilityLabel={locale==="ar"?"فتح إعدادات الشاشة":"Open display settings"}
    onPress={onPress} style={[styles.gear,{borderColor:color}]}><Text accessible={false} style={[styles.gearText,{color}]}>⚙</Text></Pressable>;
}

export default function TabletQuickControls({locale,theme,onChange}: {locale:Locale;theme:QuickTheme;onChange:(patch:QuickTheme)=>void}) {
  const t=(en:string,ar:string)=>locale==="ar"?ar:en;
  const choices=[
    {key:"showSeconds" as const,label:t("Show clock seconds","إظهار الثواني"),enabled:theme.showSeconds!==false,onChange:(value:boolean)=>onChange({showSeconds:value})},
    {key:"clock24Hour" as const,label:t("Use 24-hour clock","عرض الساعة بنظام ٢٤ ساعة"),enabled:theme.clock24Hour===true,onChange:(value:boolean)=>onChange({clock24Hour:value})},
    {key:"showPrayerPeriod" as const,label:t("Show prayer AM / PM","إظهار ص / م لأوقات الصلاة"),enabled:theme.showPrayerPeriod!==false,onChange:(value:boolean)=>onChange({showPrayerPeriod:value})},
    {key:"showAdhan" as const,label:t("Show Adhan badge","إظهار شارة الأذان"),enabled:theme.showAdhan!==false,onChange:(value:boolean)=>onChange({showAdhan:value})}
  ];
  const open=(url:string)=>{void Linking.openURL(url).catch(()=>Alert.alert(t("Could not open this display","تعذّر فتح هذه الشاشة")));};
  const angle=Number(theme.pageGradientAngle ?? 160);
  return <View testID="tablet-quick-controls">
    <Text style={styles.title}>{t("QUICK LOCAL CONTROLS","إعدادات الشاشة السريعة")}</Text>
    {choices.map(row=><View key={row.key} style={styles.row}>
      <Text style={styles.label}>{row.label}</Text>
      <Switch testID={`tablet-quick-${row.key}`} accessibilityLabel={row.label} value={row.enabled} onValueChange={row.onChange}/>
    </View>)}
    {(["pageGradientA","pageGradientB"] as const).map((field,index)=><View key={field} style={styles.colorRow}>
      <Text style={styles.label}>{index===0?t("Page color 1","لون الصفحة ١"):t("Page color 2","لون الصفحة ٢")}</Text>
      <View style={styles.swatches}>{COLORS.map(color=><Pressable key={color} accessibilityRole="radio" accessibilityLabel={color} accessibilityState={{checked:theme[field]===color}} onPress={()=>onChange({[field]:color})} style={styles.swatchTarget}>
        <View style={[styles.swatch,{backgroundColor:color,borderColor:theme[field]===color?"#f1d782":"#77a296"}]}/>
      </Pressable>)}</View>
    </View>)}
    <View style={styles.row}><Text style={styles.label}>{t("Gradient direction","اتجاه التدرّج")}</Text>
      <View style={styles.direction}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Rotate gradient backward","تدوير التدرّج للخلف")} style={styles.turn} onPress={()=>onChange({pageGradientAngle:(angle+330)%360})}><Text style={styles.turnText}>‹</Text></Pressable>
        <Text style={styles.label}>{angle}°</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Rotate gradient forward","تدوير التدرّج للأمام")} style={styles.turn} onPress={()=>onChange({pageGradientAngle:(angle+30)%360})}><Text style={styles.turnText}>›</Text></Pressable>
      </View>
    </View>
    <Pressable accessibilityRole="link" onPress={()=>open("https://hassoun.app/")} style={[styles.mode,styles.web]}>
      <Text style={styles.webTitle}>{t("Website Mode","وضع الموقع")}</Text>
      <Text style={styles.webTitle}>{t("Open the main website in your browser","فتح الموقع في المتصفح")}</Text>
    </Pressable>
    <Pressable accessibilityRole="link" onPress={()=>open("https://hassoun.app/masjid-tv/")} style={[styles.mode,styles.tv]}>
      <Text style={styles.tvTitle}>{t("TV Display Mode","وضع شاشة التلفاز")}</Text>
      <Text style={styles.tvTitle}>{t("Open the mosque TV display in your browser","فتح شاشة المسجد في المتصفح")}</Text>
    </Pressable>
  </View>;
}
const styles=StyleSheet.create({
  gear:{position:"absolute",top:8,right:12,width:44,height:44,borderRadius:22,borderWidth:1.5,zIndex:8,alignItems:"center",justifyContent:"center",backgroundColor:"rgba(0,45,35,.22)"},
  gearText:{fontSize:22,fontWeight:"800"},
  title:{color:"#f0c86a",fontSize:11,letterSpacing:1.2,fontWeight:"900",marginTop:18,marginBottom:3},
  row:{minHeight:44,flexDirection:"row",alignItems:"center",gap:8,borderBottomWidth:1,borderBottomColor:"#3d665d"},
  label:{color:"#fff",fontSize:13,flexShrink:1},
  colorRow:{paddingTop:9},
  swatches:{flexDirection:"row",flexWrap:"wrap"},
  swatchTarget:{width:44,height:44,alignItems:"center",justifyContent:"center"},
  swatch:{width:31,height:24,borderRadius:5,borderWidth:2},
  direction:{marginLeft:"auto",flexDirection:"row",alignItems:"center",gap:6},
  turn:{height:44,width:44,alignItems:"center",justifyContent:"center"},
  turnText:{color:"#f0c86a",fontSize:24},
  mode:{borderRadius:12,padding:11,marginTop:8,gap:3},
  web:{backgroundColor:"#f4d17b"},
  tv:{backgroundColor:"#2563b8"},
  webTitle:{color:"#173e35",fontWeight:"700"},
  tvTitle:{color:"#fff",fontWeight:"700"}
});
