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
const watermark = require("../modules/hassoun-widget/android/src/main/res/drawable-nodpi/hassoun_widget_watermark.png");
const SIZES = { full: [360, 200], vertical: [190, 350], square: [220, 180], slim: [360, 85] } as const;
type Shape = keyof typeof SIZES;
type Theme = { bg: string; fg: string; muted: string; accent: string; border: string };
type Props = { preferences: HassounWidgetPreferences; theme: Theme; logo: ImageSourcePropType; schedule?: WidgetPreviewSchedule; lockScreen?: boolean };

export function widgetPreviewShape(requested: HassounWidgetPreferences["layout"], width: number, height: number): Shape {
  if (requested === "slim" || requested === "compact" || requested === "next" || width < 155 || height < 115) return "slim";
  if (height >= (width < 180 ? 245 : 215) && (requested === "vertical" || height >= width * 1.35)) return "vertical";
  if (width >= 300 && height >= 165) return "full";
  return "square";
}

export function widgetPreviewClock(time: string | undefined) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time || "");
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return "–";
  return `${Number(match[1]) % 12 || 12}:${match[2]}`;
}

export function widgetPreviewCountdown(seconds: number) {
  const sec = Math.max(0, Math.ceil(seconds));
  const two = (n: number) => String(n).padStart(2, "0");
  const minutes = Math.floor(sec / 60);
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}:${two(minutes % 60)}:${two(sec % 60)}`
    : `${two(minutes)}:${two(sec % 60)}`;
}

function dateLabel(date: Date | undefined, ar: boolean, hijri: boolean, showYear: boolean) {
  if (!date || !Number.isFinite(date.getTime())) return "";
  try {
    const parts = new Intl.DateTimeFormat(ar ? "ar-CA" : "en-CA", {
      calendar: hijri ? "islamic-umalqura" : "gregory", timeZone: WINDSOR_TIME_ZONE,
      month: "short", day: "numeric", year: hijri && showYear ? "numeric" : undefined,
    }).formatToParts(date);
    const part = (key: string) => parts.find(value => value.type === key)?.value ?? "";
    const order = ar || hijri ? [part("day"), part("month")] : [part("month"), part("day")];
    const label = order.filter(Boolean).join(" ");
    return hijri && showYear && part("year") ? `${label} • ${part("year")}` : label;
  } catch { return ""; }
}

// Isolate the digits so RTL context never reverses the clock or countdown.
const isolateTime = (time: string) => `\u2066${time}\u2069`;
function panelTone(bg: string, surfaceText: string) {
  // Light palettes reuse their ink; dark palettes get a deeper shade of their own base.
  if (surfaceText.toLowerCase() !== "#ffffff") return surfaceText;
  const rgb = /^#([0-9a-f]{6})$/i.exec(bg)?.[1];
  if (!rgb) return "#184d41";
  return `#${[0, 2, 4].map(i => Math.round(parseInt(rgb.slice(i, i + 2), 16) * 0.58).toString(16).padStart(2, "0")).join("")}`;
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
  const slim = shape === "slim" && !lockScreen;
  const full = shape === "full" && !lockScreen;
  const tall = shape === "vertical" && !lockScreen;
  const across = full || (slim && effectiveWidth >= 190) || lockScreen;
  const tiny = slim && (effectiveWidth < 210 || effectiveHeight < 55);
  const canList = lockScreen || (full && effectiveHeight >= 180) || (tall && effectiveHeight >= 230);
  const next = schedule?.next;
  const clock = widgetPreviewClock(next?.time);
  const prayer = next && clock !== "–" ? next : null;
  const meaningful = Boolean(prayer);
  const prayerName = prayer ? names[prayer.prayer][p.locale] : t("Open Hassoun to sync prayer times", "افتح Hassoun لمزامنة مواقيت الصلاة");
  const altName = prayer ? names[prayer.prayer][ar ? "en" : "ar"] : "";
  const showCount = Boolean(prayer && p.showCountdown);
  const showAlternate = p.showArabicNames && !slim;
  const focus = p.focus === "next" ? 2 : p.focus === "balanced" ? 0 : -2;
  const scale = { small: -2, medium: 0, large: 2, xlarge: 4 }[p.timeSize];
  const nameSize = (full ? 28 : slim ? (tiny ? 14 : 22) : 26) + scale + focus;
  const timeSize = (full ? 32 : slim ? (tiny ? 16 : 25) : 33) + scale + focus;
  const countSize = across ? (full ? 19 : tiny ? 11 : 16) : 17;
  const metadata = lockScreen || (!slim && (shape !== "square" || effectiveHeight >= 145));
  const canBrand = lockScreen || (!slim && effectiveWidth >= 155 && effectiveHeight >= 145);
  const locationInHeader = lockScreen || (full && canBrand && effectiveWidth >= 280);
  const g = metadata && p.showGregorian ? dateLabel(schedule?.now, ar, false, false) : "";
  const h = metadata && p.showHijri ? dateLabel(schedule?.now, ar, true, effectiveWidth >= 155) : "";
  const location = metadata && p.showLocation ? t("WINDSOR • CANADA", "وندسور • كندا") : "";
  const fg = lockScreen ? "white" : theme.fg;
  const muted = lockScreen ? "#e7ecf0" : theme.muted;
  const accent = lockScreen ? "#f4df9f" : theme.accent;
  const ink = lockScreen ? "#263a4b" : panelTone(theme.bg, theme.fg);
  const rtl = ar ? styles.rtl : undefined;
  const direction = ar ? styles.right : styles.left;
  const inlineDirection = across ? direction : styles.center;
  const squareCountdown = !across && !lockScreen;
  const countAsPanel = across && !tiny;
  const minimal = p.countdownStyle === "minimal";
  const useCircle = p.countdownStyle === "circle";
  const roundBadge = useCircle && (lockScreen || (full && effectiveHeight >= 180));
  const outlineOnly = useCircle && !roundBadge;
  const circleColor = lockScreen ? "#fff7e8" : fg;
  const heroAccessible = prayer
    ? `${prayerName}, ${t("Adhan", "الأذان")} ${clock}${prayer.isTomorrow ? `, ${t("tomorrow", "غداً")}` : ""}`
    : prayerName;

  return (
    <View style={styles.stage}>
      <View style={[
        styles.card, slim && styles.slimCard,
        { width: lockScreen ? "100%" : width, minHeight: lockScreen ? 0 : height, backgroundColor: lockScreen ? "#526372" : theme.bg, borderColor: theme.border },
      ]}>
        {canBrand || g || h ? <View style={[styles.header, full && styles.rule, full && { borderBottomColor: theme.border }, rtl]}>
          {canBrand ? <View style={[styles.brandGroup, rtl]}>
            {p.showLogo && lockScreen ? <Image accessibilityIgnoresInvertColors source={logo} style={styles.logo} resizeMode="contain" /> : null}
            <View style={styles.brandCopy}>
              <Text adjustsFontSizeToFit minimumFontScale={0.72} numberOfLines={1} style={[styles.brand, direction, { color: fg }]}>HASSOUN</Text>
              {location && locationInHeader ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={[styles.location, direction, { color: muted }]}>{location}</Text> : null}
            </View>
          </View> : null}
          {g || h ? <View style={styles.dates}>
            {g ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.74} style={[styles.date, ar ? styles.left : styles.right, { color: fg }]}>{g}</Text> : null}
            {h ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.74} style={[styles.hijri, ar ? styles.left : styles.right, { color: muted }]}>{h}</Text> : null}
          </View> : null}
        </View> : null}
        <View accessibilityLabel={heroAccessible} style={[styles.hero, across && styles.heroAcross, across && rtl, tiny && styles.tinyHero]}>
          {!lockScreen && p.showLogo ? (
            <Image accessible={false} importantForAccessibility="no" source={watermark}
              style={[styles.watermark, { width: full ? 148 : tall ? 90 : slim ? (tiny ? 48 : 73) : 79 }]} resizeMode="contain" />
          ) : null}
          <View style={[styles.prayerGroup, across && styles.heroColumn]}>
            {!tiny ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.eyebrow, inlineDirection, { color: muted }]}>{meaningful ? t("NEXT PRAYER", "الصلاة القادمة") : t("PRAYER TIMES", "مواقيت الصلاة")}</Text> : null}
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={[styles.name, inlineDirection, { color: fg, fontSize: meaningful ? nameSize : 13 }]}>{prayerName}</Text>
            {meaningful && showAlternate ? <Text numberOfLines={1} style={[styles.secondary, inlineDirection, { color: muted }]}>{altName}</Text> : null}
          </View>
          {prayer ? <View style={[styles.adhanGroup, across && styles.adhanAcross]}>
            {across && !tiny ? <Text numberOfLines={1} style={[styles.eyebrow, styles.center, { color: muted }]}>{t("ADHAN", "الأذان")}</Text> : null}
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.74} style={[styles.time, { color: fg, fontSize: timeSize }]}>{isolateTime(clock)}</Text>
            {prayer.isTomorrow ? <Text numberOfLines={1} style={[styles.eyebrow, styles.center, { color: muted }]}>{t("TOMORROW", "غداً")}</Text> : null}
          </View> : null}
          {showCount && prayer ? <View style={[
            styles.count, squareCountdown && styles.countAcross, across && styles.countPanel, full && styles.fullCount,
            { backgroundColor: minimal || outlineOnly ? "transparent" : roundBadge && !lockScreen ? theme.bg : ink },
            outlineOnly && { borderWidth: 1, borderRadius: 24, borderColor: accent },
            roundBadge && styles.circle,
            roundBadge && !lockScreen && { borderWidth: 2, borderColor: accent }
          ]}>
            {countAsPanel && !(roundBadge && !lockScreen) ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.73} style={[styles.countLabel, { color: minimal || outlineOnly ? muted : "#f4df9f" }]}>{t("TIME LEFT", "الوقت المتبقي")}</Text> : null}
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68} style={[styles.countText, { color: useCircle ? circleColor : minimal ? fg : "#fff7e8", fontSize: roundBadge && !lockScreen ? 12 : countSize }]}>
              {isolateTime(widgetPreviewCountdown(prayer.secondsRemaining))}{!across && !tiny && !useCircle ? " " + t("LEFT", "متبقي") : ""}
            </Text>
          </View> : null}
        </View>
        {prayer && (p.showAllPrayers || lockScreen) && canList && schedule?.day ? (
          <View style={[styles.list, tall ? styles.verticalList : rtl]}>
            {PRAYER_KEYS.map((key) => {
              const active = p.highlightNext && key === prayer.prayer;
              return <View key={key} style={[
                styles.listCell, tall && styles.listCellWide, tall && rtl,
                { borderColor: active ? (theme.bg.toLowerCase() === "#fff7e8" ? "#688e74" : accent) : theme.border,
                  backgroundColor: active ? `${fg}22` : `${fg}07` }
              ]}>
                <View style={tall ? styles.listPrayerWide : styles.listPrayerCentered}>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={[styles.listName, tall ? direction : styles.center, { color: fg }]}>{names[key][p.locale]}</Text>
                  {showAlternate ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={[styles.listSecondary, tall ? direction : styles.center, { color: muted }]}>{names[key][ar ? "en" : "ar"]}</Text> : null}
                </View>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.74} style={[styles.listTime, tall && styles.listTimeWide, { color: fg }]}>{isolateTime(widgetPreviewClock(schedule.day?.[key]))}</Text>
              </View>;
            })}
          </View>
        ) : null}
        {!lockScreen && full && !p.showAllPrayers && prayer && schedule?.following ? <View style={[styles.following, rtl]}>
          <Text numberOfLines={1} style={[styles.eyebrow, { color: muted }]}>{t("AFTER NEXT", "الصلاة التالية بعد القادمة")}</Text>
          <Text numberOfLines={1} style={[styles.listName, { color: fg }]}>{names[schedule.following.prayer][p.locale]}</Text>
          <Text numberOfLines={1} style={[styles.listTime, { color: fg }]}>{isolateTime(widgetPreviewClock(schedule.following.time))}</Text>
        </View> : null}
        {location && !locationInHeader ? <Text numberOfLines={1} style={[styles.location, styles.center, { color: muted }]}>{location}</Text> : null}
      </View>
      {!lockScreen && p.showAllPrayers && !canList ? <Text style={styles.hint}>{t("Resize to a taller or wider widget to show all five prayers.", "وسّع الويدجت أو زِد ارتفاعه لإظهار الصلوات الخمس.")}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: "center", marginBottom: 6 },
  card: { maxWidth: "100%", borderRadius: 20, borderWidth: 1, padding: 11, justifyContent: "center", gap: 8 },
  slimCard: { paddingHorizontal: 12, paddingVertical: 9, gap: 4 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 24 },
  rule: { borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 7 },
  rtl: { flexDirection: "row-reverse" },
  right: { textAlign: "right" },
  left: { textAlign: "left" },
  center: { textAlign: "center" },
  brandGroup: { flexDirection: "row", alignItems: "center", flex: 1, minWidth: 0, gap: 5 },
  brandCopy: { flex: 1, minWidth: 0 },
  logo: { width: 22, height: 22, borderRadius: 5 },
  watermark: { position: "absolute", right: 0, top: 0, height: "100%" },
  brand: { fontSize: 14, fontFamily: "serif", fontWeight: "900" },
  location: { fontSize: 8, fontWeight: "700" },
  dates: { flexShrink: 1, maxWidth: "46%", minWidth: 0, gap: 1 },
  date: { fontSize: 12, fontWeight: "900" },
  hijri: { fontSize: 9, fontWeight: "600" },
  hero: { gap: 3, alignItems: "center", justifyContent: "center" },
  heroAcross: { flexDirection: "row", gap: 7, alignItems: "flex-start" },
  tinyHero: { gap: 2 },
  prayerGroup: { minWidth: 0, width: "100%", gap: 1 },
  heroColumn: { flex: 1.1, width: undefined },
  eyebrow: { fontSize: 8, fontWeight: "900", letterSpacing: 0.25 },
  name: { fontFamily: "serif", fontWeight: "900" },
  secondary: { fontSize: 11, fontWeight: "600" },
  adhanGroup: { minWidth: 0, gap: 1 },
  adhanAcross: { flex: 1.05 },
  time: { textAlign: "center", fontWeight: "900", fontVariant: ["tabular-nums"], writingDirection: "ltr" },
  count: { justifyContent: "center", alignItems: "center", gap: 1, borderRadius: 12, minWidth: 0, paddingHorizontal: 8, paddingVertical: 5 },
  countAcross: { alignSelf: "center", marginTop: 6, width: "88%", minHeight: 31 },
  countPanel: { flex: 1.03, minHeight: 35, alignSelf: "center" },
  fullCount: { minHeight: 58, borderRadius: 14, gap: 4 },
  circle: { flex: 0, width: 58, minHeight: 58, borderRadius: 38, paddingHorizontal: 4 },
  countText: { textAlign: "center", fontWeight: "900", fontVariant: ["tabular-nums"], writingDirection: "ltr" },
  countLabel: { textAlign: "center", fontSize: 8, fontWeight: "900" },
  following: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 5 },
  list: { flexDirection: "row", gap: 4 },
  verticalList: { flexDirection: "column", gap: 5 },
  listCell: { flex: 1, minWidth: 0, borderRadius: 8, borderWidth: 1, paddingVertical: 3, paddingHorizontal: 2, gap: 1, alignItems: "center", justifyContent: "center" },
  listCellWide: { flex: 0, minHeight: 29, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 8 },
  listPrayerWide: { flex: 1, minWidth: 0 },
  listPrayerCentered: { width: "100%", alignItems: "center" },
  listName: { fontSize: 9, fontWeight: "800" },
  listSecondary: { fontSize: 8, fontWeight: "600" },
  listTime: { textAlign: "center", fontSize: 11, fontWeight: "900", fontVariant: ["tabular-nums"], writingDirection: "ltr" },
  listTimeWide: { fontSize: 13 },
  hint: { marginTop: 5, color: "#53645e", fontSize: 10, textAlign: "center" },
});
