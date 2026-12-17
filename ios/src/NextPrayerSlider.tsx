import { useLayoutEffect, useRef, useState } from "react";
import {
  Animated, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
  type NativeScrollEvent, type NativeSyntheticEvent
} from "react-native";

type Props = {
  locale: "en" | "ar";
  arabicName: string;
  englishName: string;
  prayerTime: string;
  dayLabel?: string;
  secondsRemaining: number;
  urgentBorder?: Animated.AnimatedInterpolation<string>;
};

const layouts = [
  { en: "Split countdown", ar: "العداد بجانب الصلاة" },
  { en: "Full-width countdown", ar: "العداد بعرض البطاقة" },
  { en: "Three timer tiles", ar: "ثلاث خانات للعداد" }
] as const;

export function NextPrayerSlider({ locale, arabicName, englishName, prayerTime, dayLabel, secondsRemaining, urgentBorder }: Props) {
  const ar = locale === "ar";
  const { fontScale } = useWindowDimensions();
  const pager = useRef<ScrollView>(null);
  const active = useRef(0);
  const [page, setPage] = useState(0);
  const [width, setWidth] = useState(0);
  const side = width >= 500 ? 20 : width >= 360 ? 15 : 11;
  const boxWidth = Math.max(128, Math.min(330, Math.round((width || 330) * .47)));
  // Font sizes follow the measured card, not the device; tabular digits don't jump every second.
  const splitSize = Math.min(53, Math.max(19, Math.round((boxWidth - 14) / 4.65)));
  const fullSize = Math.min(76, Math.max(28, Math.round(((width || 330) - 2 * side) / 5.6)));
  const tileSize = Math.min(54, Math.max(26, Math.round(((width || 330) - 2 * side) / 8.2)));
  const height = Math.round(Math.max(157, Math.min(228, (width || 330) * .42)) +
    Math.max(0, fontScale - 1) * 80 + (dayLabel ? 14 : 0));
  const remaining = Math.max(0, Math.ceil(secondsRemaining));
  const numbers = [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60].map(value => String(value).padStart(2, "0"));
  const units = ar ? ["س", "د", "ث"] : ["HRS", "MIN", "SEC"];

  useLayoutEffect(() => {
    if (width > 0) pager.current?.scrollTo({ x: width * active.current, animated: false });
  }, [width]);

  function syncPage(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (width <= 0) return;
    const next = Math.max(0, Math.min(layouts.length - 1, Math.round(event.nativeEvent.contentOffset.x / width)));
    if (next !== active.current) {
      active.current = next;
      setPage(next);
    }
  }

  function select(index: number) {
    active.current = index;
    setPage(index);
    pager.current?.scrollTo({ x: width * index, animated: false });
  }

  function timeLeft(layout: number) {
    const split = layout === 0;
    const tiles = layout === 2;
    const size = split ? splitSize : tiles ? tileSize : fullSize;
    return (
      <View style={split ? [styles.inset, { width: boxWidth }] : styles.fullTimer}>
        {tiles ? null : <Text style={[styles.timerHeading, split && { fontSize: Math.min(18, Math.max(11, size * .44)) }]}>
          {ar ? "الوقت المتبقي" : "TIME LEFT"}
        </Text>}
        <View style={[styles.numbers, tiles && styles.tiles]}>
          {numbers.map((value, index) => (
            <View key={units[index]} style={styles.unitWrap}>
              {!tiles && index > 0 ? <Text allowFontScaling={false} style={[styles.separator, { fontSize: size * .73 }]}>:</Text> : null}
              <View style={[styles.unit, tiles && styles.tile]}>
                <Text adjustsFontSizeToFit minimumFontScale={.72} numberOfLines={1} style={[styles.number, tiles && styles.tileNumber, { fontSize: size }]}>{value}</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.75} style={[styles.unitLabel, tiles && styles.tileLabel, { fontSize: Math.min(16, Math.max(9, size * .34)) }]}>{units[index]}</Text>
              </View>
            </View>
          ))}
        </View>
        {tiles ? <Text style={styles.tileHeading}>{ar ? "الوقت المتبقي" : "TIME LEFT"}</Text> : null}
      </View>
    );
  }

  function card(index: number) {
    const split = index === 0;
    return (
      <Animated.View testID={`home-next-prayer-layout-${index + 1}`} style={[
        styles.card, split ? styles.split : styles.stacked, { height, paddingHorizontal: side },
        urgentBorder && { borderColor: urgentBorder, borderWidth: 2 }
      ]}>
        <View style={[styles.copy, !split && styles.topRow]}>
          <View style={styles.nameBlock}>
            <Text style={styles.eyebrow}>{ar ? "الصلاة القادمة" : "NEXT PRAYER"}</Text>
            <View style={styles.names}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.72} style={[styles.arabicName, !split && styles.fullName]}>{arabicName}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.72} style={styles.englishName}>{englishName}</Text>
            </View>
          </View>
          <View style={!split && styles.timeBlock}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.68} style={[styles.prayerTime, !split && styles.compactTime]}>{prayerTime}</Text>
            {dayLabel ? <Text numberOfLines={1} style={styles.dayLabel}>{dayLabel}</Text> : null}
          </View>
        </View>
        {timeLeft(index)}
      </Animated.View>
    );
  }

  return (
    <View testID="home-next-prayer-hero" style={styles.wrap}>
      <View onLayout={event => setWidth(Math.floor(event.nativeEvent.layout.width))} style={styles.viewport}>
        {width <= 0 ? card(0) : (
          <ScrollView ref={pager} testID="home-next-prayer-slider" horizontal pagingEnabled directionalLockEnabled
            showsHorizontalScrollIndicator={false} bounces={false} overScrollMode="never"
            style={[styles.ltr, ar && styles.mirror]} onScroll={syncPage} scrollEventThrottle={32} onMomentumScrollEnd={syncPage}>
            {layouts.map((layout, index) => (
              <View key={layout.en} style={[{ width }, ar && styles.mirror]}
                accessibilityElementsHidden={page !== index}
                importantForAccessibility={page === index ? "auto" : "no-hide-descendants"}>
                {card(index)}
              </View>
            ))}
          </ScrollView>
        )}
      </View>
      <View style={[styles.dots, { direction: ar ? "rtl" : "ltr" }]}>
        {layouts.map((item, index) => (
          <Pressable testID={`home-next-prayer-dot-${index + 1}`} key={item.en} onPress={() => select(index)} disabled={width <= 0}
            accessibilityRole="button" accessibilityLabel={item[locale]} accessibilityState={{ selected: index === page }}
            style={styles.dotTarget}>
            <View style={[styles.dot, index === page && styles.dotActive]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 14 },
  viewport: { overflow: "hidden", borderRadius: 28 },
  ltr: { direction: "ltr" },
  mirror: { transform: [{ scaleX: -1 }] },
  card: { backgroundColor: "#075742", borderColor: "#b99a4f", borderWidth: 1, borderRadius: 28, paddingVertical: 12, overflow: "hidden", direction: "ltr" },
  split: { flexDirection: "row", alignItems: "stretch", gap: 9 },
  stacked: { justifyContent: "space-between" },
  copy: { flex: 1, minWidth: 0, justifyContent: "space-evenly" },
  topRow: { flex: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 9, paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: "#548774" },
  timeBlock: { flexShrink: 1, minWidth: 0, maxWidth: "49%" },
  nameBlock: { minWidth: 0, flexShrink: 1 },
  eyebrow: { color: "#f3da93", fontWeight: "900", fontSize: 11 },
  names: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", gap: 5 },
  arabicName: { color: "#fffdf4", fontWeight: "900", fontSize: 29, flexShrink: 1 },
  fullName: { fontSize: 23 },
  englishName: { color: "#f3da93", fontWeight: "800", fontSize: 13, flexShrink: 1 },
  prayerTime: { color: "#fffdf4", fontSize: 27, fontWeight: "900" },
  compactTime: { fontSize: 22 },
  dayLabel: { color: "#f6dda3", fontWeight: "700", fontSize: 11 },
  inset: { borderRadius: 20, borderWidth: 1, borderColor: "#527c66", backgroundColor: "#064838", paddingHorizontal: 6, paddingVertical: 9, justifyContent: "center", gap: 5 },
  fullTimer: { flex: 1, minHeight: 0, justifyContent: "center", paddingTop: 3 },
  timerHeading: { color: "#f3da93", fontWeight: "900", fontSize: 11, textAlign: "center" },
  tileHeading: { color: "#f3da93", fontWeight: "900", fontSize: 10, textAlign: "center", marginTop: 3 },
  numbers: { direction: "ltr", flexDirection: "row", alignItems: "center", justifyContent: "center" },
  tiles: { gap: 6 },
  unitWrap: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "flex-start" },
  unit: { flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center" },
  tile: { backgroundColor: "#f7ecd2", borderRadius: 12, paddingVertical: 3 },
  number: { fontVariant: ["tabular-nums"], fontWeight: "900", color: "#fffdf4", includeFontPadding: false },
  tileNumber: { color: "#164437" },
  unitLabel: { fontWeight: "900", color: "#d5e9df", includeFontPadding: false },
  tileLabel: { color: "#36574b" },
  separator: { color: "#f3da93", fontWeight: "900", includeFontPadding: false, marginTop: 1 },
  dots: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  dotTarget: { width: 44, height: 26, alignItems: "center", justifyContent: "center" },
  dot: { width: 6, height: 6, borderRadius: 4, backgroundColor: "#a0b6aa" },
  dotActive: { width: 15, backgroundColor: "#075742" }
});
