import { NextPrayerSlider } from "./NextPrayerSlider";
import { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AccessibilityInfo, Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import type { PrayerAlertPreferences } from "./alertPreferences";
import { formatPrayerTime } from "./time";
import { PRAYER_KEYS, type PrayerDay, type PrayerKey, type PrayerTimes } from "./types";

type Locale = "en" | "ar";

type NextPrayer = {
  prayer: PrayerKey;
  time: string;
  secondsRemaining: number;
  isTomorrow: boolean;
};

type Props = {
  locale: Locale;
  today?: PrayerDay;
  todayKey: string;
  prayerTimes: PrayerTimes;
  next: NextPrayer | null;
  preferences: PrayerAlertPreferences;
  onTogglePrayer: (prayer: PrayerKey) => void;
  onOpenQibla: () => void;
  onOpenCalendar: () => void;
};

const NAMES: Record<PrayerKey, { en: string; ar: string }> = {
  fajr: { en: "Fajr", ar: "الفجر" },
  dhuhr: { en: "Dhuhr", ar: "الظهر" },
  asr: { en: "Asr", ar: "العصر" },
  maghrib: { en: "Maghrib", ar: "المغرب" },
  isha: { en: "Isha", ar: "العشاء" }
};

const GLYPHS: Record<PrayerKey, string> = {
  fajr: "◒",
  dhuhr: "☀︎",
  asr: "◐",
  maghrib: "◓",
  isha: "☾"
};

function compactCountdown(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return hours > 0
    ? `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
    : `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function PrayerIcon({ prayer, active }: { prayer: PrayerKey; active: boolean }) {
  return (
    <View style={[styles.iconShell, active && styles.iconShellActive]}>
      <Text style={[styles.iconGlyph, active && styles.iconGlyphActive]}>{GLYPHS[prayer]}</Text>
      <View style={[styles.iconLine, active && styles.iconLineActive]} />
    </View>
  );
}

type ScheduleIcon = "stacked" | "columns" | "week" | "month";

function ScheduleControlIcon({ icon }: { icon: ScheduleIcon }) {
  const calendar = icon === "week" || icon === "month";
  return (
    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.scheduleIcon, calendar && styles.calendarIcon]}>
      {calendar ? <>
        <View style={styles.calendarIconHeader} />
        <View style={styles.calendarIconBody}>
          {Array.from({ length: icon === "month" ? 2 : 1 }, (_, row) => (
            <View key={row} style={styles.calendarIconRow}>
              {[0, 1, 2].map(cell => <View key={cell} style={styles.calendarIconCell} />)}
            </View>
          ))}
        </View>
      </> : (
        <View style={[styles.layoutIconBody, icon === "columns" && styles.layoutIconColumns]}>
          {[0, 1, 2].map(panel => <View key={panel} style={styles.layoutIconPanel} />)}
        </View>
      )}
    </View>
  );
}

function ScheduleControl({ icon, label, accessibilityLabel, currentLayout, onPress, testID }: {
  icon: ScheduleIcon; label: string; accessibilityLabel: string; currentLayout?: string;
  onPress: () => void; testID: string;
}) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      accessibilityValue={currentLayout ? { text: currentLayout } : undefined} onPress={onPress}
      style={({ pressed }) => [styles.scheduleControl, pressed && styles.scheduleControlPressed]}>
      <ScheduleControlIcon icon={icon} />
      <Text style={styles.scheduleControlLabel}>{label}</Text>
    </Pressable>
  );
}

const PRAYER_LAYOUT_KEY = "hassoun:home-prayer-layout:v2";
let pendingLayoutSave = Promise.resolve();
export function canFitFivePrayerCards(width: number, fontScale: number) {
  return width - 32 >= 324 * Math.max(1, fontScale);
}
export default function HomePrayerPanel({ locale, today, todayKey, prayerTimes, next, preferences, onTogglePrayer, onOpenQibla, onOpenCalendar }: Props) {
  const [scheduleMode, setScheduleMode] = useState<"week" | "month" | null>(null);
  const [periodOffset, setPeriodOffset] = useState(0);
  const [cardLayout, setCardLayout] = useState<"stacked" | "five-across">("stacked");
  const layoutTouched = useRef(false);
  const { width, fontScale } = useWindowDimensions();
  const fitsAcross = canFitFivePrayerCards(width, fontScale);
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let mounted = true;
    let accessibilityChanged = false;
    void pendingLayoutSave.then(() => AsyncStorage.getItem(PRAYER_LAYOUT_KEY)).then(value => {
      if (mounted && !layoutTouched.current && value === "five-across") setCardLayout(value);
    }).catch(() => {});
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted && !accessibilityChanged) setReduceMotion(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", value => { accessibilityChanged = true; setReduceMotion(value); });
    return () => { mounted = false; subscription.remove(); };
  }, []);
  function toggleLayout() {
    layoutTouched.current = true;
    const layout = cardLayout === "stacked" ? "five-across" : "stacked";
    setCardLayout(layout);
    pendingLayoutSave = pendingLayoutSave.then(() => AsyncStorage.setItem(PRAYER_LAYOUT_KEY, layout)).catch(() => {});
  }
  const scheduleDays = scheduleMode ? (() => {
    const base = new Date(todayKey + "T12:00:00Z");
    if (scheduleMode === "week") base.setUTCDate(base.getUTCDate() + periodOffset * 7);
    else { base.setUTCDate(1); base.setUTCMonth(base.getUTCMonth() + periodOffset); }
    const count = scheduleMode === "week" ? 7 : new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
    return Array.from({ length: count }, (_, i) => {
      const day = new Date(base); day.setUTCDate(day.getUTCDate() + i);
      return { key: day.toISOString().slice(0, 10), date: day.toLocaleDateString(locale === "ar" ? "ar" : "en-CA", { month: "short", day: "numeric", weekday: "short", timeZone: "UTC" }) };
    });
  })() : [];

  const urgent = Boolean(next && next.secondsRemaining > 0 && next.secondsRemaining <= 600);
  const warningPulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!urgent || reduceMotion) {
      warningPulse.stopAnimation();
      warningPulse.setValue(0);
      return;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(warningPulse, { toValue: 1, duration: 520, useNativeDriver: false }),
        Animated.timing(warningPulse, { toValue: 0, duration: 520, useNativeDriver: false })
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [urgent, reduceMotion, warningPulse]);

  const warningBorder = warningPulse.interpolate({
    inputRange: [0, 1],
    outputRange: ["#d83838", "#ff7777"]
  });
  const warningShadow = warningPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.18, 0.48]
  });

  return (
    <>
      {next ? (
        <NextPrayerSlider locale={locale} arabicName={NAMES[next.prayer].ar} englishName={NAMES[next.prayer].en}
          prayerTime={formatPrayerTime(next.time, locale)} dayLabel={next.isTomorrow ? (locale === "ar" ? "غداً" : "Tomorrow") : undefined}
          secondsRemaining={next.secondsRemaining} urgentBorder={urgent ? warningBorder : undefined} />
      ) : null}


      <Modal transparent animationType="slide" visible={scheduleMode !== null} onRequestClose={() => setScheduleMode(null)}>
        <View style={calendarStyles.backdrop}>
          <View style={calendarStyles.sheet}>
            <View style={calendarStyles.top}>
              <Text style={calendarStyles.title}>{locale === "ar" ? "مواقيت الصلاة" : "Prayer Schedule"}</Text>
              <Pressable onPress={() => setScheduleMode(null)} accessibilityRole="button" accessibilityLabel="Close schedule"><Text style={calendarStyles.close}>×</Text></Pressable>
            </View>
            <View style={calendarStyles.row}>
              <Pressable onPress={() => { setScheduleMode("week"); setPeriodOffset(0); }} style={calendarStyles.button}><Text style={calendarStyles.buttonText}>{locale === "ar" ? "الأسبوع" : "Weekly"}</Text></Pressable>
              <Pressable onPress={() => { setScheduleMode("month"); setPeriodOffset(0); }} style={calendarStyles.button}><Text style={calendarStyles.buttonText}>{locale === "ar" ? "الشهر" : "Monthly"}</Text></Pressable>
            </View>
            <View style={calendarStyles.row}>
              <Pressable onPress={() => setPeriodOffset(x => x - 1)} accessibilityLabel="Previous period"><Text style={calendarStyles.arrow}>‹</Text></Pressable>
              <Text style={calendarStyles.period}>{scheduleDays.length ? scheduleDays[0].date + " – " + scheduleDays[scheduleDays.length - 1].date : ""}</Text>
              <Pressable onPress={() => setPeriodOffset(x => x + 1)} accessibilityLabel="Next period"><Text style={calendarStyles.arrow}>›</Text></Pressable>
            </View>
            <ScrollView style={{ flex: 1 }}>
              {scheduleDays.map(item => (
                <View key={item.key} style={calendarStyles.day}>
                  <Text style={calendarStyles.date}>{item.date}{item.key === todayKey ? " • Today" : ""}</Text>
                  <View style={calendarStyles.row}>
                    {PRAYER_KEYS.map(prayer => <View key={prayer} style={{ flex: 1, alignItems: "center" }}>
                      <Text style={calendarStyles.prayer}>{NAMES[prayer][locale]}</Text>
                      <Text style={calendarStyles.time}>{prayerTimes[item.key]?.[prayer] ? formatPrayerTime(prayerTimes[item.key][prayer], locale) : "—"}</Text>
                    </View>)}
                  </View>
                </View>
              ))}
              <Text style={calendarStyles.note}>{locale === "ar" ? "— يعني عدم توفر بيانات هذا اليوم." : "— means the day's schedule is unavailable."}</Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.heading}>{next?.isTomorrow ? (locale === "ar" ? "مواقيت الصلاة" : "Prayer Times") : (locale === "ar" ? "مواقيت الصلاة اليوم" : "Today’s Prayer Times")}</Text>
          <View style={[styles.scheduleControls, locale === "ar" && styles.scheduleControlsRtl]}>
            <ScheduleControl testID="home-prayer-layout" label={locale === "ar" ? "التخطيط" : "Layout"}
              icon={cardLayout === "stacked" || !fitsAcross ? "stacked" : "columns"}
              accessibilityLabel={locale === "ar" ? "تبديل تخطيط الصلاة" : "Switch prayer layout"}
              currentLayout={cardLayout === "five-across" && fitsAcross ? (locale === "ar" ? "أفقي" : "Five across") : (locale === "ar" ? "رأسي" : "Stacked")}
              onPress={toggleLayout} />
            <ScheduleControl testID="home-prayer-weekly" label={locale === "ar" ? "أسبوعي" : "Weekly"} icon="week"
              accessibilityLabel={locale === "ar" ? "عرض الأسبوع" : "Show Weekly"}
              onPress={() => { setScheduleMode("week"); setPeriodOffset(0); }} />
            <ScheduleControl testID="home-prayer-monthly" label={locale === "ar" ? "شهري" : "Monthly"} icon="month"
              accessibilityLabel={locale === "ar" ? "عرض الشهر" : "Show Monthly"}
              onPress={() => { setScheduleMode("month"); setPeriodOffset(0); }} />
          </View>
          <Text style={styles.hint}>{locale === "ar" ? "جميع الصلوات الخمس في مكان واحد" : "All five daily prayers at a glance"}</Text>
        </View>

        {cardLayout === "five-across" && !fitsAcross ? (
          <Text accessibilityLiveRegion="polite" style={styles.fitNotice}>{locale === "ar" ? "سيظهر التخطيط الأفقي عندما تتوفر مساحة كافية." : "Five across will return when there’s enough room."}</Text>
        ) : null}
        {today && cardLayout === "five-across" && fitsAcross ? <View style={styles.compactRow}>
          {PRAYER_KEYS.map(prayer => {
            const active = next?.prayer === prayer;
            const tomorrow = Boolean(active && next?.isTomorrow);
            const hot = active && urgent;
            const label = NAMES[prayer][locale];
            const time = formatPrayerTime(tomorrow && next ? next.time : today[prayer], locale);
            const alertOn = preferences[prayer].athan;
            return <Animated.View key={prayer} style={[styles.compactCard, active && styles.compactActive, hot && { borderColor: warningBorder, borderWidth: 2 }]}>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: active, checked: alertOn }} accessibilityLabel={`${label}, ${time}${tomorrow ? (locale === "ar" ? "، غداً" : ", tomorrow") : ""}`} onPress={() => onTogglePrayer(prayer)} style={styles.compactPress}>
                <Text style={[styles.toolGlyph, active && styles.activeText]}>{GLYPHS[prayer]}</Text>
                <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.compactLabel, active && styles.activeText]}>{label}</Text>
                <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.compactTime, active && styles.activeText]}>{time}</Text>
                {tomorrow ? <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.toolCaption, styles.activeSubText]}>{locale === "ar" ? "غداً" : "Tomorrow"}</Text> : null}
                <Text style={[styles.toolCaption, active && styles.activeSubText]}>{alertOn ? "♪" : "–"}</Text>
              </Pressable>
            </Animated.View>;
          })}
        </View> : today ? PRAYER_KEYS.map((prayer, index) => {
          const active = next?.prayer === prayer;
          const muted = !preferences[prayer].athan;
          const rowUrgent = active && urgent;
          const rowStyle = [
            styles.prayerRow,
            active && styles.prayerRowActive,
            rowUrgent && styles.prayerRowUrgent,
            index === PRAYER_KEYS.length - 1 && styles.prayerRowLast
          ];
          const row = (
            <>
              <PrayerIcon prayer={prayer} active={active} />
              <View style={styles.nameBlock}>
                <View style={styles.nameTopRow}>
                  <Text style={[styles.prayerEnglish, active && styles.activeText]}>{NAMES[prayer].en}</Text>
                  {active ? <View style={[styles.nextBadge, rowUrgent && styles.nextBadgeUrgent]}><Text style={[styles.nextBadgeText, rowUrgent && styles.nextBadgeUrgentText]}>{rowUrgent ? (locale === "ar" ? "قريباً" : "SOON") : (locale === "ar" ? "القادمة" : "NEXT")}</Text></View> : null}
                </View>
                <Text style={[styles.prayerArabic, active && styles.activeSubText]}>{NAMES[prayer].ar}</Text>
              </View>
              <View style={styles.prayerTimeBlock}>
                <Text style={[styles.prayerTime, active && styles.activeText]}>{formatPrayerTime(active && next?.isTomorrow ? next.time : today[prayer], locale)}</Text>
                {active && next?.isTomorrow ? <Text style={[styles.rowCountdown, rowUrgent && styles.rowCountdownUrgent]}>{locale === "ar" ? "غداً" : "Tomorrow"}</Text> : null}
                {active && next ? <Text style={[styles.rowCountdown, rowUrgent && styles.rowCountdownUrgent]}>{locale === "ar" ? "متبقي " : "in "}{compactCountdown(next.secondsRemaining)}</Text> : null}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${NAMES[prayer].en} ${muted ? "Adhan muted" : "Adhan on"}`}
                onPress={() => onTogglePrayer(prayer)}
                style={({ pressed }) => [styles.audioButton, active && styles.audioButtonActive, muted && styles.audioButtonMuted, pressed && styles.pressed]}
              >
                <Text style={[styles.audioIcon, active && styles.audioIconActive, muted && styles.audioMuted]}>♪</Text>
              </Pressable>
            </>
          );
          return rowUrgent ? (
            <Animated.View key={prayer} style={[rowStyle, { borderColor: warningBorder, shadowOpacity: warningShadow }]}>{row}</Animated.View>
          ) : (
            <View key={prayer} style={rowStyle}>{row}</View>
          );
        }) : <Text style={styles.empty}>{locale === "ar" ? "لا يوجد جدول صلاة متاح اليوم." : "No prayer schedule is available today."}</Text>}
      </View>

      <View style={styles.quickRow}>
        <Pressable accessibilityRole="button" onPress={onOpenQibla} style={({ pressed }) => [styles.quickTile, pressed && styles.pressed]}>
          <Text accessible={false} style={styles.quickGlyph}>🧭</Text>
          <Text style={styles.quickLabel}>{locale === "ar" ? "بوصلة القبلة" : "Qibla Compass"}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onOpenCalendar} style={({ pressed }) => [styles.quickTile, pressed && styles.pressed]}>
          <Text accessible={false} style={styles.quickGlyph}>🗓️</Text>
          <Text style={styles.quickLabel}>{locale === "ar" ? "التقويم الإسلامي" : "Islamic Calendar"}</Text>
        </Pressable>
      </View>
    </>
  );
}

const green = "#075f4a";
const deepGreen = "#034b3d";
const gold = "#d7b45e";
const cream = "#f7f3e8";
const warningRed = "#d83838";

const styles = StyleSheet.create({
  nextCard: { marginTop: 14, minHeight: 148, borderRadius: 28, backgroundColor: "#edf5f0", borderWidth: 3, borderColor: gold, overflow: "hidden", flexDirection: "row", alignItems: "stretch", shadowColor: "#0b5b47", shadowOpacity: 0.20, shadowRadius: 16, shadowOffset: { width: 0, height: 7 }, elevation: 7 },
  nextCardUrgent: { borderWidth: 3, shadowColor: warningRed, shadowRadius: 14, elevation: 8 },
  nextAccent: { width: 24, backgroundColor: green },
  nextAccentUrgent: { backgroundColor: warningRed },
  nextCopy: { flex: 1, minWidth: 132, paddingVertical: 17, paddingLeft: 16, paddingRight: 8, justifyContent: "center" },
  nextEyebrow: { color: "#8e7137", fontSize: 8, fontWeight: "900", letterSpacing: 1.3 },
  nextNameRow: { flexDirection: "column", alignItems: "flex-start", gap: 2, marginTop: 5 },
  nextArabic: { color: deepGreen, fontSize: 27, fontWeight: "900" },
  nextEnglish: { color: "#9c7a35", fontSize: 14, fontWeight: "900" },
  nextTime: { color: deepGreen, fontSize: 18, fontWeight: "900", marginTop: 5 },
  urgentText: { color: warningRed },
  urgentTitle: { color: "#a91f1f" },
  tomorrowTag: { alignSelf: "flex-start", marginTop: 5, color: green, backgroundColor: "#e8f2ed", borderRadius: 99, paddingHorizontal: 8, paddingVertical: 3, fontSize: 8, fontWeight: "900", overflow: "hidden" },
  countdownCard: { width: 174, marginVertical: 11, marginRight: 11, marginLeft: 5, borderRadius: 22, backgroundColor: "#fffaf0", borderWidth: 1, borderColor: "#dfc987", paddingHorizontal: 9, justifyContent: "center" },
  countdownCardUrgent: { backgroundColor: "#fff4f2", borderColor: "#e79a94", borderWidth: 2 },
  countdownHeading: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginBottom: 7 },
  hourglass: { fontSize: 14 },
  countdownLabel: { color: "#705b31", fontSize: 8, fontWeight: "900", letterSpacing: .8 },
  countdownRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "center" },
  countUnit: { minWidth: 39, alignItems: "center" },
  countNumber: { color: deepGreen, fontSize: 24, fontWeight: "900", fontVariant: ["tabular-nums"] },
  countNumberUrgent: { color: warningRed },
  countLabel: { color: "#72817b", fontSize: 7, fontWeight: "800", marginTop: 2 },
  colon: { color: "#b9933d", fontSize: 21, fontWeight: "900", marginHorizontal: 1 },
  sectionCard: { marginTop: 15, borderRadius: 25, backgroundColor: "#fffdf8", borderWidth: 1, borderColor: "#dfd9ca", padding: 12, overflow: "hidden" },
  sectionHeader: { paddingHorizontal: 5, paddingTop: 3, paddingBottom: 11 },
  heading: { color: deepGreen, fontSize: 20, fontWeight: "900" },
  hint: { color: "#7f8a85", fontSize: 9.5, marginTop: 3 },
  scheduleControls: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  scheduleControlsRtl: { flexDirection: "row-reverse" },
  scheduleControl: { flex: 1, minWidth: 76, minHeight: 53, paddingHorizontal: 6, paddingVertical: 7, gap: 4, alignItems: "center", justifyContent: "center", borderRadius: 12, borderWidth: 1, borderColor: "#ccded5", backgroundColor: "#f1f7f3" },
  scheduleControlPressed: { backgroundColor: "#deeee6" },
  scheduleControlLabel: { color: deepGreen, fontSize: 11, fontWeight: "700", textAlign: "center" },
  scheduleIcon: { width: 20, height: 18, borderWidth: 1.5, borderColor: green, borderRadius: 3, overflow: "hidden" },
  layoutIconBody: { flex: 1, gap: 2, padding: 2 },
  layoutIconColumns: { flexDirection: "row" },
  layoutIconPanel: { flex: 1, minWidth: 0, minHeight: 0, backgroundColor: green, borderRadius: 1 },
  calendarIcon: { height: 19 },
  calendarIconHeader: { height: 4, backgroundColor: "#dbece4", borderBottomColor: green, borderBottomWidth: 1 },
  calendarIconBody: { flex: 1, justifyContent: "center", gap: 2 },
  calendarIconRow: { flexDirection: "row", justifyContent: "center", gap: 2 },
  calendarIconCell: { width: 2.5, height: 2.5, borderRadius: 0.6, backgroundColor: green },
  toolGlyph: { fontSize: 19, fontWeight: "800", color: deepGreen, textAlign: "center" },
  toolCaption: { fontSize: 8, fontWeight: "800", color: deepGreen, textAlign: "center" },
  fitNotice: { color: "#4f6860", fontSize: 12, paddingBottom: 6 },
  compactRow: { flexDirection: "row", gap: 4 },
  compactCard: { flex: 1, minWidth: 0, backgroundColor: "#edf5f1", borderColor: "#cedfd7", borderWidth: 1, borderRadius: 12 },
  compactActive: { backgroundColor: green, borderColor: green },
  compactPress: { flex: 1, paddingVertical: 6, paddingHorizontal: 2, alignItems: "stretch", justifyContent: "center" },
  compactLabel: { color: deepGreen, textAlign: "center", fontSize: 10, fontWeight: "800" },
  compactTime: { color: deepGreen, textAlign: "center", fontSize: 11, fontWeight: "900", marginTop: 3 },
  prayerRow: { minHeight: 82, flexDirection: "row", alignItems: "center", paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: "#ece7db", borderRadius: 18 },
  prayerRowActive: { backgroundColor: green, borderBottomColor: green, marginVertical: 3, shadowColor: "#0b4639", shadowOpacity: 0.13, shadowRadius: 7, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  prayerRowUrgent: { backgroundColor: "#7c2020", borderWidth: 3, borderBottomWidth: 3, shadowColor: warningRed, shadowRadius: 12, elevation: 7 },
  prayerRowLast: { borderBottomWidth: 0 },
  iconShell: { width: 50, height: 50, borderRadius: 17, backgroundColor: "#edf3ef", alignItems: "center", justifyContent: "center", marginRight: 11 },
  iconShellActive: { backgroundColor: "rgba(215,180,94,.16)", borderWidth: 1, borderColor: "rgba(215,180,94,.55)" },
  iconGlyph: { color: "#a98334", fontSize: 27, lineHeight: 30 },
  iconGlyphActive: { color: "#f1d789" },
  iconLine: { width: 27, height: 2, borderRadius: 1, backgroundColor: "#a98334", marginTop: -2 },
  iconLineActive: { backgroundColor: "#f1d789" },
  nameBlock: { flex: 1, minWidth: 92 },
  nameTopRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  prayerEnglish: { color: deepGreen, fontSize: 16, fontWeight: "900" },
  prayerArabic: { color: "#73817c", fontSize: 12, fontWeight: "800", marginTop: 2 },
  nextBadge: { borderRadius: 99, backgroundColor: gold, paddingHorizontal: 6, paddingVertical: 2 },
  nextBadgeText: { color: deepGreen, fontSize: 6.5, fontWeight: "900", letterSpacing: .6 },
  nextBadgeUrgent: { backgroundColor: "#ffd8d3" },
  nextBadgeUrgentText: { color: "#9f1f1f" },
  prayerTimeBlock: { minWidth: 96, alignItems: "flex-end", marginRight: 10 },
  prayerTime: { textAlign: "right", color: deepGreen, fontSize: 20, fontWeight: "900" },
  rowCountdown: { color: "#c8ded7", fontSize: 8.5, fontWeight: "900", marginTop: 2, fontVariant: ["tabular-nums"] },
  rowCountdownUrgent: { color: "#ffd5d1", fontSize: 10 },
  activeText: { color: "#fff" },
  activeSubText: { color: "#c8ded7" },
  audioButton: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: "#bfd3ca", backgroundColor: "#edf5f1", alignItems: "center", justifyContent: "center" },
  audioButtonActive: { borderColor: "rgba(255,255,255,.7)", backgroundColor: "rgba(255,255,255,.10)" },
  audioButtonMuted: { backgroundColor: "#f3ede3", borderColor: "#ddd0bd" },
  audioIcon: { color: green, fontSize: 20, fontWeight: "900" },
  audioIconActive: { color: "#fff" },
  audioMuted: { opacity: .4 },
  pressed: { opacity: .72, transform: [{ scale: .985 }] },
  empty: { color: "#74817c", padding: 18, textAlign: "center" },
  quickRow: { flexDirection: "row", gap: 10, marginTop: 13 },
  quickTile: { flex: 1, minHeight: 96, padding: 10, borderRadius: 22, backgroundColor: "#eef5f1", borderWidth: 1, borderColor: "#cedfd7", alignItems: "center", justifyContent: "center", gap: 6 },
  quickGlyph: { fontSize: 33 },
  quickLabel: { color: deepGreen, fontSize: 13, fontWeight: "900", textAlign: "center" },
  qiblaCard: { marginTop: 13, minHeight: 76, borderRadius: 22, backgroundColor: "#eef5f1", borderWidth: 1, borderColor: "#cedfd7", paddingHorizontal: 13, flexDirection: "row", alignItems: "center", gap: 10 },
  qiblaIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: green, alignItems: "center", justifyContent: "center" },
  qiblaEmoji: { fontSize: 23 },
  qiblaCopy: { flex: 1 },
  qiblaEyebrow: { color: "#9a7835", fontSize: 7, fontWeight: "900", letterSpacing: 1 },
  qiblaTitle: { color: deepGreen, fontSize: 14, fontWeight: "900", marginTop: 2 },
  qiblaBearing: { alignItems: "center", minWidth: 45 },
  qiblaBearingValue: { color: deepGreen, fontSize: 14, fontWeight: "900" },
  qiblaBearingDir: { color: "#7e8b86", fontSize: 8, fontWeight: "800" },
  chevron: { color: deepGreen, fontSize: 28 }
});

const calendarStyles = StyleSheet.create({
  button: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: "#a7c8b8", backgroundColor: "#eaf5ee" },
  buttonText: { fontSize: 12, fontWeight: "800", color: "#075f4a" },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: { height: "87%", backgroundColor: "#fffdf8", padding: 17, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 20, fontWeight: "900", color: "#034b3d" },
  close: { fontSize: 28, color: "#034b3d" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 7, marginVertical: 9 },
  arrow: { fontSize: 28, color: "#075f4a", paddingHorizontal: 16 },
  period: { fontSize: 12, fontWeight: "800", color: "#034b3d", textAlign: "center", flex: 1 },
  day: { padding: 12, borderWidth: 1, borderColor: "#e0e9e4", borderRadius: 12, backgroundColor: "#fff", marginBottom: 7 },
  date: { color: "#075f4a", fontWeight: "900", marginBottom: 5 },
  prayer: { fontSize: 10, color: "#60796b", fontWeight: "700" },
  time: { fontSize: 10, color: "#173f35", fontWeight: "800", textAlign: "center", marginTop: 4 },
  note: { textAlign: "center", color: "#7b8984", fontSize: 11, padding: 12 }
});
