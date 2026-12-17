import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, StyleSheet, Text, View } from "react-native";
import { addDateDays, localToDateInZone } from "./time";
import { PRAYER_KEYS, type PrayerTimes } from "./types";

export function tabletClock12(hour: number, minute: number, second: number, showSeconds: boolean) {
  const pad = (value: number) => String(value).padStart(2, "0");
  const base = `${pad(hour % 12 || 12)}:${pad(minute)}`;
  return showSeconds ? `${base}:${pad(second)}` : base;
}

export function nextTabletCountdown(times: PrayerTimes, key: string, now: Date, zone: string) {
  for (const offset of [0, 1]) {
    const dayKey = addDateDays(key, offset);
    for (const prayer of PRAYER_KEYS) {
      const time = times[dayKey]?.[prayer];
      const match = /^(\d{1,2}):(\d{2})$/.exec(time ?? "");
      if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) continue;
      const seconds = Math.ceil((localToDateInZone(dayKey, time, zone).getTime() - now.getTime()) / 1000);
      if (seconds > 0 && seconds <= 600) return { prayer, seconds };
    }
  }
  return null;
}

type Props = { locale: "en" | "ar"; seconds: number; arabic: string; english: string; gold: string; ink: string; size: number; font?: string };

export default function TabletCountdownCard({ locale, seconds, arabic, english, gold, ink, size, font }: Props) {
  const [opacity] = useState(() => new Animated.Value(1));
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let alive = true;
    let changed = false;
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", enabled => { changed = true; setReduceMotion(enabled); });
    void AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (alive && !changed) setReduceMotion(enabled);
    }).catch(() => {});
    return () => { alive = false; sub.remove(); };
  }, []);
  useEffect(() => {
    opacity.setValue(1);
    if (reduceMotion) return;
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 0.76, duration: 850, useNativeDriver: true, isInteraction: false }),
      Animated.timing(opacity, { toValue: 1, duration: 850, useNativeDriver: true, isInteraction: false })
    ]));
    pulse.start();
    return () => { pulse.stop(); opacity.setValue(1); };
  }, [reduceMotion, opacity]);
  const digits = new Intl.NumberFormat(locale === "ar" ? "ar-u-nu-arab" : "en", { minimumIntegerDigits: 2 });
  const timer = [digits.format(Math.floor(seconds / 60)), digits.format(seconds % 60)].join(":");
  return <View testID="tablet-display-final-countdown" style={styles.root}>
    <Text style={[styles.label,{color:gold}]}>{locale === "ar" ? "الصلاة القادمة" : "NEXT PRAYER"}</Text>
    <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.name,{color:gold,fontSize:Math.max(24, size * 0.28)}]}>{arabic}</Text>
    <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.name,{color:ink,fontSize:Math.max(21, size * 0.23)}]}>{english}</Text>
    <Animated.Text testID="tablet-display-final-digits" adjustsFontSizeToFit numberOfLines={1} style={[styles.digits,{opacity,color:ink,fontSize:size,fontFamily:font}]}>{timer}</Animated.Text>
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.progress}>
      {Array.from({length:10},(_,i)=><View key={i} style={styles.segment}><View style={[styles.fill,{backgroundColor:gold,width:`${Math.max(0,Math.min(100, seconds / 60 * 100 - i * 100))}%`}]}/></View>)}
    </View>
  </View>;
}

const styles=StyleSheet.create({
  root:{width:"94%",flex:1,justifyContent:"center",alignItems:"center",gap:5,paddingVertical:9},
  label:{fontSize:14,fontWeight:"900",textAlign:"center",letterSpacing:1},
  name:{width:"100%",fontWeight:"900",textAlign:"center",flexShrink:1},
  digits:{width:"100%",fontWeight:"900",fontVariant:["tabular-nums"],textAlign:"center",writingDirection:"ltr",flexShrink:1},
  progress:{width:"76%",maxWidth:540,flexDirection:"row",direction:"ltr",gap:5,marginTop:6},
  segment:{flex:1,height:7,borderRadius:4,overflow:"hidden",backgroundColor:"rgba(255,255,255,.22)"},
  fill:{height:"100%",borderRadius:4},
});
