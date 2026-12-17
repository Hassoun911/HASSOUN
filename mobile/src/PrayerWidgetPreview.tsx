import { View, Text, Image, StyleSheet, useWindowDimensions } from "react-native";
import type { ImageSourcePropType } from "react-native";
import type { HassounWidgetPreferences } from "../modules/hassoun-widget";
import { WINDSOR_TIME_ZONE } from "./config";
import { PRAYER_KEYS, type PrayerDay, type PrayerKey } from "./types";

export type WidgetPreviewSchedule = {
  now: Date;
  next: { prayer: PrayerKey; time: string; secondsRemaining: number; isTomorrow: boolean } | null;
  day?: PrayerDay;
  following?: { prayer: PrayerKey; time: string };
};

const names: Record<PrayerKey, { en: string; ar: string }> = {
  fajr: { en: "Fajr", ar: "الفجر" }, dhuhr: { en: "Dhuhr", ar: "الظهر" },
  asr: { en: "Asr", ar: "العصر" }, maghrib: { en: "Maghrib", ar: "المغرب" },
  isha: { en: "Isha", ar: "العشاء" }
};
const SIZES = { full: [360, 200], vertical: [190, 300], square: [220, 180], slim: [360, 85] } as const;
type Shape = keyof typeof SIZES;
type Theme = { bg: string; fg: string; muted: string; accent: string; border: string };
type Props = { preferences: HassounWidgetPreferences; theme: Theme; logo: ImageSourcePropType; schedule?: WidgetPreviewSchedule; lockScreen?: boolean };

export function widgetPreviewShape(requested: HassounWidgetPreferences["layout"], width: number, height: number): Shape {
  if (requested === "slim" || requested === "compact" || requested === "next" || width < 155 || height < 115) return "slim";
  if (height >= (width < 180 ? 245 : 215) && (requested === "vertical" || height >= width * 1.35)) return "vertical";
  if (width >= 300 && height >= 165) return "full";
  if (width < 200) return "slim";
  return "square";
}

export function widgetPreviewClock(time: string | undefined, locale: "en" | "ar", includePeriod = true) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time || "");
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return "–";
  const hour = Number(match[1]);
  const main = `${hour % 12 || 12}:${match[2]}`;
  if (!includePeriod) return main;
  return locale === "ar" ? `${main} ${hour < 12 ? "ص" : "م"}` : `${main} ${hour < 12 ? "a.m." : "p.m."}`;
}

export function widgetPreviewCountdown(seconds: number) {
  const sec = Math.max(0, Math.ceil(seconds));
  const two = (n: number) => String(n).padStart(2, "0");
  const minutes = Math.floor(sec / 60);
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}:${two(minutes % 60)}:${two(sec % 60)}`
    : `${two(minutes)}:${two(sec % 60)}`;
}

function dateLabel(date: Date | undefined, ar: boolean, hijri: boolean, short: boolean) {
  if (!date || !Number.isFinite(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(ar ? "ar-CA" : "en-CA", {
      calendar: hijri ? "islamic-umalqura" : "gregory", timeZone: WINDSOR_TIME_ZONE,
      weekday: hijri || short ? undefined : "short", month: "short", day: "numeric", year: hijri && !short ? "numeric" : undefined,
    }).format(date);
  } catch { return ""; }
}

// Keep numbers and their AM/PM suffix together in both reading directions.
const isolateTime = (time: string) => `\u2066${time}\u2069`;

export default function PrayerWidgetPreview({ preferences: p, theme, logo, schedule, lockScreen = false }: Props) {
  const { width: screenWidth, fontScale } = useWindowDimensions();
  const ar = p.locale === "ar";
  const t = (en: string, a: string) => ar ? a : en;
  const selected = p.layout === "compact" || p.layout === "next" ? "slim" : p.layout;
  const [exampleWidth, exampleHeight] = SIZES[selected];
  const width = Math.min(exampleWidth, Math.max(1, screenWidth - 42));
  const height = exampleHeight;
  const effectiveWidth = Math.floor(width / Math.max(1, fontScale));
  const effectiveHeight = Math.floor(height / Math.max(1, fontScale));
  const shape = widgetPreviewShape(selected, effectiveWidth, effectiveHeight);
  const compact = shape === "slim" || lockScreen;
  const tall = shape === "vertical" && !lockScreen;
  const inlineTimer = shape === "full" || (compact && effectiveWidth >= 265);
  const canList = lockScreen || (shape === "full" && effectiveHeight >= 180) || (tall && effectiveHeight >= 230);
  const next = schedule?.next;
  const nextTime = next && widgetPreviewClock(next.time, p.locale);
  const meaningful = next && nextTime !== "–" ? next : null;
  const nextName = meaningful ? names[meaningful.prayer][p.locale] : t("Open Hassoun to sync prayer times", "افتح Hassoun لمزامنة مواقيت الصلاة");
  const alternateName = meaningful ? names[meaningful.prayer][ar ? "en" : "ar"] : "";
  const showCount = Boolean(meaningful && p.showCountdown);
  const countStyle = p.countdownStyle === "circle" && !lockScreen ? "pill" : p.countdownStyle;
  const high = meaningful && p.highlightNext;
  const focus = p.focus === "next" ? 2 : p.focus === "balanced" ? 0 : -2;
  const scale = { small: 0, medium: 2, large: 4, xlarge: 6 }[p.timeSize];
  const heroSize = compact ? 14 : tall ? (effectiveWidth < 180 ? 17 : effectiveWidth < 215 ? 20 : 24) : shape === "full" ? 23 : 18;
  const timeSize = Math.min(heroSize + scale + focus, effectiveWidth < 180 ? 17 : effectiveWidth < 215 ? 20 : 29);
  const nameSize = Math.min(heroSize + scale + focus, effectiveWidth < 180 ? 17 : effectiveWidth < 215 ? 20 : 30);
  const canShowDates = lockScreen || (!compact && (shape !== "square" || effectiveHeight >= 155));
  const shortDate = !lockScreen || effectiveWidth < 280;
  const g = canShowDates && p.showGregorian ? dateLabel(schedule?.now, ar, false, shortDate) : "";
  const h = canShowDates && p.showHijri ? dateLabel(schedule?.now, ar, true, shortDate) : "";
  const location = canShowDates && p.showLocation ? t("Windsor, Canada", "وندسور، كندا") : "";
  const dates = [g, h].filter(Boolean);
  const showBrand = lockScreen || (!compact && effectiveWidth >= 155 && effectiveHeight >= 145);
  const fg = lockScreen ? "white" : theme.fg;
  const muted = lockScreen ? "#e7ecf0" : theme.muted;
  const accent = lockScreen ? "#f4df9f" : theme.accent;
  const direction = ar ? styles.rtl : undefined;
  const textDirection = ar ? styles.textRtl : styles.textLtr;
  const heroTimeText = meaningful ? widgetPreviewClock(meaningful.time, p.locale, false) : "";
  const heroPeriod = meaningful && nextTime ? nextTime.slice(heroTimeText.length).trim() : "";
  const countdown = showCount && meaningful ? (
    <View style={[
      styles.count, countStyle === "circle" ? styles.circle : undefined,
      countStyle === "pill" ? styles.pill : undefined,
      countStyle !== "minimal" && { borderWidth: 1, borderColor: accent, backgroundColor: `${accent}20` }
    ]}>
      <Text style={[styles.countText, { color: fg }]}>{isolateTime(widgetPreviewCountdown(meaningful.secondsRemaining))}</Text>
      <Text style={[styles.countLabel, { color: accent }]}>{t("LEFT", "متبقي")}</Text>
    </View>
  ) : null;
  return (
    <View style={styles.stage}>
      <View style={[
        styles.card,
        { width: lockScreen ? "100%" : width, minHeight: lockScreen ? 0 : height, backgroundColor: lockScreen ? "#526372" : theme.bg, borderColor: theme.border },
        compact && styles.compact, high && { borderColor: theme.accent }
      ]}>
        {showBrand || dates.length ? <View style={[styles.header, direction]}>
          {showBrand ? <View style={[styles.brandGroup, direction]}>
            {p.showLogo ? <Image accessibilityIgnoresInvertColors source={logo} style={compact ? styles.smallLogo : styles.logo} resizeMode="contain" /> : null}
            <View style={styles.brandCopy}>
              <Text numberOfLines={1} style={[styles.brand, textDirection, { color: fg }]}>HASSOUN</Text>
              {location && effectiveWidth >= 280 ? <Text numberOfLines={1} style={[styles.date, textDirection, { color: muted }]}>{location}</Text> : null}
            </View>
          </View> : null}
          {dates.length ? <View style={styles.dates}>{dates.map((value, i) => (
            <Text key={i} numberOfLines={1} style={[styles.date, ar ? styles.endAr : styles.endEn, { color: muted }]}>{value}</Text>
          ))}</View> : null}
        </View> : null}
        <View style={[
          styles.hero, { borderColor: theme.border, backgroundColor: `${accent}12` },
          compact && styles.heroCompact, inlineTimer && styles.heroInline, inlineTimer && direction
        ]}>
          <View style={[styles.heroCopy, inlineTimer && styles.heroCopyInline]}>
            <Text numberOfLines={1} style={[styles.eyebrow, textDirection, { color: accent }]}>{meaningful ? t("NEXT PRAYER", "الصلاة القادمة") : t("PRAYER TIMES", "مواقيت الصلاة")}</Text>
            <View style={[styles.summary, direction]}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.name, textDirection, { color: fg, fontSize: meaningful ? nameSize : 13 }]}>{nextName}</Text>
              {heroTimeText ? <Text numberOfLines={1} style={[styles.time, { color: fg, fontSize: timeSize }]}>{isolateTime(heroTimeText)}{heroPeriod ? <Text style={styles.timeSuffix}> {heroPeriod}</Text> : null}</Text> : null}
            </View>
            {meaningful && (meaningful.isTomorrow || (p.showArabicNames && (!compact || lockScreen))) ? <View style={[styles.summary, direction]}>
              {p.showArabicNames && (!compact || lockScreen) ? <Text numberOfLines={1} style={[styles.secondary, textDirection, { color: muted }]}>{alternateName}</Text> : null}
              {meaningful.isTomorrow ? <Text numberOfLines={1} style={[styles.eyebrow, textDirection, { color: muted }]}>{t("TOMORROW", "غداً")}</Text> : null}
            </View> : null}
          </View>
          {countdown}
        </View>
        {meaningful && (p.showAllPrayers || lockScreen) && canList && schedule?.day ? (
          <View style={[styles.list, tall || fontScale > 1.2 ? styles.verticalList : direction]}>
            {PRAYER_KEYS.map((key) => {
              const active = p.highlightNext && key === meaningful.prayer;
              return <View key={key} style={[
                styles.listCell, tall && styles.listCellWide, tall && direction,
                { borderColor: active ? accent : theme.border, backgroundColor: active ? `${accent}25` : "transparent" }
              ]}>
                <View style={tall ? styles.listPrayerWide : undefined}>
                  <Text numberOfLines={1} style={[styles.listName, tall && textDirection, { color: fg }]}>{names[key][p.locale]}</Text>
                  {tall && p.showArabicNames ? <Text numberOfLines={1} style={[styles.secondary, textDirection, { color: muted }]}>{names[key][ar ? "en" : "ar"]}</Text> : null}
                </View>
                <Text numberOfLines={1} style={[styles.listTime, { color: fg }]}>{isolateTime(widgetPreviewClock(schedule.day?.[key], p.locale, tall))}</Text>
              </View>;
            })}
          </View>
        ) : null}
        {!lockScreen && shape === "full" && !p.showAllPrayers && meaningful && schedule?.following ? <View style={[styles.following, direction]}>
          <Text numberOfLines={1} style={[styles.eyebrow, { color: muted }]}>{t("AFTER NEXT", "الصلاة التالية بعد القادمة")}</Text>
          <Text numberOfLines={1} style={[styles.listName, { color: fg }]}>{names[schedule.following.prayer][p.locale]}</Text>
          <Text numberOfLines={1} style={[styles.listTime, { color: fg }]}>{isolateTime(widgetPreviewClock(schedule.following.time, p.locale))}</Text>
        </View> : null}
        {location && effectiveWidth < 280 ? <Text numberOfLines={1} style={[styles.date, styles.center, { color: muted }]}>{location}</Text> : null}
      </View>
      {!lockScreen && p.showAllPrayers && !canList ? <Text style={styles.hint}>{t("Resize to a taller or wider widget to show all five prayers.", "وسّع الويدجت أو زِد ارتفاعه لإظهار الصلوات الخمس.")}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: "center", marginBottom: 6 },
  card: { maxWidth: "100%", borderRadius: 19, borderWidth: 1, padding: 12, justifyContent: "center", gap: 8 },
  compact: { padding: 8, gap: 5 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 24 },
  brandGroup: { flexDirection: "row", alignItems: "center", flex: 1, minWidth: 0, gap: 5 },
  brandCopy: { flex: 1, minWidth: 0 },
  rtl: { flexDirection: "row-reverse" },
  textRtl: { textAlign: "right", writingDirection: "rtl" },
  textLtr: { textAlign: "left", writingDirection: "ltr" },
  endAr: { textAlign: "left", writingDirection: "rtl" },
  endEn: { textAlign: "right", writingDirection: "ltr" },
  center: { textAlign: "center" },
  logo: { width: 22, height: 22 },
  smallLogo: { width: 18, height: 18 },
  brand: { fontSize: 10, fontWeight: "900", letterSpacing: 0.4 },
  dates: { flexShrink: 1, maxWidth: "45%", minWidth: 0, gap: 2 },
  date: { fontSize: 9, fontWeight: "600" },
  hero: { borderRadius: 13, borderWidth: 1, padding: 9, gap: 7, alignItems: "center", justifyContent: "center" },
  heroCompact: { paddingVertical: 5, paddingHorizontal: 8, gap: 4 },
  heroInline: { flexDirection: "row", gap: 9 },
  heroCopy: { width: "100%", minWidth: 0, gap: 2 },
  heroCopyInline: { flex: 1, width: undefined },
  summary: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 5 },
  eyebrow: { fontWeight: "900", fontSize: 8, letterSpacing: 0.3 },
  name: { fontWeight: "900", flexShrink: 1 },
  secondary: { fontSize: 9, fontWeight: "600" },
  time: { textAlign: "center", fontWeight: "900", fontVariant: ["tabular-nums"], writingDirection: "ltr" },
  timeSuffix: { fontSize: 9, fontWeight: "700" },
  count: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 4, paddingHorizontal: 8, minHeight: 22 },
  circle: { flexDirection: "column", width: 52, minHeight: 52, borderRadius: 38 },
  pill: { borderRadius: 20 },
  countText: { textAlign: "center", fontSize: 13, fontWeight: "900", fontVariant: ["tabular-nums"], writingDirection: "ltr" },
  countLabel: { textAlign: "center", fontSize: 8, fontWeight: "900" },
  following: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 5 },
  list: { flexDirection: "row", gap: 4 },
  verticalList: { flexDirection: "column" },
  listCell: { flex: 1, minWidth: 0, borderRadius: 8, borderWidth: 1, paddingVertical: 4, paddingHorizontal: 2, gap: 1, alignItems: "center", justifyContent: "center" },
  listCellWide: { flex: 0, minHeight: 28, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 8, paddingVertical: 3 },
  listPrayerWide: { flex: 1, minWidth: 0 },
  listName: { textAlign: "center", fontSize: 10, fontWeight: "700" },
  listTime: { textAlign: "center", fontSize: 11, fontWeight: "900", fontVariant: ["tabular-nums"], writingDirection: "ltr" },
  hint: { marginTop: 5, color: "#53645e", fontSize: 10, textAlign: "center" },
});
