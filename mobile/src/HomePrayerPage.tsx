import { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions
} from "react-native";
import * as Clipboard from "expo-clipboard";
import type { PrayerAlertPreferences } from "./alertPreferences";
import { islamicDateLabelForEvent, islamicEventCountdown, type IslamicEventOccurrence } from "./islamicEvents";
import DailyIslamicCards from "./DailyIslamicCards";
import type { LoadedPrayerTimes } from "./prayerData";
import { addDateDays, dateKeyInZone, formatPrayerTime, localToDateInZone } from "./time";
import { PRAYER_KEYS, type PrayerKey } from "./types";
import { findNearbyMosques, type MosqueRow } from "./NearbyMosquesPage";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { loadShowNearestMosqueOnHome, subscribeShowNearestMosqueOnHome } from "./nearestMosquePreference";

type Locale = "en" | "ar";

type Props = {
  locale: Locale;
  context: LoadedPrayerTimes | null;
  refreshing: boolean;
  alertsEnabled: boolean;
  alertPreferencesBusy: boolean;
  preferences: PrayerAlertPreferences;
  scheduledCount: number;
  onRefresh: () => Promise<void> | void;
  onMenu: () => void;
  onToggleLocale: () => void;
  onOpenQibla: () => void;
  onOpenEvents: () => void;
  nextIslamicEvent: IslamicEventOccurrence | null;
  nextIslamicDays: number | null;
  onOpenAlerts: () => void;
  onOpenEmailAlerts?: () => void;
  onToggleAlerts: (enabled: boolean) => void;
  onChangePreferences: (next: PrayerAlertPreferences) => void;
  onTogglePrayerAudio: (prayer: PrayerKey) => void;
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

const PRAYER_LAYOUT_KEY = "hassoun:home-prayer-layout:v1";
type PrayerLayout = "stacked" | "five-across";
const LAYOUTS: PrayerLayout[] = ["stacked", "five-across"];
const LAYOUT_NAMES = {
  stacked: { en: "Stacked", ar: "قائمة" },
  "five-across": { en: "Five across", ar: "صف واحد" }
};

let pendingPrayerLayoutSave: Promise<void> = Promise.resolve();

function usePrayerLayout() {
  const [layout, setLayout] = useState<PrayerLayout>("stacked");
  const changed = useRef(false);
  useEffect(() => {
    let alive = true;
    void pendingPrayerLayoutSave.then(() => AsyncStorage.getItem(PRAYER_LAYOUT_KEY)).then(saved => {
      if (alive && !changed.current && (saved === "stacked" || saved === "five-across")) setLayout(saved);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  function select(value: PrayerLayout) {
    changed.current = true;
    setLayout(value);
    // Preserve the last selection even when taps happen faster than storage writes.
    pendingPrayerLayoutSave = pendingPrayerLayoutSave
      .then(() => AsyncStorage.setItem(PRAYER_LAYOUT_KEY, value))
      .catch(() => AsyncStorage.setItem(PRAYER_LAYOUT_KEY, value))
      .catch(() => {});
  }
  return { layout, select };
}

function UrgentPrayerBorder({ opacity, radius }: { opacity: Animated.Value; radius: number }) {
  return <Animated.View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
    style={[styles.urgentBorder, { opacity, borderRadius: radius }]} />;
}

function PrayerShortcutIcon({ kind }: { kind: "layout" | "week" | "month" }) {
  const calendar = kind !== "layout";
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.shortcutGlyph}>
      {calendar ? <>
        <View style={styles.shortcutCalendarRule} />
        <View style={[styles.shortcutCalendarRing, { left: 4 }]} />
        <View style={[styles.shortcutCalendarRing, { right: 4 }]} />
        {Array.from({ length: kind === "week" ? 3 : 6 }, (_, i) => (
          <View key={i} style={[styles.shortcutCalendarDot, { left: 4 + (i % 3) * 5, top: (kind === "week" ? 9 : 7) + Math.floor(i / 3) * 5 }]} />
        ))}
      </> : <>
        <View style={styles.shortcutLayoutRule} />
        <View style={[styles.shortcutCalendarRule, { top: 5, left: 10, width: 7 }]} />
        <View style={[styles.shortcutCalendarRule, { top: 11, left: 10, width: 7 }]} />
      </>}
    </View>
  );
}

function nextPrayer(context: LoadedPrayerTimes, now: Date) {
  const zone = context.location.timezone;
  const currentKey = dateKeyInZone(now, zone);
  for (let offset = 0; offset <= 7; offset += 1) {
    const key = addDateDays(currentKey, offset);
    const day = context.prayerTimes[key];
    if (!day) continue;
    for (const prayer of PRAYER_KEYS) {
      const target = localToDateInZone(key, day[prayer], zone);
      const deltaMs = target.getTime() - now.getTime();
      if (deltaMs > 0) return { prayer, time: day[prayer], secondsRemaining: Math.ceil(deltaMs / 1000), tomorrow: key !== currentKey };
    }
  }
  return null;
}

function countdownParts(total: number) {
  const seconds = Math.max(0, Math.floor(total));
  return {
    h: String(Math.floor(seconds / 3600)).padStart(2, "0"),
    m: String(Math.floor((seconds % 3600) / 60)).padStart(2, "0"),
    s: String(seconds % 60).padStart(2, "0")
  };
}

function hijriLabel(date: Date, locale: Locale, timeZone: string) {
  try {
    return new Intl.DateTimeFormat(locale === "ar" ? "ar-u-ca-islamic-umalqura" : "en-u-ca-islamic-umalqura", {
      day: "numeric", month: "long", year: "numeric", timeZone
    }).format(date);
  } catch { return ""; }
}

function mosqueDistanceLabel(distanceKm: number, locale: Locale) {
  if (distanceKm < 1) {
    const metres = Math.max(50, Math.round(distanceKm * 1000 / 50) * 50);
    return locale === "ar" ? `${metres} م` : `${metres} m away`;
  }
  const km = distanceKm < 10 ? distanceKm.toFixed(1) : Math.round(distanceKm).toString();
  return locale === "ar" ? `${km} كم` : `${km} km away`;
}

export default function HomePrayerPage({
  locale,
  context,
  refreshing,
  preferences,
  onRefresh,
  onMenu,
  onToggleLocale,
  onOpenQibla,
  onOpenEvents,
  nextIslamicEvent,
  nextIslamicDays,
  onOpenEmailAlerts,
  onTogglePrayerAudio
}: Props) {
  const now = new Date();
  const zone = context?.location.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const todayKey = dateKeyInZone(now, zone);
  const today = context?.prayerTimes[todayKey];
  const next = useMemo(() => context ? nextPrayer(context, now) : null, [context, todayKey, Math.floor(now.getTime() / 1000)]);
  const countdown = next ? countdownParts(next.secondsRemaining) : null;
  const { layout, select } = usePrayerLayout();
  const { width, fontScale } = useWindowDimensions();
  // Temporarily use the stacked layout when tiles would truncate; never overwrite the saved choice.
  const fitsAcross = width - 32 >= 324 * Math.max(1, fontScale);
  const across = layout === "five-across" && fitsAcross;
  const urgent = !!next && next.secondsRemaining > 0 && next.secondsRemaining <= 600;
  const [reduceMotion, setReduceMotion] = useState(true);
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let alive = true;
    let receivedChange = false;
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", value => {
      receivedChange = true;
      setReduceMotion(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (alive && !receivedChange) setReduceMotion(value);
    }).catch(() => {});
    return () => { alive = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    pulse.setValue(1);
    if (!urgent || reduceMotion) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 0.44, duration: 900, useNativeDriver: true, isInteraction: false }),
      Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true, isInteraction: false })
    ]));
    animation.start();
    return () => animation.stop();
  }, [urgent, reduceMotion, pulse]);
  const shortDate = new Intl.DateTimeFormat(locale === "ar" ? "ar-CA" : "en-CA", {
    weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: zone
  }).format(now);
  const hijri = hijriLabel(now, locale, zone);

  // HASSOUN_RELEASE_WEEK_MONTH_V1045
  const [scheduleMode, setScheduleMode] = useState<"week" | "month" | null>(null);
  const [scheduleOffset, setScheduleOffset] = useState(0);
  const [layoutPickerOpen, setLayoutPickerOpen] = useState(false);
  // Date-only keys are deliberately calculated in UTC, avoiding a Windsor
  // timezone shift on the first of the month.
  const scheduleDays = useMemo(() => {
    if (!scheduleMode) return [] as string[];
    const [y, m, d] = todayKey.split("-").map(Number);
    const base = new Date(Date.UTC(y, m - 1, d, 12));
    if (scheduleMode === "week") {
      const weekday = (base.getUTCDay() + 6) % 7;
      base.setUTCDate(base.getUTCDate() - weekday + scheduleOffset * 7);
    } else {
      base.setUTCDate(1);
      base.setUTCMonth(base.getUTCMonth() + scheduleOffset);
    }
    const count = scheduleMode === "week" ? 7 : new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
    return Array.from({ length: count }, (_, index) => {
      const day = new Date(base.getTime());
      day.setUTCDate(base.getUTCDate() + index);
      return [day.getUTCFullYear(), String(day.getUTCMonth() + 1).padStart(2, "0"), String(day.getUTCDate()).padStart(2, "0")].join("-");
    });
  }, [scheduleMode, scheduleOffset, todayKey]);

  const [nearestMosqueEnabled, setNearestMosqueEnabled] = useState(false);
  const [nearestMosque, setNearestMosque] = useState<MosqueRow | null>(null);
  const [nearestMosqueState, setNearestMosqueState] = useState<"idle" | "loading" | "empty" | "error">("idle");
  const nearestMosqueCarX = useRef(new Animated.Value(0)).current;

  // HASSOUN_NEAREST_MOSQUE_CAR_ANIMATION_V1
  useEffect(() => {
    if (!nearestMosqueEnabled) {
      nearestMosqueCarX.setValue(0);
      return;
    }
    const drive = Animated.loop(Animated.sequence([
      Animated.timing(nearestMosqueCarX, { toValue: 9, duration: 850, useNativeDriver: true }),
      Animated.timing(nearestMosqueCarX, { toValue: 0, duration: 850, useNativeDriver: true })
    ]));
    drive.start();
    return () => drive.stop();
  }, [nearestMosqueEnabled, nearestMosqueCarX]);

  useEffect(() => {
    let alive = true;
    void loadShowNearestMosqueOnHome().then((enabled) => { if (alive) setNearestMosqueEnabled(enabled); });
    const unsubscribe = subscribeShowNearestMosqueOnHome(setNearestMosqueEnabled);
    return () => { alive = false; unsubscribe(); };
  }, []);

  useEffect(() => {
    let alive = true;
    if (!nearestMosqueEnabled || !context) {
      setNearestMosque(null);
      setNearestMosqueState("idle");
      return () => { alive = false; };
    }
    setNearestMosqueState("loading");
    void AsyncStorage.getItem("hassoun:nearest-mosque:last-good").then(raw => {
      if (!alive || !raw) return;
      try {
        const saved = JSON.parse(raw) as { latitude: number; longitude: number; mosque: MosqueRow };
        const km = Math.hypot((saved.latitude - context.location.latitude) * 111, (saved.longitude - context.location.longitude) * 82);
        if (km <= 2 && saved.mosque && saved.mosque.name && Number.isFinite(saved.mosque.distanceKm)) {
          setNearestMosque(current => current || saved.mosque);
        }
      } catch {}
    }).catch(() => {});
    void Promise.race([
      findNearbyMosques(context.location.latitude, context.location.longitude),
      new Promise<MosqueRow[]>((_, reject) => setTimeout(() => reject(new Error("MOSQUE_SEARCH_TIMEOUT")), 12000))
    ])
      .then((rows) => {
        if (!alive) return;
        if (rows.length) {
          const closest = rows[0];
          setNearestMosque(closest);
          setNearestMosqueState("idle");
          void AsyncStorage.setItem("hassoun:nearest-mosque:last-good", JSON.stringify({
            latitude: context.location.latitude, longitude: context.location.longitude,
            mosque: closest
          })).catch(() => {});
        } else {
          setNearestMosqueState("empty");
        }
      })
      .catch(() => {
        if (!alive) return;
        // Retain last verified nearest mosque when provider is temporarily down.
        setNearestMosqueState("error");
      });
    return () => { alive = false; };
  }, [nearestMosqueEnabled, context?.location.latitude, context?.location.longitude, context?.calculatedAt]);

  const openNearestMosqueActions = () => {
    if (!nearestMosque) return;
    const distance = mosqueDistanceLabel(nearestMosque.distanceKm, locale);
    const copyValue = `${nearestMosque.name}
${nearestMosque.displayName}
${distance}`;
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${nearestMosque.latitude},${nearestMosque.longitude}`;
    Alert.alert(
      nearestMosque.name,
      distance,
      [
        { text: locale === "ar" ? "فتح في الخرائط" : "Open with Maps", onPress: () => { void Linking.openURL(mapsUrl); } },
        { text: locale === "ar" ? "نسخ" : "Copy", onPress: () => { void Clipboard.setStringAsync(copyValue); } },
        { text: locale === "ar" ? "إلغاء" : "Cancel", style: "cancel" }
      ]
    );
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      alwaysBounceVertical
      overScrollMode="always"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void onRefresh(); }} progressViewOffset={8} enabled />}
    >
      <View style={styles.header}>
        <Pressable onPress={onMenu} style={styles.menuButton}><Text style={styles.menuIcon}>☰</Text></Pressable>
        <Image source={require("../assets/hassoun-logo.png")} style={styles.headerLogo} />
        <View style={styles.brandText}>
          <Text style={styles.title}>Hassoun</Text>
          <Text numberOfLines={1} style={styles.subtitle}>📍 {context?.location.label || (locale === "ar" ? "جارٍ تحميل الموقع" : "Loading location…")} • {locale === "ar" ? "مواقيت الصلاة" : "Prayer Times"}</Text>
        </View>
        <Pressable onPress={onToggleLocale} style={styles.languageButton}><Text style={styles.languageText}>{locale === "en" ? "AR" : "EN"}</Text></Pressable>
      </View>

      <DailyIslamicCards locale={locale} date={now} timeZone={zone} todayCard={(
        <View style={styles.dateHero}>
        <View style={styles.dateCopy}>
          <Text style={styles.dateEyebrow}>{locale === "ar" ? "اليوم" : "TODAY"}</Text>
          <Text style={styles.datePrimary}>{shortDate}</Text>
          {hijri ? <Text style={styles.dateHijri}>🌙 {hijri}</Text> : null}
          <View style={styles.syncRow}>
            <View style={[styles.syncDot, !context?.live && styles.syncDotSaved]} />
            <Text style={styles.syncText}>{context ? (context.location.source === "windsor_islamic_association" ? "Windsor Islamic Association • official Adhan time" : context.location.source === "aladhan" ? "Local Adhan calculation • device location" : "Saved prayer schedule") : "Opening saved prayer schedule…"}</Text>
          </View>
        </View>
      </View>
      )} />

      {!context ? <View style={styles.loadingCard}><ActivityIndicator size="small" /><Text style={styles.loadingText}>{locale === "ar" ? "جارٍ فتح مواقيت الصلاة…" : "Opening prayer times…"}</Text></View> : null}

      {next ? (
        <View style={styles.nextCard} testID="home-next-prayer-hero">
          <View style={styles.nextLeft}>
            <Text style={styles.eyebrow}>{locale === "ar" ? "الصلاة القادمة" : "NEXT PRAYER"}</Text>
            <View style={styles.nameRow}><Text style={styles.nextArabic}>{NAMES[next.prayer].ar}</Text><Text style={styles.nextEnglish}>{NAMES[next.prayer].en}</Text></View>
            <Text style={styles.nextTime}>{formatPrayerTime(next.time, locale)}</Text>
            {next.tomorrow ? <Text style={styles.tomorrow}>{locale === "ar" ? "غداً" : "Tomorrow"}</Text> : null}
          </View>
          <View style={styles.countdownCard}>
            <Text style={styles.countdownTitle}>{locale === "ar" ? "الوقت المتبقي" : "TIME LEFT"}</Text>
            <View style={styles.countdownValues}>
              <View style={styles.countdownUnit}><Text style={styles.countdownNumber}>{countdown?.h}</Text><Text style={styles.countdownLabel}>HRS</Text></View>
              <Text style={styles.colon}>:</Text>
              <View style={styles.countdownUnit}><Text style={styles.countdownNumber}>{countdown?.m}</Text><Text style={styles.countdownLabel}>MIN</Text></View>
              <Text style={styles.colon}>:</Text>
              <View style={styles.countdownUnit}><Text style={styles.countdownNumber}>{countdown?.s}</Text><Text style={styles.countdownLabel}>SEC</Text></View>
            </View>
          </View>
          {urgent && next.tomorrow ? <UrgentPrayerBorder opacity={pulse} radius={28} /> : null}
        </View>
      ) : null}

      <View style={styles.prayerSectionHeader}>
        <Text style={styles.sectionTitle}>{locale === "ar" ? "مواقيت الصلاة اليوم" : "Today’s Prayer Times"}</Text>
        <View style={styles.prayerShortcuts}>
          {(["layout", "week", "month"] as const).map(kind => (
            <Pressable key={kind} accessibilityRole="button"
              accessibilityLabel={kind === "layout" ? (locale === "ar" ? "تخطيط مواقيت الصلاة" : "Prayer layout") :
                kind === "week" ? (locale === "ar" ? "جدول الصلاة الأسبوعي" : "Weekly prayer schedule") : (locale === "ar" ? "جدول الصلاة الشهري" : "Monthly prayer schedule")}
              testID={`home-prayer-${kind}-shortcut`}
              onPress={() => { if (kind === "layout") setLayoutPickerOpen(true); else { setScheduleOffset(0); setScheduleMode(kind); } }}
              style={styles.prayerShortcut}>
              <PrayerShortcutIcon kind={kind} />
              <Text style={styles.scheduleShortcutText}>{kind === "layout" ? (locale === "ar" ? "التخطيط" : "Layout") :
                kind === "week" ? (locale === "ar" ? "الأسبوع" : "Week") : (locale === "ar" ? "الشهر" : "Month")}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <Text style={styles.sectionHint}>{next?.tomorrow
        ? (locale === "ar" ? "صلاة الغد القادمة معروضة أعلاه" : "Tomorrow’s next prayer is shown above")
        : (locale === "ar" ? "جميع الصلوات الخمس ظاهرة، والصلاة القادمة مميزة" : "All five prayers are shown; the next prayer is highlighted")}</Text>
      <Modal testID="home-layout-picker" visible={layoutPickerOpen} animationType="slide" transparent onRequestClose={() => setLayoutPickerOpen(false)}>
        <View style={scheduleStyles.backdrop}>
          <View accessibilityViewIsModal style={[scheduleStyles.sheet, styles.layoutSheet]}>
            <View style={scheduleStyles.top}>
              <Text style={scheduleStyles.heading}>{locale === "ar" ? "تخطيط مواقيت الصلاة" : "Prayer layout"}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={locale === "ar" ? "إغلاق" : "Close layout picker"} onPress={() => setLayoutPickerOpen(false)} hitSlop={10}>
                <Text style={scheduleStyles.close}>×</Text>
              </Pressable>
            </View>
            <Text style={styles.layoutSavedHint}>{locale === "ar" ? "يُحفظ اختيارك على هذا الجهاز." : "Your choice is saved on this device."}</Text>
            <View accessibilityRole="radiogroup" style={styles.layoutPicker}>
              {LAYOUTS.map(option => (
                <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: layout === option }}
                  testID={`home-prayer-layout-${option}`} onPress={() => { select(option); setLayoutPickerOpen(false); }}
                  style={[styles.layoutButton, layout === option && styles.layoutButtonSelected]}>
                  <View accessible={false} importantForAccessibility="no-hide-descendants"
                    style={[styles.layoutDiagram, option === "five-across" && styles.layoutDiagramAcross]}>
                    {[0, 1, 2, 3, 4].map(i => <View key={i} style={styles.layoutDiagramLine} />)}
                  </View>
                  <Text style={[styles.layoutButtonText, layout === option && styles.layoutButtonTextSelected]}>{LAYOUT_NAMES[option][locale]}</Text>
                  {layout === option ? <Text style={styles.layoutSelectedLabel}>{locale === "ar" ? "محدد" : "Selected"}</Text> : null}
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </Modal>
      {layout === "five-across" && !fitsAcross ? (
        <Text style={styles.sectionHint}>{locale === "ar" ? "يظهر الصف الواحد عند توفر مساحة كافية." : "Five across is saved. Showing stacked cards to fit your screen."}</Text>
      ) : null}

      <View testID="home-prayer-list" style={across ? [styles.prayerAcross, { direction: locale === "ar" ? "rtl" : "ltr" }] : styles.prayerList}>
        {today ? PRAYER_KEYS.map(prayer => {
          const active = next?.prayer === prayer && !next.tomorrow;
          const urgentRow = active && urgent;
          const muted = !preferences[prayer].athan;
          const time = formatPrayerTime(today[prayer], locale);
          const audioLabel = muted ? (locale === "ar" ? "مكتوم" : "MUTED") : (locale === "ar" ? "الأذان" : "ADHAN");
          const nextLabel = locale === "ar" ? "التالي" : "NEXT";
          if (across) {
            const parts = time.trim().split(/\s+/);
            const minutes = parts.shift();
            return (
              <Pressable key={prayer} testID={`home-prayer-tile-${prayer}`} accessibilityRole="button"
                accessibilityLabel={`${NAMES[prayer][locale]}, ${time}${active ? `, ${nextLabel}` : ""}, ${audioLabel}`}
                accessibilityHint={locale === "ar" ? "يفتح خيارات الأذان" : "Opens Adhan options"}
                onPress={() => Alert.alert(NAMES[prayer][locale], time, [
                  { text: locale === "ar" ? "إلغاء" : "Cancel", style: "cancel" },
                  { text: muted ? (locale === "ar" ? "تشغيل الأذان" : "Unmute Adhan") : (locale === "ar" ? "كتم الأذان" : "Mute Adhan"),
                    onPress: () => onTogglePrayerAudio(prayer) }
                ])}
                style={[styles.prayerTile, active && styles.prayerRowActive, urgentRow && styles.prayerUrgent]}>
                <Text style={[styles.tileGlyph, active && styles.activeGold]}>{GLYPHS[prayer]}</Text>
                <Text style={[styles.tileEnglish, active && styles.activeWhite]}>{NAMES[prayer].en}</Text>
                <Text style={[styles.tileArabic, active && styles.activeSub]}>{NAMES[prayer].ar}</Text>
                <Text style={[styles.tileTime, active && styles.activeWhite]}>{minutes}</Text>
                <Text style={[styles.tilePeriod, active && styles.activeSub]}>{parts.join(" ")}</Text>
                {active ? <Text style={styles.tileNext}>{nextLabel}</Text> : null}
                {urgentRow ? <UrgentPrayerBorder opacity={pulse} radius={13} /> : null}
              </Pressable>
            );
          }
          return (
            <View key={prayer} testID={`home-prayer-card-${prayer}`} style={[styles.prayerRow, active && styles.prayerRowActive, urgentRow && styles.prayerUrgent]}>
              <View style={[styles.glyphShell, active && styles.glyphShellActive]}><Text style={[styles.glyph, active && styles.activeGold]}>{GLYPHS[prayer]}</Text></View>
              <View style={styles.prayerNames}>
                <View style={styles.prayerNameLine}>
                  <Text style={[styles.prayerEnglish, active && styles.activeWhite]}>{NAMES[prayer].en}</Text>
                  {active ? <View style={styles.nextBadge}><Text style={styles.nextBadgeText}>{nextLabel}</Text></View> : null}
                </View>
                <Text style={[styles.prayerArabic, active && styles.activeSub]}>{NAMES[prayer].ar}</Text>
              </View>
              <Text style={[styles.prayerTime, active && styles.activeWhite]}>{time}</Text>
              <Pressable onPress={() => onTogglePrayerAudio(prayer)} style={[styles.audioButton, muted && styles.audioButtonMuted, active && !muted && styles.audioButtonActive]}>
                <Text style={[styles.audioText, muted && styles.audioTextMuted, active && !muted && styles.audioTextActive]}>{audioLabel}</Text>
              </Pressable>
              {urgentRow ? <UrgentPrayerBorder opacity={pulse} radius={19} /> : null}
            </View>
          );
        }) : <Text style={styles.empty}>{locale === "ar" ? "لا يوجد جدول صلاة متاح اليوم." : "No prayer schedule is available today."}</Text>}
      </View>
      {across && today ? <Text style={styles.sectionHint}>{locale === "ar" ? "اضغط على الصلاة لخيارات الأذان." : "Tap a prayer for Adhan options."}</Text> : null}

      <Modal testID="home-prayer-schedule" visible={scheduleMode !== null} animationType="slide" transparent onRequestClose={() => setScheduleMode(null)}>
        <View style={scheduleStyles.backdrop}>
          <View style={scheduleStyles.sheet}>
            <View style={scheduleStyles.top}>
              <Text style={scheduleStyles.heading}>{locale === "ar" ? "مواقيت الصلاة" : "Prayer Schedule"}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close schedule" onPress={() => setScheduleMode(null)}>
                <Text style={scheduleStyles.close}>×</Text>
              </Pressable>
            </View>
            <View style={scheduleStyles.buttons}>
              <Pressable accessibilityRole="button" onPress={() => { setScheduleMode("week"); setScheduleOffset(0); }} style={scheduleStyles.button}>
                <Text style={scheduleStyles.buttonText}>{locale === "ar" ? "الأسبوع" : "Weekly"}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => { setScheduleMode("month"); setScheduleOffset(0); }} style={scheduleStyles.button}>
                <Text style={scheduleStyles.buttonText}>{locale === "ar" ? "الشهر" : "Monthly"}</Text>
              </Pressable>
            </View>
            <View style={scheduleStyles.periodBar}>
              <Pressable accessibilityLabel="Previous period" onPress={() => setScheduleOffset(x => x - 1)}><Text style={scheduleStyles.arrow}>‹</Text></Pressable>
              <Text style={scheduleStyles.period}>{scheduleDays.length ? scheduleDays[0] + " – " + scheduleDays[scheduleDays.length - 1] : ""}</Text>
              <Pressable accessibilityLabel="Next period" onPress={() => setScheduleOffset(x => x + 1)}><Text style={scheduleStyles.arrow}>›</Text></Pressable>
            </View>
            <ScrollView style={scheduleStyles.list} contentContainerStyle={scheduleStyles.listContent}>
              {scheduleDays.map(date => (
                <View key={date} style={scheduleStyles.day}>
                  <Text style={scheduleStyles.date}>{date}{date === todayKey ? " • Today" : ""}</Text>
                  <View style={scheduleStyles.prayerRow}>
                    {PRAYER_KEYS.map(prayer => (
                      <View key={prayer} style={scheduleStyles.prayerColumn}>
                        <Text style={scheduleStyles.prayerName}>{NAMES[prayer][locale]}</Text>
                        <Text style={scheduleStyles.prayerTime}>{context?.prayerTimes[date]?.[prayer] ? formatPrayerTime(context.prayerTimes[date][prayer], locale) : "—"}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
              <Text style={scheduleStyles.note}>{locale === "ar" ? "— يعني عدم توفر بيانات لهذا اليوم." : "— means prayer times are not yet available for this date."}</Text>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <View testID="home-calendar-qibla-row" style={[styles.islamicToolsRow, { direction: locale === "ar" ? "rtl" : "ltr" }]}>
        <Pressable
          accessibilityRole="button"
          testID="home-next-islamic-event"
          onPress={onOpenEvents}
          style={({ pressed }) => [styles.homeEventCard, pressed && styles.homeEventPressed]}
        >
          <View style={styles.homeEventHeader}>
            <View accessible={false} style={styles.homeCalendarGlyph}><View style={styles.homeCalendarGlyphLine} /></View>
            <Text style={styles.homeEventLabel}>{locale === "ar" ? "التقويم الإسلامي" : "Islamic Calendar"}</Text>
            <Text accessible={false} style={styles.homeEventChevron}>{locale === "ar" ? "‹" : "›"}</Text>
          </View>
          {nextIslamicEvent && nextIslamicDays !== null ? (
            <>
              <Text style={styles.homeEventTitle}>{nextIslamicEvent.name[locale]}</Text>
              <Text style={styles.homeEventDate}>{new Intl.DateTimeFormat(locale === "ar" ? "ar-CA" : "en-CA", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }).format(new Date(`${nextIslamicEvent.dateKey}T12:00:00Z`))} • {islamicDateLabelForEvent(nextIslamicEvent, locale)}</Text>
              <Text style={styles.homeEventCountdown}>{islamicEventCountdown(nextIslamicDays, locale)}{nextIslamicDays > 0 ? locale === "ar" ? " متبقي" : " left" : ""}</Text>
              <Text style={styles.homeEventNote}>{nextIslamicEvent.note?.[locale] ?? (locale === "ar" ? "التواريخ الهجرية تقديرية" : "Estimated Hijri date")}</Text>
            </>
          ) : (
            <Text style={styles.homeEventDate}>{locale === "ar" ? "عرض المناسبات القادمة" : "View upcoming dates"}</Text>
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={locale === "ar" ? "افتح بوصلة القبلة" : "Open the Qibla compass"}
          testID="home-qibla-shortcut"
          onPress={onOpenQibla}
          style={({ pressed }) => [styles.qiblaCard, pressed && styles.homeEventPressed]}
        >
          <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.qiblaDial}>
            <View style={styles.qiblaDialInner} />
            <View style={[styles.qiblaTick, { top: 4, width: 2, height: 5 }]} />
            <View style={[styles.qiblaTick, { bottom: 4, width: 2, height: 5 }]} />
            <View style={[styles.qiblaTick, { left: 4, width: 5, height: 2 }]} />
            <View style={[styles.qiblaTick, { right: 4, width: 5, height: 2 }]} />
            <View style={styles.qiblaNeedle}>
              <View style={[styles.qiblaNeedleTip, { borderBottomWidth: 22, borderBottomColor: "#1b533b" }]} />
              <View style={[styles.qiblaNeedleTip, { borderTopWidth: 22, borderTopColor: "#a9c4ab" }]} />
            </View>
            <View style={styles.qiblaNeedlePivot} />
          </View>
          <Text style={styles.qiblaTitle}>{locale === "ar" ? "القبلة" : "Qibla"}</Text>
        </Pressable>
      </View>

      {onOpenEmailAlerts ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={locale === "ar" ? "تنبيهات الصلاة عبر البريد" : "Prayer email alerts"}
          testID="home-prayer-email-alerts"
          onPress={onOpenEmailAlerts}
          style={styles.dawahCard}
        >
          <View style={styles.dawahTop}>
            <View style={styles.dawahIcon}><Text style={styles.dawahIconText}>✉️</Text></View>
            <View style={styles.dawahCopy}>
              <Text style={styles.dawahEyebrow}>{locale === "ar" ? "دعوة • مواقيت الصلاة" : "DA’WAH • PRAYER EMAILS"}</Text>
              <Text style={styles.dawahTitle}>{locale === "ar" ? "تنبيهات الصلاة عبر البريد" : "Prayer email alerts"}</Text>
              <Text style={styles.dawahText}>{locale === "ar" ? "اختر الصلوات والأوقات التي تريد تلقي تنبيهات عنها." : "Choose which prayers to get emails for and when."}</Text>
            </View>
            <Text style={styles.chevron} accessible={false}>{locale === "ar" ? "‹" : "›"}</Text>
          </View>
        </Pressable>
      ) : null}

      {/* HASSOUN_BOTTOM_NEAREST_MOSQUE_CARD_V1 */}
      {nearestMosqueEnabled ? (
        <View style={styles.nearestMosqueCard}>
          <Animated.View style={[styles.nearestMosqueIcon, { transform: [{ translateX: nearestMosqueCarX }] }]}>
            <Text style={styles.nearestMosqueEmoji}>🚗</Text>
          </Animated.View>
          <View style={styles.nearestMosqueCopy}>
            <Text style={styles.nearestMosqueEyebrow}>{locale === "ar" ? "أقرب مسجد" : "NEAREST MOSQUE"}</Text>
            <Text numberOfLines={1} style={styles.nearestMosqueName}>
              {nearestMosque
                ? nearestMosque.name
                : nearestMosqueState === "loading"
                  ? (locale === "ar" ? "جارٍ البحث عن أقرب مسجد…" : "Finding the nearest mosque…")
                  : nearestMosqueState === "error"
                    ? (locale === "ar" ? "دليل المساجد غير متاح مؤقتاً" : "Mosque directory temporarily unavailable")
                    : (locale === "ar" ? "لم يتم العثور على مسجد قريب" : "No nearby mosque found")}
            </Text>
            <Text style={styles.nearestMosqueDistance}>
              {nearestMosque ? `🚗 ${mosqueDistanceLabel(nearestMosque.distanceKm, locale)}` : (locale === "ar" ? "يُحدّث من موقع GPS" : "Updates from your GPS location")}
            </Text>
          </View>
          <Pressable
            disabled={!nearestMosque}
            onPress={openNearestMosqueActions}
            style={[styles.mosqueActionButton, !nearestMosque && styles.mosqueActionButtonDisabled]}
            accessibilityRole="button"
            accessibilityLabel={locale === "ar" ? "خيارات المسجد" : "Mosque actions"}
          >
            <Text style={styles.mosqueActionText}>⧉</Text>
          </Pressable>
        </View>
      ) : null}

      <Text style={styles.footer}>{context?.location.source === "windsor_islamic_association" ? "Official Windsor Islamic Association schedule" : context?.location.source === "aladhan" ? "AlAdhan calculation using device location" : "Saved prayer schedule"}</Text>
    </ScrollView>
  );
}

const gold = "#d7b45e";
const green = "#075f4a";
const deepGreen = "#034b3d";

const styles = StyleSheet.create({
  nearestMosqueCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#ffffff", borderRadius: 18, borderWidth: 1, borderColor: "#d8e2dc", padding: 14 },
  nearestMosqueIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: "#edf6f2", alignItems: "center", justifyContent: "center" },
  nearestMosqueEmoji: { fontSize: 23 },
  nearestMosqueCopy: { flex: 1, minWidth: 0 },
  nearestMosqueEyebrow: { color: "#8d7631", fontSize: 10.5, fontWeight: "900", letterSpacing: 0.8 },
  nearestMosqueName: { color: "#075f4a", fontSize: 16, fontWeight: "900", marginTop: 2 },
  nearestMosqueDistance: { color: "#6c7772", fontSize: 11.5, marginTop: 2 },
  nearestMosqueBadge: { backgroundColor: "#075f4a", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7 },
  nearestMosqueBadgeText: { color: "#fff", fontSize: 10.5, fontWeight: "900" },
  mosqueActionButton: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#d8e2dc", backgroundColor: "#f7faf8" },
  mosqueActionButtonDisabled: { opacity: 0.35 },
  mosqueActionText: { color: "#075f4a", fontSize: 23, fontWeight: "900" },

  flex: { flex: 1, backgroundColor: "#f7f7f2" },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 120, flexGrow: 1 },
  header: { flexDirection: "row", alignItems: "center", minHeight: 58, gap: 8 },
  menuButton: { width: 38, height: 38, borderRadius: 14, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#e2e4df" },
  menuIcon: { color: "#17483c", fontSize: 20, fontWeight: "900" },
  headerLogo: { width: 42, height: 42, borderRadius: 12 },
  brandText: { flex: 1, minWidth: 0 },
  title: { color: "#123f34", fontSize: 20, fontWeight: "900" },
  subtitle: { color: "#6d7f78", fontSize: 10, fontWeight: "700", marginTop: 1 },
  languageButton: { minWidth: 42, height: 36, borderRadius: 12, backgroundColor: "#0b5b47", alignItems: "center", justifyContent: "center" },
  languageText: { color: "#fff", fontSize: 12, fontWeight: "900" },
  dateHero: { flex: 1, borderRadius: 22, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e0e1dc", padding: 15, flexDirection: "row", alignItems: "center" },
  dateCopy: { flex: 1 },
  dateEyebrow: { color: "#8a6b27", fontSize: 9, letterSpacing: 0.6, fontWeight: "900", marginBottom: 5 },
  datePrimary: { color: "#143e34", fontSize: 18, fontWeight: "900" },
  dateHijri: { color: "#8b753c", fontSize: 11, fontWeight: "800", marginTop: 4 },
  syncRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
  syncDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#2c9a6b" },
  syncDotSaved: { backgroundColor: "#b59b55" },
  syncText: { color: "#7a8580", fontSize: 9, flex: 1 },
  loadingCard: { marginTop: 12, borderRadius: 16, backgroundColor: "#fff", padding: 14, flexDirection: "row", gap: 10, alignItems: "center" },
  loadingText: { color: "#315c51", fontWeight: "700" },
  nextCard: { marginTop: 14, borderRadius: 28, backgroundColor: green, padding: 18, borderWidth: 1, borderColor: "#b99a4f", flexDirection: "row", gap: 12 },
  nextLeft: { flex: 1 },
  eyebrow: { color: "#e3c779", fontSize: 9, fontWeight: "900", letterSpacing: 1.6 },
  nameRow: { flexDirection: "row", alignItems: "baseline", gap: 7, marginTop: 6, flexWrap: "wrap" },
  nextArabic: { color: "#fff", fontSize: 32, fontWeight: "900" },
  nextEnglish: { color: "#e5c979", fontSize: 14, fontWeight: "800" },
  nextTime: { color: "#fff", fontSize: 28, fontWeight: "900", marginTop: 4 },
  tomorrow: { color: "#f2ddb0", fontSize: 9, fontWeight: "900", marginTop: 5 },
  countdownCard: { width: 160, minHeight: 120, borderRadius: 21, backgroundColor: "rgba(2,55,45,.56)", borderWidth: 1, borderColor: "rgba(225,195,113,.58)", justifyContent: "center", padding: 10 },
  countdownTitle: { color: "#e8ca77", fontSize: 9, fontWeight: "900", textAlign: "center", marginBottom: 8 },
  countdownValues: { flexDirection: "row", justifyContent: "center", alignItems: "flex-start" },
  countdownUnit: { minWidth: 35, alignItems: "center" },
  countdownNumber: { color: "#fff", fontSize: 22, fontWeight: "900", fontVariant: ["tabular-nums"] },
  countdownLabel: { color: "#b9d2ca", fontSize: 7, fontWeight: "800" },
  colon: { color: "#e8ca77", fontSize: 20, fontWeight: "900" },
  prayerSectionHeader: { marginTop: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  sectionTitle: { color: "#173f35", fontSize: 19, fontWeight: "900", flex: 1 },
  prayerShortcuts: { flexDirection: "row", gap: 3 },
  prayerShortcut: { minWidth: 44, minHeight: 44, justifyContent: "center", alignItems: "center", borderRadius: 11, backgroundColor: "#e5efe7", paddingHorizontal: 3, gap: 3 },
  shortcutGlyph: { width: 21, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: "#125848" },
  shortcutCalendarRule: { position: "absolute", top: 4, left: 0, right: 0, height: 1, backgroundColor: "#125848" },
  shortcutCalendarRing: { position: "absolute", width: 1.5, height: 5, top: -3, backgroundColor: "#125848" },
  shortcutCalendarDot: { position: "absolute", width: 2, height: 2, borderRadius: 1, backgroundColor: "#125848" },
  shortcutLayoutRule: { position: "absolute", left: 6, top: 2, bottom: 2, width: 1, backgroundColor: "#125848" },
  scheduleShortcutText: { color: "#125848", fontSize: 9, fontWeight: "800" },
  layoutSheet: { maxHeight: "80%", paddingBottom: 24 },
  layoutSavedHint: { color: "#456257", fontSize: 12, marginTop: 6, marginBottom: 13 },
  layoutPicker: { flexDirection: "row", gap: 8 },
  layoutButton: { flex: 1, minWidth: 0, padding: 10, minHeight: 115, justifyContent: "center", alignItems: "center", borderRadius: 14, borderWidth: 1, borderColor: "#d7ded5", backgroundColor: "#fffdf8" },
  layoutButtonSelected: { backgroundColor: "#e2eee4", borderColor: "#1d5b46" },
  layoutDiagram: { width: "95%", height: 42, gap: 4, marginBottom: 8 },
  layoutDiagramAcross: { flexDirection: "row" },
  layoutDiagramLine: { flex: 1, minHeight: 4, backgroundColor: "#a9cbbb", borderRadius: 4 },
  layoutButtonText: { color: "#456257", fontSize: 13, fontWeight: "700", textAlign: "center" },
  layoutButtonTextSelected: { color: "#173f35", fontWeight: "900" },
  layoutSelectedLabel: { color: "#125848", fontSize: 10, marginTop: 3 },
  prayerAcross: { flexDirection: "row", gap: 5, alignItems: "stretch" },
  prayerTile: { flex: 1, minWidth: 0, minHeight: 115, borderRadius: 13, borderWidth: 1, borderColor: "#ded9ce", backgroundColor: "#fffdf8", alignItems: "center", paddingHorizontal: 3, paddingVertical: 8, gap: 3 },
  tileGlyph: { color: "#9b762b", fontSize: 15 },
  tileEnglish: { color: "#173f35", fontSize: 10, textAlign: "center", fontWeight: "800" },
  tileArabic: { color: "#426257", fontSize: 11, textAlign: "center", fontWeight: "700" },
  tileTime: { color: "#173f35", fontSize: 15, textAlign: "center", fontWeight: "900", fontVariant: ["tabular-nums"] },
  tilePeriod: { color: "#526a60", fontSize: 9, textAlign: "center" },
  tileNext: { color: "#ffe1a1", fontSize: 8, fontWeight: "900" },
  prayerUrgent: { borderColor: "#a34849" },
  urgentBorder: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, borderWidth: 2, borderColor: "#f05254" },
  sectionHint: { color: "#7b8984", fontSize: 9, marginTop: 3, marginBottom: 10 },
  prayerList: { gap: 8 },
  prayerRow: { minHeight: 84, borderRadius: 19, backgroundColor: "#fffdf8", borderWidth: 1, borderColor: "#ded9ce", padding: 10, flexDirection: "row", alignItems: "center", gap: 10 },
  prayerRowActive: { backgroundColor: deepGreen, borderColor: gold, borderWidth: 1.5 },
  glyphShell: { width: 48, height: 48, borderRadius: 15, backgroundColor: "#eef5f1", alignItems: "center", justifyContent: "center" },
  glyphShellActive: { backgroundColor: "rgba(255,255,255,.10)", borderWidth: 1, borderColor: "rgba(215,180,94,.55)" },
  glyph: { color: "#a77f2d", fontSize: 25 },
  activeGold: { color: "#f1d689" },
  prayerNames: { flex: 1 },
  prayerNameLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  prayerArabic: { color: "#536d64", fontSize: 17, lineHeight: 24, fontWeight: "900", marginTop: 1 },
  prayerEnglish: { color: "#183f35", fontSize: 15, fontWeight: "900" },
  prayerTime: { color: "#123e34", fontSize: 15, fontWeight: "900", minWidth: 74, textAlign: "right" },
  nextBadge: { borderRadius: 99, backgroundColor: gold, paddingHorizontal: 7, paddingVertical: 2 },
  nextBadgeText: { color: deepGreen, fontSize: 7, fontWeight: "900" },
  activeWhite: { color: "#fff" },
  activeSub: { color: "#e5f2ed" },
  audioButton: { minWidth: 58, minHeight: 34, borderRadius: 12, backgroundColor: "#e8f3ee", alignItems: "center", justifyContent: "center", paddingHorizontal: 7 },
  audioButtonMuted: { backgroundColor: "#efefeb" },
  audioButtonActive: { backgroundColor: "rgba(255,255,255,.13)", borderWidth: 1, borderColor: "rgba(255,255,255,.28)" },
  audioText: { color: "#0a684f", fontSize: 8, fontWeight: "900" },
  audioTextMuted: { color: "#8a918e" },
  audioTextActive: { color: "#fff" },
  empty: { color: "#75827d", paddingVertical: 30 },
  islamicToolsRow: { marginTop: 16, flexDirection: "row", gap: 10, alignItems: "stretch" },
  homeEventCard: { flex: 2, minWidth: 0, borderRadius: 22, padding: 12, backgroundColor: "#fffefa", borderColor: "#e0e5db", borderWidth: 1 },
  homeEventPressed: { opacity: 0.8 },
  homeEventHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  homeCalendarGlyph: { width: 14, height: 13, borderRadius: 3, borderWidth: 1.5, borderColor: "#1b533b" },
  homeCalendarGlyphLine: { marginTop: 3, borderTopWidth: 1, borderColor: "#1b533b" },
  homeEventLabel: { flex: 1, color: "#173f35", fontSize: 13, fontWeight: "800" },
  homeEventChevron: { color: "#385e4b", fontSize: 19, lineHeight: 20 },
  homeEventCountdown: { alignSelf: "flex-start", color: "#214f3e", backgroundColor: "#e9f1e5", borderRadius: 14, paddingHorizontal: 8, paddingVertical: 4, fontSize: 11, fontWeight: "800", marginTop: 7 },
  homeEventTitle: { color: "#173f35", fontSize: 18, fontWeight: "900", marginTop: 7 },
  homeEventDate: { color: "#3f5f52", fontSize: 12, marginTop: 3 },
  homeEventNote: { color: "#55695e", fontSize: 10, marginTop: 5 },
  qiblaCard: { flex: 1, minWidth: 88, borderRadius: 22, backgroundColor: "#e3eee3", borderWidth: 1, borderColor: "#c9dcce", paddingHorizontal: 5, paddingVertical: 12, alignItems: "center", justifyContent: "center", gap: 8 },
  qiblaDial: { width: 68, height: 68, borderRadius: 34, borderWidth: 2, borderColor: "#1b533b", backgroundColor: "#f5faf2", alignItems: "center", justifyContent: "center" },
  qiblaDialInner: { position: "absolute", width: 50, height: 50, borderRadius: 25, borderWidth: 1, borderColor: "#cedece" },
  qiblaTick: { position: "absolute", backgroundColor: "#739583", borderRadius: 1 },
  qiblaNeedle: { transform: [{ rotate: "42deg" }] },
  qiblaNeedleTip: { width: 0, height: 0, borderLeftWidth: 8, borderRightWidth: 8, borderLeftColor: "transparent", borderRightColor: "transparent" },
  qiblaNeedlePivot: { position: "absolute", width: 6, height: 6, borderRadius: 3, backgroundColor: "#f5faf2" },
  qiblaTitle: { color: "#163f35", fontSize: 15, fontWeight: "900", textAlign: "center" },
  chevron: { color: "#a88b48", fontSize: 28 },
  dawahCard: { marginTop: 16, borderRadius: 21, backgroundColor: "#fff", borderWidth: 1, borderColor: "#dcded8", padding: 14 },
  dawahTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  dawahIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: "#eef5f1", alignItems: "center", justifyContent: "center" },
  dawahIconText: { fontSize: 19 },
  dawahCopy: { flex: 1 },
  dawahEyebrow: { color: "#9d8039", fontSize: 7.5, fontWeight: "900", letterSpacing: 1 },
  dawahTitle: { color: "#163f35", fontSize: 14, fontWeight: "900", marginTop: 2 },
  dawahText: { color: "#7b8782", fontSize: 9, lineHeight: 13, marginTop: 2 },
  footer: { textAlign: "center", color: "#919a96", fontSize: 8, marginTop: 18 }
});
// Full-height sheet keeps the v1.0.44 home layout unchanged when closed.
const scheduleStyles = StyleSheet.create({
  buttons: { flexDirection: "row", gap: 10, marginTop: 12, marginBottom: 10 },
  button: { flex: 1, paddingVertical: 12, borderRadius: 13, backgroundColor: "#e9f4ec", borderWidth: 1, borderColor: "#a7c8b8", alignItems: "center" },
  buttonText: { fontSize: 13, fontWeight: "800", color: "#075f4a" },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.52)", justifyContent: "flex-end" },
  sheet: { height: "88%", borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 17, backgroundColor: "#fffdf8" },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  heading: { fontSize: 20, fontWeight: "900", color: "#034b3d" },
  close: { fontSize: 30, color: "#034b3d", paddingHorizontal: 8 },
  periodBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginVertical: 6 },
  arrow: { fontSize: 30, fontWeight: "700", color: "#075f4a", paddingHorizontal: 16 },
  period: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "800", color: "#034b3d" },
  list: { flex: 1 },
  listContent: { paddingBottom: 28 },
  day: { borderWidth: 1, borderRadius: 12, borderColor: "#e0e9e4", padding: 12, backgroundColor: "#fff", marginBottom: 8 },
  date: { fontSize: 13, fontWeight: "900", color: "#075f4a", marginBottom: 8 },
  prayerRow: { flexDirection: "row", gap: 3 },
  prayerColumn: { flex: 1, minWidth: 0, alignItems: "center" },
  prayerName: { fontSize: 10, fontWeight: "700", color: "#60796b" },
  prayerTime: { fontSize: 11, fontWeight: "800", color: "#173f35", marginTop: 5 },
  note: { textAlign: "center", fontSize: 11, color: "#7b8984", paddingVertical: 12 }
});
