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
const SIZES = { full: [360, 200], vertical: [210, 320], square: [220, 180], slim: [360, 85] } as const;
type Shape = keyof typeof SIZES;
type Theme = { bg: string; fg: string; muted: string; accent: string; border: string };
type Props = { preferences: HassounWidgetPreferences; theme: Theme; logo: ImageSourcePropType; schedule?: WidgetPreviewSchedule; lockScreen?: boolean };

export function widgetPreviewShape(requested: HassounWidgetPreferences["layout"], width: number, height: number): Shape {
  if (requested === "slim" || requested === "compact" || requested === "next" || width < 200 || height < 115) return "slim";
  if (height >= 190 && (requested === "vertical" || height >= width * 1.35)) return "vertical";
  if (width >= 320 && height >= 190 && requested !== "square") return "full";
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

function dateLabel(date: Date | undefined, ar: boolean, hijri: boolean) {
  if (!date || !Number.isFinite(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(ar ? "ar-CA" : "en-CA", {
      calendar: hijri ? "islamic-umalqura" : "gregory", timeZone: WINDSOR_TIME_ZONE,
      weekday: hijri ? undefined : "short", month: "short", day: "numeric", year: hijri ? "numeric" : undefined,
    }).format(date);
  } catch { return ""; }
}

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
  const stacked = shape === "vertical" || fontScale > 1.2;
  const canList = lockScreen || shape === "full" || (shape === "vertical" && effectiveHeight >= 270);
  const next = schedule?.next;
  const nextTime = next && widgetPreviewClock(next.time, p.locale);
  const meaningful = next && nextTime !== "–";
  const nextName = meaningful ? names[next.prayer][p.locale] : t("Open Hassoun to sync prayer times", "افتح Hassoun لمزامنة مواقيت الصلاة");
  const alternateName = meaningful ? names[next.prayer][ar ? "en" : "ar"] : "";
  const showCount = Boolean(meaningful && next && p.showCountdown);
  const countStyle = p.countdownStyle === "circle" && !lockScreen && (compact || shape === "square") ? "pill" : p.countdownStyle;
  const high = meaningful && p.highlightNext;
  const focus = p.focus === "next" ? 2 : p.focus === "balanced" ? 0 : -2;
  const scale = { small: 0, medium: 2, large: 4, xlarge: 6 }[p.timeSize];
  const timeSize = (compact ? 13 : shape === "full" ? 21 : 18) + scale + focus;
  const nameSize = (compact ? 13 : shape === "full" ? 22 : 19) + scale + focus;
  const canShowDates = lockScreen || (!compact && (shape !== "square" || (effectiveWidth >= 230 && effectiveHeight >= 155)));
  const g = canShowDates && p.showGregorian ? dateLabel(schedule?.now, ar, false) : "";
  const h = canShowDates && p.showHijri ? dateLabel(schedule?.now, ar, true) : "";
  const location = canShowDates && p.showLocation ? t("Windsor, Canada", "وندسور، كندا") : "";
  const dates = [g, h, location].filter(Boolean);
  const showBrand = lockScreen || (!compact && effectiveWidth >= 200 && effectiveHeight >= 145);
  const direction = ar ? styles.rtl : undefined;
  return (
    <View style={styles.stage}>
      <View style={[
        styles.card,
        { width: lockScreen ? "100%" : width, minHeight: lockScreen ? 0 : height, backgroundColor: lockScreen ? "#526372" : theme.bg, borderColor: theme.border },
        compact && styles.compact, high && { borderColor: theme.accent }
      ]}>
        {showBrand || dates.length ? <View style={[styles.header, direction]}>
          {showBrand && p.showLogo ? <Image accessibilityIgnoresInvertColors source={logo} style={compact ? styles.smallLogo : styles.logo} resizeMode="contain" /> : null}
          {showBrand ? <Text style={[styles.brand, { color: lockScreen ? "white" : theme.fg }]}>HASSOUN</Text> : null}
          {dates.length ? <Text style={[styles.dates, { color: lockScreen ? "white" : theme.muted }]}>{dates.join(" · ")}</Text> : null}
        </View> : null}
        <View style={[styles.hero, stacked ? styles.stacked : direction]}>
          <View style={styles.prayerName}>
            <Text style={[styles.eyebrow, { color: lockScreen ? "#f4df9f" : theme.accent }]}>{meaningful ? t("NEXT PRAYER", "الصلاة القادمة") : t("PRAYER TIMES", "مواقيت الصلاة")}</Text>
            <Text style={[styles.name, { color: lockScreen ? "white" : theme.fg, fontSize: meaningful ? nameSize : 13 }]}>{nextName}</Text>
            {meaningful && p.showArabicNames && (lockScreen || (!compact && effectiveHeight >= 145)) ? <Text style={[styles.secondary, { color: lockScreen ? "white" : theme.muted }]}>{alternateName}</Text> : null}
          </View>
          {meaningful ? <View style={styles.adhan}>
            {next.isTomorrow ? <Text style={[styles.eyebrow, { color: lockScreen ? "#e7ecf0" : theme.muted }]}>{t("TOMORROW", "غداً")}</Text> : null}
            <Text style={[styles.time, { color: lockScreen ? "white" : theme.fg, fontSize: timeSize }]}>{nextTime}</Text>
          </View> : null}
          {showCount && next ? (
            <View style={[styles.count, countStyle !== "minimal" && { borderWidth: 1, borderColor: lockScreen ? "#e7ecf0" : theme.accent }, countStyle === "circle" && styles.circle, countStyle === "pill" && styles.pill]}>
              <Text style={[styles.countText, { color: lockScreen ? "white" : theme.accent }]}>{widgetPreviewCountdown(next.secondsRemaining)}{countStyle !== "circle" ? ` ${t("left", "متبقي")}` : ""}</Text>
              {countStyle === "circle" ? <Text style={[styles.eyebrow, { color: theme.muted }]}>{t("LEFT", "متبقي")}</Text> : null}
            </View>
          ) : null}
        </View>
        {meaningful && (p.showAllPrayers || lockScreen) && canList && schedule?.day ? (
          <View style={[styles.list, (shape === "vertical" && !lockScreen) || fontScale > 1.2 ? styles.verticalList : direction]}>
            {PRAYER_KEYS.map((key) => {
              const active = p.highlightNext && key === next.prayer;
              return <View key={key} style={[styles.listCell, shape === "vertical" && !lockScreen && styles.listCellWide, { borderColor: active ? theme.accent : theme.border }]}>
                <Text style={[styles.listName, { color: active ? (lockScreen ? "#f4df9f" : theme.accent) : (lockScreen ? "white" : theme.fg) }]}>{names[key][p.locale]}</Text>
                <Text style={[styles.listName, { color: lockScreen ? "white" : theme.fg }]}>{widgetPreviewClock(schedule.day?.[key], p.locale, shape === "vertical" && !lockScreen)}</Text>
              </View>;
            })}
          </View>
        ) : null}
        {!lockScreen && shape === "full" && !p.showAllPrayers && meaningful && schedule?.following ? <View style={[styles.following, direction]}>
          <Text style={[styles.eyebrow, { color: theme.muted }]}>{t("AFTER NEXT", "الصلاة التالية بعد القادمة")}</Text>
          <Text style={[styles.listName, { color: theme.fg }]}>{names[schedule.following.prayer][p.locale]}</Text>
          <Text style={[styles.listName, { color: theme.fg }]}>{widgetPreviewClock(schedule.following.time, p.locale)}</Text>
        </View> : null}
      </View>
      {!lockScreen && p.showAllPrayers && !canList ? <Text style={styles.hint}>{t("Resize to a taller or wider widget to show all five prayers.", "وسّع الويدجت أو زِد ارتفاعه لإظهار الصلوات الخمس.")}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: "center", marginBottom: 6 },
  card: { maxWidth: "100%", borderRadius: 19, borderWidth: 1, padding: 12, justifyContent: "center", gap: 9 },
  compact: { padding: 8, gap: 5 },
  header: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 7, rowGap: 2 },
  rtl: { flexDirection: "row-reverse" },
  logo: { width: 27, height: 27 },
  smallLogo: { width: 19, height: 19 },
  brand: { fontSize: 11, fontWeight: "900", letterSpacing: 0.5 },
  dates: { fontSize: 8, flexShrink: 1 },
  hero: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "space-between" },
  stacked: { flexDirection: "column", alignItems: "center", justifyContent: "center" },
  prayerName: { flexShrink: 1 },
  eyebrow: { textAlign: "center", fontWeight: "900", fontSize: 8, letterSpacing: 0.15 },
  name: { textAlign: "center", fontWeight: "900" },
  secondary: { textAlign: "center", fontSize: 11, fontWeight: "700" },
  adhan: { alignItems: "center", flexShrink: 1 },
  time: { textAlign: "center", fontWeight: "900", fontVariant: ["tabular-nums"] },
  count: { justifyContent: "center", alignItems: "center", paddingHorizontal: 5, minWidth: 54 },
  circle: { width: 58, minHeight: 58, borderRadius: 38 },
  pill: { minHeight: 23, borderRadius: 20 },
  countText: { textAlign: "center", fontSize: 10, fontWeight: "900", fontVariant: ["tabular-nums"] },
  following: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 5 },
  list: { flexDirection: "row", gap: 4 },
  verticalList: { flexDirection: "column" },
  listCell: { flex: 1, minWidth: 0, borderRadius: 7, borderWidth: 1, paddingVertical: 3, alignItems: "center" },
  listCellWide: { minHeight: 24, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 6 },
  listName: { textAlign: "center", fontSize: 10, fontWeight: "800", fontVariant: ["tabular-nums"] },
  hint: { marginTop: 5, color: "#53645e", fontSize: 10, textAlign: "center" },
});
