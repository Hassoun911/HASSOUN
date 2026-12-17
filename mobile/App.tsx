import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  BackHandler,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
  Platform
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import QuizGamesHub from "./src/QuizGamesHub";
import IslamicEventsPage from "./src/IslamicEventsPage";
import { islamicEventTimeline } from "./src/islamicEvents";
import SettingsHub from "./src/SettingsHub";
import HomePrayerPage from "./src/HomePrayerPage";
import { subscribePrayerCalculationChanges } from "./src/prayerCalculationSettings";
import { loadInitialPrayerTimes, loadPrayerTimes, type LoadedPrayerTimes, type PrayerLocation } from "./src/prayerData";
import MasjidDisplayPage from "./src/MasjidDisplayPage";
import { displayViewportMode } from "./src/TabletCountdownCard";
import WallRemoteController from "./src/WallRemoteController";
import MasjidTvDisplay from "./src/MasjidTvDisplay";
import NearbyMosquesPage from "./src/NearbyMosquesPage";
import QiblaDirectionScreen from "./src/QiblaDirectionScreen";
import HassounWidget from "./modules/hassoun-widget";
import QuranAudio, { type QuranAudioStatus } from "./modules/quran-audio";
import { CITY_LABEL, STORAGE_KEYS, WINDSOR_TIME_ZONE } from "./src/config";
import {
  DEFAULT_PHONE_PRAYER_ALERTS,
  anyPrayerAlertEnabled,
  applyPrayerAlertPreset,
  loadPhonePrayerAlertPreferences,
  savePhonePrayerAlertPreferences,
  summarizePrayerAlertPreferences,
  type PrayerAlertPreferences
} from "./src/alertPreferences";
import { badgeForWins, EMPTY_QUIZ_STATS, loadQuizStats, nextBadge, type QuizStats } from "./src/islamicQuiz";
import { disablePrayerNotifications, scheduleIslamicEventReminders, schedulePrayerNotifications, scheduleTestReminder } from "./src/notifications";
import { cancelAndroidPrayerAudio, openExactAlarmSettings, scheduleAndroidTestAdhan, stopAndroidPrayerAudioPlayback, canScheduleAndroidExactAlarms } from "./src/prayerAudio";
import PrayerAlertPreferenceGrid from "./src/PrayerAlertPreferenceGrid";
import { registerDeviceForServerPush } from "./src/push";
import Quran from "./src/quran/Quran";
import { addDateDays, formatPrayerTime, windsorDateKey, windsorLocalToDate } from "./src/time";
import { PRAYER_KEYS, type PrayerFile, type PrayerKey, type PrayerTimes } from "./src/types";
import bundledSchedule from "./assets/windsor_islamic_association_2026_prayer_times.json";

type AppTab = "home" | "quran" | "quiz" | "alerts" | "events" | "qibla" | "mosques" | "more";

type AppProps = {
  onOpenEmailAlerts?: () => void;
};

const NAMES: Record<PrayerKey, { en: string; ar: string }> = {
  fajr: { en: "Fajr", ar: "الفجر" },
  dhuhr: { en: "Dhuhr", ar: "الظهر" },
  asr: { en: "Asr", ar: "العصر" },
  maghrib: { en: "Maghrib", ar: "المغرب" },
  isha: { en: "Isha", ar: "العشاء" }
};

const PRAYER_ICONS: Record<PrayerKey, string> = {
  fajr: "🌅",
  dhuhr: "☀️",
  asr: "🌤️",
  maghrib: "🌇",
  isha: "🌙"
};

function nextPrayerFor(prayerTimes: PrayerTimes, now = new Date()) {
  const currentKey = windsorDateKey(now);
  for (let dayOffset = 0; dayOffset <= 7; dayOffset += 1) {
    const dateKey = addDateDays(currentKey, dayOffset);
    const day = prayerTimes[dateKey];
    if (!day) continue;
    for (const prayer of PRAYER_KEYS) {
      const target = windsorLocalToDate(dateKey, day[prayer]);
      const deltaMs = target.getTime() - now.getTime();
      if (deltaMs <= 0) continue;
      const secondsRemaining = Math.max(1, Math.ceil(deltaMs / 1000));
      return { prayer, dateKey, time: day[prayer], secondsRemaining, isTomorrow: dateKey !== currentKey };
    }
  }
  return null;
}

function countdownLabel(seconds: number, locale: "en" | "ar") {
  if (seconds < 60) return locale === "ar" ? `${Math.max(1, seconds)} ث` : `${Math.max(1, seconds)}s`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return locale === "ar" ? `${hours ? `${hours} س ` : ""}${minutes} د` : `${hours ? `${hours}h ` : ""}${minutes}m`;
}

function hijriDateLabel(date: Date, locale: "en" | "ar") {
  try {
    return new Intl.DateTimeFormat(locale === "ar" ? "ar-u-ca-islamic-umalqura" : "en-u-ca-islamic-umalqura", {
      day: "numeric", month: "long", year: "numeric", timeZone: WINDSOR_TIME_ZONE
    }).format(date);
  } catch { return ""; }
}

export default function App({ onOpenEmailAlerts }: AppProps) {
  const [now, setNow] = useState(new Date());
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimes>(() => (bundledSchedule as PrayerFile).prayer_times);
  const [live, setLive] = useState(false);
  const [prayerLocation, setPrayerLocation] = useState<PrayerLocation>({ latitude: 42.3149, longitude: -83.0364, timezone: WINDSOR_TIME_ZONE, label: CITY_LABEL, source: "saved" });
  const [locale, setLocale] = useState<"en" | "ar">("en");
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [busy, setBusy] = useState(true);
  const [scheduledCount, setScheduledCount] = useState(0);
  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const [resumeStateReady, setResumeStateReady] = useState(false);
  const activeTabRef = useRef<AppTab>("home");
  const [runtimeNavRestored, setRuntimeNavRestored] = useState(false);
  const [navStateRestored, setNavStateRestored] = useState(false);
  const [quranAppNavVisible, setQuranAppNavVisible] = useState(true);
  const [quranOwnsAudioSurface, setQuranOwnsAudioSurface] = useState(false);
  const [globalQuranAudio, setGlobalQuranAudio] = useState<QuranAudioStatus>({ available: Boolean(QuranAudio), state: "idle", positionMs: 0, durationMs: 0, speed: 1 });
  const [quizStats, setQuizStats] = useState<QuizStats>(EMPTY_QUIZ_STATS);
  const [phoneAlertPreferences, setPhoneAlertPreferences] = useState<PrayerAlertPreferences>(DEFAULT_PHONE_PRAYER_ALERTS);
  const [alertPreferencesBusy, setAlertPreferencesBusy] = useState(false);
  const [prayerContext, setPrayerContext] = useState<LoadedPrayerTimes | null>(null);
  const [refreshingHome, setRefreshingHome] = useState(false);
  const [startupAudioCleared, setStartupAudioCleared] = useState(false);
  const [exactAlarmAllowed, setExactAlarmAllowed] = useState(() => canScheduleAndroidExactAlarms());
  const [manualPullStartY, setManualPullStartY] = useState<number | null>(null);
  const [manualPullDistance, setManualPullDistance] = useState(0);
  const [homeScrollAtTop, setHomeScrollAtTop] = useState(true);
  const [manualRefreshNonce, setManualRefreshNonce] = useState(0);
  const [wallLocationLabel, setWallLocationLabel] = useState(CITY_LABEL);
  const [remoteControllerOpen, setRemoteControllerOpen] = useState(false);
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions();
  const [displayDismissed, setDisplayDismissed] = useState(false);
  const displayMode = displayViewportMode(viewportWidth, viewportHeight, Boolean(Platform.isTV));
  const autoDisplay = activeTab === "home" && !displayDismissed;
  const isPortraitWallTablet = autoDisplay && displayMode === "tablet";
  const isMasjidTv = autoDisplay && displayMode === "tv";
  const exitDisplay = () => { setDisplayDismissed(true); setActiveTab("home"); };

  const todayKey = windsorDateKey(now);
  const today = prayerTimes[todayKey];
  const next = useMemo(() => nextPrayerFor(prayerTimes, now), [now, prayerTimes]);
  const badge = badgeForWins(quizStats.totalWins);
  const upcomingBadge = nextBadge(quizStats.totalWins);
  const islamicTimeline = useMemo(() => islamicEventTimeline(todayKey), [todayKey]);
  const upcomingIslamicEvent = islamicTimeline.next;
  const upcomingIslamicDays = islamicTimeline.daysUntilNext;


  // Android system back: stay inside Hassoun. Child screens can consume the
  // event first; otherwise any top-level app page returns to Home instead of
  // closing the Android activity.



  // HASSOUN_EXACT_SCREEN_RESUME_V3
  useEffect(() => {
    let alive = true;
    void AsyncStorage.multiGet([
      "hassoun:resume-exact-screen:v1",
      "hassoun:last-active-tab:v2",
      "hassoun:last-active-tab:v1"
    ]).then((rows) => {
      if (!alive) return;
      const saved = rows[0]?.[1] || rows[1]?.[1] || rows[2]?.[1];
      const allowed: AppTab[] = ["home", "quran", "quiz", "alerts", "events", "qibla", "mosques", "more"];
      if (saved && allowed.includes(saved as AppTab)) {
        activeTabRef.current = saved as AppTab;
        setActiveTab(saved as AppTab);
      }
    }).finally(() => {
      if (alive) setResumeStateReady(true);
    });
    return () => { alive = false; };
  }, []);

  // HASSOUN_CONTINUOUS_SCREEN_CHECKPOINT_V4
  useEffect(() => {
    if (!resumeStateReady) return;
    activeTabRef.current = activeTab;
    void AsyncStorage.multiSet([
      ["hassoun:resume-exact-screen:v1", activeTab],
      ["hassoun:last-active-tab:v2", activeTab],
      ["hassoun:last-active-tab:v1", activeTab]
    ]).catch(() => undefined);
  }, [activeTab, resumeStateReady]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") return;
      const current = activeTabRef.current;
      void AsyncStorage.multiSet([
        ["hassoun:resume-exact-screen:v1", current],
        ["hassoun:last-active-tab:v2", current],
        ["hassoun:last-active-tab:v1", current]
      ]).catch(() => undefined);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem("hassoun:last-active-tab:v2")
      .then((saved) => {
        if (!alive || !saved) return;
        const allowed: AppTab[] = ["home", "quran", "quiz", "alerts", "events", "qibla", "mosques", "more"];
        if (allowed.includes(saved as AppTab)) setActiveTab(saved as AppTab);
      })
      .finally(() => { if (alive) setRuntimeNavRestored(true); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!runtimeNavRestored) return;
    void AsyncStorage.setItem("hassoun:last-active-tab:v2", activeTab).catch(() => undefined);
  }, [activeTab, runtimeNavRestored]);

  const prayerRefreshInFlight = useRef(false);
  const refreshHome = useCallback(async ({ quiet = false }: { quiet?: boolean } = {}) => {
    if (prayerRefreshInFlight.current) return;
    prayerRefreshInFlight.current = true;
    if (!quiet) setRefreshingHome(true);
    try {
      const refreshed = await loadPrayerTimes({ forceLocation: !quiet });
      setPrayerContext(refreshed);
      setPrayerTimes(refreshed.prayerTimes);
      setPrayerLocation(refreshed.location);
      setLive(refreshed.live);
      setNow(new Date());
      HassounWidget.syncPrayerSchedule(JSON.stringify(refreshed.prayerTimes), locale);
      HassounWidget.refresh();
      if (alertsEnabled) {
        const result = await schedulePrayerNotifications(
          refreshed.prayerTimes,
          locale,
          phoneAlertPreferences,
          refreshed.location.label,
          refreshed.location.timezone
        );
        setScheduledCount(result.count);
      }
      void registerDeviceForServerPush(locale).catch(() => undefined);
    } catch (error) {
      if (quiet) return;
      const message = String(error);
      Alert.alert(
        locale === "ar" ? "تعذر تحديث الموقع" : "Location refresh failed",
        message.includes("LOCATION_PERMISSION_DENIED")
          ? (locale === "ar" ? "اسمح لتطبيق Hassoun باستخدام الموقع ثم اسحب للأسفل مرة أخرى." : "Allow Hassoun to use your location, then pull down again.")
          : message.includes("LOCATION_SERVICES_DISABLED")
            ? (locale === "ar" ? "فعّل خدمة الموقع ثم اسحب للأسفل مرة أخرى." : "Turn on Location Services, then pull down again.")
            : (locale === "ar" ? "لم نتمكن من الحصول على موقع GPS جديد. لم يتم تغيير مواقيت الصلاة الحالية." : "Hassoun could not get a fresh GPS fix. Your current prayer data was left unchanged.")
      );
    } finally {
      prayerRefreshInFlight.current = false;
      if (!quiet) setRefreshingHome(false);
    }
  }, [alertsEnabled, locale, phoneAlertPreferences]);

  useEffect(() => {
    return subscribePrayerCalculationChanges(() => {
      void refreshHome();
    });
  }, [refreshHome]);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      await stopAndroidPrayerAudioPlayback().catch(() => undefined);
      await cancelAndroidPrayerAudio().catch(() => undefined);
      if (mounted) setStartupAudioCleared(true);
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (activeTab === "home") return false;
      setActiveTab("home");
      setQuranAppNavVisible(true);
      setQuranOwnsAudioSurface(false);
      return true;
    });
    return () => subscription.remove();
  }, [activeTab]);

  useEffect(() => {
    if (Object.keys(prayerTimes).length) HassounWidget.syncPrayerSchedule(JSON.stringify(prayerTimes), locale);
  }, [prayerTimes, locale]);

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem("hassoun:last-active-tab:v1").then((saved) => {
      if (!alive) return;
      const allowed: AppTab[] = ["home", "quran", "quiz", "alerts", "events", "qibla", "mosques", "more"];
      if (saved && allowed.includes(saved as AppTab)) setActiveTab(saved as AppTab);
    }).finally(() => { if (alive) setNavStateRestored(true); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!navStateRestored) return;
    void AsyncStorage.setItem("hassoun:last-active-tab:v1", activeTab).catch(() => undefined);
  }, [activeTab, navStateRestored]);

  useEffect(() => {
    if (!startupAudioCleared) return;
    const timer = setInterval(() => setNow(new Date()), 1_000);
    void (async () => {
      const [savedLocale, savedAlerts, savedPhoneAlertPreferences, initial, storedQuizStats] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.locale),
        AsyncStorage.getItem(STORAGE_KEYS.alertsEnabled),
        loadPhonePrayerAlertPreferences(),
        loadInitialPrayerTimes(),
        loadQuizStats()
      ]);
      const chosenLocale = savedLocale === "ar" ? "ar" : "en";
      setLocale(chosenLocale);
      setAlertsEnabled(savedAlerts === "on");
      setPrayerTimes(initial.prayerTimes);
      setLive(initial.live);
      setPrayerLocation(initial.location);
      setWallLocationLabel(initial.location?.label && initial.location.label !== "Current location" ? initial.location.label : CITY_LABEL);
      setQuizStats(storedQuizStats);
      setPhoneAlertPreferences(savedPhoneAlertPreferences);
      setBusy(false);
      if (savedAlerts === "on") {
        const result = await schedulePrayerNotifications(initial.prayerTimes, chosenLocale, savedPhoneAlertPreferences);
        setScheduledCount(result.count);
        await scheduleIslamicEventReminders(windsorDateKey(new Date()), chosenLocale).catch(() => undefined);
        void registerDeviceForServerPush(chosenLocale).catch(() => undefined);
      }

      // Refresh GPS + network prayer data only after Home is already usable.
      // This keeps startup instant and updates Windsor/Montreal/other cities in the background.
      void loadPrayerTimes().then(async (refreshed) => {
        setPrayerTimes(refreshed.prayerTimes);
        setPrayerLocation(refreshed.location);
        setLive(refreshed.live);
        if (savedAlerts === "on") {
          const result = await schedulePrayerNotifications(refreshed.prayerTimes, chosenLocale, savedPhoneAlertPreferences);
          setScheduledCount(result.count);
        }
      }).catch(() => undefined);
    })();
    return () => clearInterval(timer);
  }, [startupAudioCleared]);

  useEffect(() => {
    const sync = () => { if (QuranAudio) setGlobalQuranAudio(QuranAudio.getStatus()); };
    sync();
    const timer = setInterval(sync, 700);
    return () => clearInterval(timer);
  }, []);

  // Refresh data without resetting a mounted screen or showing a loading gate.
  const backgroundAt = useRef<number | null>(null);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        backgroundAt.current ??= Date.now();
        return;
      }
      if (state !== "active") return;
      const since = backgroundAt.current;
      backgroundAt.current = null;
      setNow(new Date());
      if (startupAudioCleared && since !== null && Date.now() - since >= 30_000) {
        void refreshHome({ quiet: true });
      }
    });
    return () => subscription.remove();
  }, [refreshHome, startupAudioCleared]);

  // HOME_PRAYER_AUTOLOAD_V1: show saved prayer data immediately, then refresh location once on cold start.
  useEffect(() => {
    let active = true;

    void loadInitialPrayerTimes()
      .then((loaded) => {
        if (!active) return;
        setPrayerContext(loaded);
        setPrayerTimes(loaded.prayerTimes);
        setPrayerLocation(loaded.location);
        setLive(loaded.live);
        setWallLocationLabel(loaded.location.label);
      })
      .catch(() => undefined);

    void loadPrayerTimes()
      .then((loaded) => {
        if (!active) return;
        setPrayerContext(loaded);
        setPrayerTimes(loaded.prayerTimes);
        setPrayerLocation(loaded.location);
        setLive(loaded.live);
        setWallLocationLabel(loaded.location.label);
        HassounWidget.syncPrayerSchedule(JSON.stringify(loaded.prayerTimes), locale);
        HassounWidget.refresh();
      })
      .catch(() => undefined);

    return () => { active = false; };
  }, []);


  // HASSOUN_EXACT_ALARM_PERMISSION_V4
  const exactAlarmPromptShownRef = useRef(false);

  const refreshExactAlarmPermissionState = useCallback(() => {
    setExactAlarmAllowed(canScheduleAndroidExactAlarms());
  }, []);

  const showExactAlarmPermissionPrompt = useCallback(() => {
    if (exactAlarmPromptShownRef.current || canScheduleAndroidExactAlarms()) return;
    exactAlarmPromptShownRef.current = true;
    Alert.alert(
      locale === "ar" ? "السماح بالمنبهات والتذكيرات" : "Allow Alarms & reminders",
      locale === "ar"
        ? "يحتاج حسّون إلى إذن المنبهات والتذكيرات من أندرويد لكي يبدأ الأذان والتنبيهات الدقيقة في وقتها حتى إذا كان التطبيق في الخلفية. اضغط السماح الآن ثم فعّل حسّون في شاشة أندرويد."
        : "Hassoun needs Android Alarms & reminders access so exact prayer alerts and Adhan can start on time even while the app is in the background. Tap Allow now, then enable Hassoun on the Android screen.",
      [
        {
          text: locale === "ar" ? "ليس الآن" : "Not now",
          style: "cancel",
          onPress: () => { exactAlarmPromptShownRef.current = false; }
        },
        {
          text: locale === "ar" ? "السماح الآن" : "Allow now",
          onPress: () => { openExactAlarmSettings(); }
        }
      ]
    );
  }, [locale]);

  useEffect(() => {
    refreshExactAlarmPermissionState();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const subscription = AppState.addEventListener("change", (state) => {
      clearTimeout(timer);
      if (state === "active") timer = setTimeout(refreshExactAlarmPermissionState, 350);
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [refreshExactAlarmPermissionState]);

  // Fresh installs must always get a visible prompt if Android special access is
  // missing. Do not depend on startupAudioCleared or persisted storage flags because
  // those can suppress the permission request forever on affected devices.
  useEffect(() => {
    if (exactAlarmAllowed || AppState.currentState !== "active") return;
    const timer = setTimeout(showExactAlarmPermissionPrompt, 900);
    return () => clearTimeout(timer);
  }, [exactAlarmAllowed, showExactAlarmPermissionPrompt]);

  const toggleLocale = async () => {
    const nextLocale = locale === "en" ? "ar" : "en";
    setLocale(nextLocale);
    await AsyncStorage.setItem(STORAGE_KEYS.locale, nextLocale);
    if (alertsEnabled) {
      const result = await schedulePrayerNotifications(prayerTimes, nextLocale, phoneAlertPreferences);
      setScheduledCount(result.count);
      await scheduleIslamicEventReminders(todayKey, nextLocale).catch(() => undefined);
    }
  };

  const toggleAlerts = async (enabled: boolean) => {
    setBusy(true);
    try {
      if (!enabled) {
        await disablePrayerNotifications();
        setAlertsEnabled(false);
        setScheduledCount(0);
        return;
      }
      let preferences = phoneAlertPreferences;
      if (!anyPrayerAlertEnabled(preferences)) {
        preferences = applyPrayerAlertPreset("all");
        setPhoneAlertPreferences(preferences);
        await savePhonePrayerAlertPreferences(preferences);
      }
      const result = await schedulePrayerNotifications(prayerTimes, locale, preferences);
      if (!result.granted) {
        Alert.alert("Notifications are off", "Allow notifications in your phone settings to receive prayer alerts.");
        return;
      }
      await scheduleIslamicEventReminders(todayKey, locale).catch(() => undefined);
      setAlertsEnabled(true);
      setScheduledCount(result.count);
      void registerDeviceForServerPush(locale).catch(() => undefined);
      if (!result.exactAlarmGranted && PRAYER_KEYS.some((prayer) => preferences[prayer].athan)) {
        Alert.alert("Allow exact prayer alarms", "Android needs Alarms & reminders access so the full Adhan can begin at the exact prayer time, even when the app is closed.", [
          { text: "Not now", style: "cancel" },
          { text: "Open settings", onPress: openExactAlarmSettings }
        ]);
      }
    } finally { setBusy(false); }
  };

  const updatePhoneAlertPreferences = async (nextPreferences: PrayerAlertPreferences) => {
    setPhoneAlertPreferences(nextPreferences);
    await savePhonePrayerAlertPreferences(nextPreferences);
    if (!alertsEnabled || !Object.keys(prayerTimes).length) return;
    setAlertPreferencesBusy(true);
    try {
      if (!anyPrayerAlertEnabled(nextPreferences)) {
        await disablePrayerNotifications();
        setAlertsEnabled(false);
        setScheduledCount(0);
        return;
      }
      const result = await schedulePrayerNotifications(prayerTimes, locale, nextPreferences);
      setScheduledCount(result.count);
    } finally {
      setAlertPreferencesBusy(false);
    }
  };

  const togglePrayerAudio = async (prayer: PrayerKey) => {
    const nextPreferences: PrayerAlertPreferences = {
      ...phoneAlertPreferences,
      [prayer]: { ...phoneAlertPreferences[prayer], athan: !phoneAlertPreferences[prayer].athan }
    };
    await updatePhoneAlertPreferences(nextPreferences);
  };

  const testNotification = async () => {
    try {
      const result = await scheduleTestReminder(15);
      if (!result.granted) { Alert.alert("Notifications are off", "Allow notifications for Hassoun in Android settings, then try again."); return; }
      Alert.alert("Test scheduled", "Lock the phone. A Hassoun notification with the reminder chime should arrive in about 15 seconds.");
    } catch (error) { Alert.alert("Notification test failed", String(error)); }
  };

  const testAdhan = async () => {
    try {
      const result = await scheduleAndroidTestAdhan("fajr", 30);
      if (!result.available) { Alert.alert("Native Adhan unavailable", "This build does not contain the native Android prayer-audio module."); return; }
      if (!result.exact) {
        Alert.alert("Allow Alarms & reminders", "Exact alarm access is off. Enable it, return to Hassoun, then run the Adhan test again.", [
          { text: "Cancel", style: "cancel" }, { text: "Open settings", onPress: openExactAlarmSettings }
        ]);
        return;
      }
      Alert.alert("Adhan test scheduled", "Lock the phone now. The Fajr Adhan should start by itself in about 30 seconds.");
    } catch (error) { Alert.alert("Adhan test failed", String(error)); }
  };

  const date = windsorLocalToDate(todayKey, "12:00");
  const shortDate = new Intl.DateTimeFormat(locale === "ar" ? "ar-CA" : "en-CA", { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(date);
  const hijriDate = hijriDateLabel(date, locale);

  const header = (
    <View style={styles.header}>
      <Pressable onPress={() => setActiveTab("more")} style={styles.menuButton}><Text style={styles.menuIcon}>☰</Text></Pressable>
      <Image source={require("./assets/hassoun-logo.png")} style={styles.headerLogo} />
      <View style={styles.brandText}><Text style={styles.title}>Hassoun</Text><Text style={styles.subtitle}>📍 {prayerLocation.label} • {locale === "ar" ? "مواقيت الصلاة" : "Prayer Times"}</Text></View>
      <Pressable onPress={toggleLocale} style={styles.languageButton}><Text style={styles.languageText}>{locale === "en" ? "AR" : "EN"}</Text></Pressable>
    </View>
  );
  // HASSOUN_RESUME_RENDER_GATE_V3
  if (!resumeStateReady) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#f7f8f4" }}>
        <ActivityIndicator color="#0b5b47" size="large" />
      </View>
    );
  }

  const homeScreen = (
    <HomePrayerPage
      locale={locale}
      context={prayerContext}
      refreshing={refreshingHome}
      alertsEnabled={alertsEnabled}
      alertPreferencesBusy={alertPreferencesBusy}
      preferences={phoneAlertPreferences}
      scheduledCount={scheduledCount}
      onRefresh={refreshHome}
      onMenu={() => setActiveTab("more")}
      onToggleLocale={() => { void toggleLocale(); }}
      onOpenQibla={() => setActiveTab("qibla")}
      onOpenNearbyMosques={() => setActiveTab("mosques")}
      onOpenEvents={() => setActiveTab("events")}
      nextIslamicEvent={upcomingIslamicEvent}
      nextIslamicDays={upcomingIslamicDays}
      onOpenAlerts={() => setActiveTab("alerts")}
      onOpenEmailAlerts={onOpenEmailAlerts}
      onToggleAlerts={(enabled) => { void toggleAlerts(enabled); }}
      onChangePreferences={(nextPreferences) => { void updatePhoneAlertPreferences(nextPreferences); }}
      onTogglePrayerAudio={(prayer) => { void togglePrayerAudio(prayer); }}
    />
  );


  const tabletWallScreen = isPortraitWallTablet ? <MasjidDisplayPage locale={locale} onBack={exitDisplay} /> : null;
  const masjidTvScreen = (
    <MasjidTvDisplay
      followViewport
      onExitDisplay={exitDisplay}
      locale={locale}
      now={now}
      dateKey={todayKey}
      shortDate={shortDate}
      hijriDate={hijriDate}
      locationLabel={wallLocationLabel}
      today={today}
      next={next}
      onTestNotification={() => void testNotification()}
      onTestAdhan={() => void testAdhan()}
      onEnableAlerts={() => void toggleAlerts(true)}
      onRefreshPrayers={() => void loadPrayerTimes().then((loaded) => {
        setPrayerTimes(loaded.prayerTimes);
        setLive(loaded.live);
      setPrayerContext(loaded);
        setWallLocationLabel(loaded.location?.label && loaded.location.label !== "Current location" ? loaded.location.label : CITY_LABEL);
      }).catch(() => undefined)}
    />
  );

  const alertsScreen = (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}
      onScroll={(event) => setHomeScrollAtTop(event.nativeEvent.contentOffset.y <= 1)}
      alwaysBounceVertical
      overScrollMode="always"
      refreshControl={
        <RefreshControl
          refreshing={refreshingHome}
          onRefresh={refreshHome}
          progressViewOffset={96}
          enabled
        />
      }
    >
      {header}
      <Text style={styles.pageEyebrow}>HASSOUN • {locale === "ar" ? "مركز التنبيهات" : "ALERT CENTER"}</Text>
      <Text style={styles.pageTitle}>{locale === "ar" ? "تنبيهاتك، باختيارك" : "Your prayer alerts, your way"}</Text>
      <Text style={styles.pageSubtitle}>{locale === "ar" ? "خصص كل صلاة على حدة: قبل ٢٠ دقيقة أو ١٠ دقائق أو الأذان عند الوقت، أو أي مجموعة منها." : "Customize every prayer separately: 20 minutes before, 10 minutes before, Adhan at prayer time, or any combination."}</Text>

      <View style={styles.alertMasterCard}>
        <View style={styles.alertMasterLogo}><Image source={require("./assets/hassoun-logo.png")} style={styles.alertMasterLogoImage} resizeMode="contain" /></View>
        <View style={styles.settingCopy}>
          <Text style={styles.alertMasterEyebrow}>{locale === "ar" ? "تنبيهات هذا الهاتف" : "THIS PHONE"}</Text>
          <Text style={styles.settingTitle}>{alertsEnabled ? (locale === "ar" ? "تنبيهات الصلاة مفعلة" : "Prayer alerts are active") : (locale === "ar" ? "تنبيهات الصلاة متوقفة" : "Prayer alerts are paused")}</Text>
          <Text style={styles.settingText}>{summarizePrayerAlertPreferences(phoneAlertPreferences, locale)}</Text>
          {alertsEnabled ? <Text style={styles.settingStatus}>✓ {scheduledCount} {locale === "ar" ? "تنبيه/أذان مجدول" : "scheduled reminder/Adhan events"}</Text> : null}
        </View>
        <Switch value={alertsEnabled} onValueChange={toggleAlerts} disabled={busy || alertPreferencesBusy} trackColor={{ false: "#d9ddd9", true: "#95c3b4" }} thumbColor={alertsEnabled ? "#0b5b47" : "#f8faf8"} />
      </View>

      <View style={styles.alertPreferenceCard}>
        <View style={styles.alertPreferenceHeading}>
          <View style={{ flex: 1 }}>
            <Text style={styles.alertPreferenceEyebrow}>{locale === "ar" ? "تخصيص كل صلاة" : "PER-PRAYER CONTROLS"}</Text>
            <Text style={styles.alertPreferenceTitle}>{locale === "ar" ? "اختر متى ينبهك Hassoun" : "Choose exactly when Hassoun alerts you"}</Text>
            <Text style={styles.alertPreferenceText}>{locale === "ar" ? "زر الصلاة على اليمين يوقف كل تنبيهات تلك الصلاة. أزرار 20 و10 والأذان تتحكم بكل نوع بشكل مستقل." : "The prayer switch turns that prayer completely on/off. The 20, 10 and Adhan buttons control each alert type independently."}</Text>
          </View>
        </View>
        <PrayerAlertPreferenceGrid
          locale={locale}
          value={phoneAlertPreferences}
          onChange={(nextPreferences) => void updatePhoneAlertPreferences(nextPreferences)}
          disabled={busy || alertPreferencesBusy}
        />
        {alertPreferencesBusy ? <View style={styles.alertSaving}><ActivityIndicator size="small" color="#0b654f" /><Text style={styles.alertSavingText}>{locale === "ar" ? "جارٍ تحديث التنبيهات على هذا الهاتف…" : "Updating this phone’s prayer schedule…"}</Text></View> : null}
      </View>

      <Pressable onPress={onOpenEmailAlerts} disabled={!onOpenEmailAlerts} style={styles.emailCard}>
        <View style={styles.emailLogoWrap}><Image source={require("./assets/hassoun-logo.png")} style={styles.emailLogo} resizeMode="contain" /></View>
        <View style={styles.settingCopy}><Text style={styles.settingTitle}>{locale === "ar" ? "تنبيهات الصلاة عبر البريد" : "Prayer email alerts"}</Text><Text style={styles.settingText}>{locale === "ar" ? "خصص Fajr وDhuhr وAsr وMaghrib وIsha بشكل مستقل، مع ٢٠ دقيقة أو ١٠ دقائق أو وقت الصلاة." : "Customize Fajr, Dhuhr, Asr, Maghrib and Isha independently with 20-minute, 10-minute and at-time emails."}</Text></View><Text style={styles.settingArrow}>›</Text>
      </Pressable>

      <Pressable onPress={() => setActiveTab("events")} style={styles.emailCard}>
        <View style={styles.emailIcon}><Text style={styles.emailEmoji}>🌙</Text></View><View style={styles.settingCopy}><Text style={styles.settingTitle}>{locale === "ar" ? "تنبيهات المناسبات الإسلامية" : "Islamic event reminders"}</Text><Text style={styles.settingText}>{locale === "ar" ? "إشعار قبل ١٥ يوماً من المناسبة الإسلامية القادمة." : "A reminder appears when the next Islamic event is 15 days away."}</Text></View><Text style={styles.settingArrow}>›</Text>
      </Pressable>

      <View style={styles.testCard}><Text style={styles.testTitle}>{locale === "ar" ? "اختبار النظام" : "System tests"}</Text><Text style={styles.testDescription}>{locale === "ar" ? "اختبر التنبيه والأذان دون تغيير ساعة الهاتف." : "Test notifications and locked-screen Adhan without changing the phone clock."}</Text><View style={styles.testRow}><Pressable onPress={testNotification} style={styles.testButton} disabled={busy || alertPreferencesBusy}><Text style={styles.testButtonIcon}>🔔</Text><Text style={styles.testButtonTitle}>{locale === "ar" ? "اختبار تنبيه" : "Test notification"}</Text><Text style={styles.testButtonMeta}>15 sec</Text></Pressable><Pressable onPress={testAdhan} style={[styles.testButton, styles.testButtonPrimary]} disabled={busy || alertPreferencesBusy}><Text style={styles.testButtonIcon}>🕌</Text><Text style={[styles.testButtonTitle, styles.testButtonPrimaryText]}>{locale === "ar" ? "اختبار الأذان" : "Test Adhan"}</Text><Text style={[styles.testButtonMeta, styles.testButtonPrimaryMeta]}>30 sec</Text></Pressable></View></View>
    </ScrollView>
  );

  const nextIndex = next ? PRAYER_KEYS.indexOf(next.prayer) : -1;
  const followingKey = nextIndex < 0 ? undefined : PRAYER_KEYS[(nextIndex + 1) % PRAYER_KEYS.length];
  const followingDay = next && (nextIndex === PRAYER_KEYS.length - 1 ? addDateDays(next.dateKey, 1) : next.dateKey);
  const followingTime = followingDay && followingKey ? prayerTimes[followingDay]?.[followingKey] : undefined;
  const moreScreen = <SettingsHub locale={locale} onToggleLocale={toggleLocale} onOpenAlerts={() => setActiveTab("alerts")} onOpenWallDisplays={() => setRemoteControllerOpen(true)} onOpenEmailAlerts={onOpenEmailAlerts} widgetPreview={{ now, next, day: next ? prayerTimes[next.dateKey] : undefined, following: followingKey && followingTime ? { prayer: followingKey, time: followingTime } : undefined }} />;

  const body = isMasjidTv ? masjidTvScreen : tabletWallScreen ?? (activeTab === "quran"
    ? <Quran locale={locale} onBackHome={() => { setQuranAppNavVisible(true); setQuranOwnsAudioSurface(false); setActiveTab("home"); }} onAppNavVisibilityChange={setQuranAppNavVisible} onLocalAudioSurfaceChange={setQuranOwnsAudioSurface} />
    : activeTab === "quiz"
      ? <QuizGamesHub locale={locale} dateKey={todayKey} stats={quizStats} onStatsChange={setQuizStats} onBackHome={() => setActiveTab("home")} />
      : activeTab === "alerts"
        ? alertsScreen
        : activeTab === "events"
          ? <IslamicEventsPage locale={locale} todayKey={todayKey} onBack={() => setActiveTab("home")} />
          : activeTab === "qibla"
            ? <QiblaDirectionScreen locale={locale} onBack={() => setActiveTab("home")} />
            : activeTab === "mosques"
              ? <NearbyMosquesPage locale={locale} onBack={() => setActiveTab("home")} />
              : activeTab === "more"
              ? moreScreen
              : homeScreen);

  const navItems: Array<{ tab: AppTab; emoji: string; en: string; ar: string }> = [
    { tab: "home", emoji: "🏠", en: "Home", ar: "الرئيسية" },
    { tab: "quran", emoji: "📖", en: "Qur’an", ar: "القرآن" },
    { tab: "quiz", emoji: "🎮", en: "Games", ar: "ألعاب" },
    { tab: "alerts", emoji: "🔔", en: "Alerts", ar: "تنبيهات" },
    { tab: "more", emoji: "•••", en: "More", ar: "المزيد" }
  ];

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom", "left", "right"]}>
      <StatusBar hidden={isPortraitWallTablet || isMasjidTv} style="dark" /><View style={styles.flex}>{body}</View>{!isMasjidTv ? <WallRemoteController visible={remoteControllerOpen} onClose={() => setRemoteControllerOpen(false)} /> : null}
      {!isPortraitWallTablet && !isMasjidTv && (activeTab !== "quran" || !quranOwnsAudioSurface) && globalQuranAudio.state !== "idle" && globalQuranAudio.state !== "error" ? <View style={styles.globalAudioBar}><View style={styles.globalAudioCopy}><Text style={styles.globalAudioEyebrow}>{locale === "ar" ? "تشغيل القرآن" : "QUR’AN AUDIO"}</Text><Text numberOfLines={1} style={styles.globalAudioTitle}>{globalQuranAudio.title || (locale === "ar" ? "القرآن الكريم" : "Qur’an playback")}</Text>{globalQuranAudio.subtitle ? <Text numberOfLines={1} style={styles.globalAudioMeta}>{globalQuranAudio.subtitle}</Text> : null}</View><Pressable onPress={() => QuranAudio?.previous()} style={styles.globalAudioButton}><Text style={styles.globalAudioButtonText}>‹</Text></Pressable><Pressable onPress={() => globalQuranAudio.state === "playing" ? QuranAudio?.pause() : QuranAudio?.resume()} style={styles.globalAudioMain}><Text style={styles.globalAudioMainText}>{globalQuranAudio.state === "playing" ? "Ⅱ" : "▶"}</Text></Pressable><Pressable onPress={() => QuranAudio?.next()} style={styles.globalAudioButton}><Text style={styles.globalAudioButtonText}>›</Text></Pressable><Pressable onPress={() => QuranAudio?.stop()} style={styles.globalAudioStop}><Text style={styles.globalAudioStopText}>■</Text></Pressable></View> : null}
      {!isPortraitWallTablet && !isMasjidTv && activeTab !== "qibla" && (activeTab !== "quran" || quranAppNavVisible) ? <View style={styles.bottomNav}>{navItems.map((item) => { const active = activeTab === item.tab; return <Pressable key={item.tab} onPress={() => setActiveTab(item.tab)} style={[styles.navItem, active && styles.navItemActive]}><Text style={[styles.navEmoji, active && styles.navEmojiActive]}>{item.emoji}</Text><Text style={[styles.navLabel, active && styles.navLabelActive]}>{locale === "ar" ? item.ar : item.en}</Text></Pressable>; })}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  alertMasterCard: { borderRadius: 23, backgroundColor: "#fff", borderWidth: 1, borderColor: "#dfe5df", padding: 14, flexDirection: "row", alignItems: "center", gap: 11, marginTop: 17 },
  alertMasterLogo: { width: 49, height: 49, borderRadius: 15, backgroundColor: "#003d33", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  alertMasterLogoImage: { width: 45, height: 45 },
  alertMasterEyebrow: { color: "#9b7a39", fontSize: 7, fontWeight: "900", letterSpacing: 1 },
  alertPreferenceCard: { borderRadius: 23, backgroundColor: "#fffdf8", borderWidth: 1, borderColor: "#e1d9ca", padding: 14, marginTop: 11 },
  alertPreferenceHeading: { flexDirection: "row", gap: 10, marginBottom: 13 },
  alertPreferenceEyebrow: { color: "#9b7a39", fontSize: 7, fontWeight: "900", letterSpacing: 1 },
  alertPreferenceTitle: { color: "#173f35", fontSize: 17, fontWeight: "900", marginTop: 3 },
  alertPreferenceText: { color: "#748079", fontSize: 9, lineHeight: 14, marginTop: 4 },
  alertSaving: { minHeight: 38, borderRadius: 13, backgroundColor: "#edf5f1", marginTop: 10, paddingHorizontal: 11, flexDirection: "row", alignItems: "center", gap: 8 },
  alertSavingText: { flex: 1, color: "#526d64", fontSize: 8.5, fontWeight: "800" },
  emailLogoWrap: { width: 45, height: 45, borderRadius: 14, backgroundColor: "#003d33", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  emailLogo: { width: 41, height: 41 },
  flex: { flex: 1 }, safe: { flex: 1, backgroundColor: "#f7f4ec" }, loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#f7f4ec", gap: 14 }, loadingText: { color: "#355c52", fontSize: 15 }, content: { padding: 18, paddingBottom: 28 }, header: { flexDirection: "row", alignItems: "center", gap: 11, marginBottom: 16 }, menuButton: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "#fff", borderWidth: 1, borderColor: "#e0ddd5" }, menuIcon: { color: "#173f35", fontSize: 21, fontWeight: "700" }, headerLogo: { width: 42, height: 42, borderRadius: 13, backgroundColor: "#003d33" }, brandText: { flex: 1 }, title: { color: "#173f35", fontSize: 17, fontWeight: "900" }, subtitle: { color: "#74817c", fontSize: 11, marginTop: 3 }, languageButton: { minWidth: 46, height: 42, borderWidth: 1, borderColor: "#d8d4ca", borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "#fbf9f4" }, languageText: { color: "#0b5b47", fontWeight: "900", fontSize: 13 },
  dateHero: { minHeight: 130, flexDirection: "row", alignItems: "center", borderRadius: 24, backgroundColor: "#eee8dc", borderWidth: 1, borderColor: "#e0d8c8", padding: 16, overflow: "hidden" }, dateCopy: { flex: 1 }, datePrimary: { color: "#173f35", fontSize: 16, fontWeight: "900" }, dateHijri: { color: "#577269", fontSize: 12, fontWeight: "700", marginTop: 5 }, syncRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 }, syncDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#20a269" }, syncDotSaved: { backgroundColor: "#d5a93b" }, syncText: { color: "#7b807a", fontSize: 9, fontWeight: "800" }, heroLogoShell: { width: 112, height: 96, borderRadius: 26, backgroundColor: "#003d33", alignItems: "center", justifyContent: "center", overflow: "hidden" }, heroLogo: { width: 96, height: 96 },
  eventCountdownCard: { marginTop: 13, borderRadius: 23, backgroundColor: "#fff6da", borderWidth: 1, borderColor: "#e2c872", padding: 13, flexDirection: "row", alignItems: "center", gap: 10 }, eventCountdownIcon: { width: 50, height: 50, borderRadius: 17, backgroundColor: "#0b654f", alignItems: "center", justifyContent: "center" }, eventCountdownEmoji: { fontSize: 25 }, eventCountdownCopy: { flex: 1 }, eventCountdownEyebrow: { color: "#9d782d", fontSize: 7, fontWeight: "900", letterSpacing: 1 }, eventCountdownTitle: { color: "#173f35", fontSize: 15, fontWeight: "900", marginTop: 2 }, eventCountdownText: { color: "#6f766e", fontSize: 8.5, lineHeight: 13, marginTop: 3 }, eventCountdownArrow: { color: "#0b654f", fontSize: 28 },
  nextCard: { backgroundColor: "#0a634d", borderRadius: 27, padding: 19, marginTop: 14, shadowColor: "#164d3f", shadowOpacity: 0.13, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 }, nextTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }, nextEyebrow: { color: "#c2ddd4", fontSize: 9, fontWeight: "900", letterSpacing: 1.5 }, nextName: { color: "#fff", fontSize: 35, fontWeight: "900", marginTop: 5 }, nextArabic: { color: "#cae0d8", fontSize: 15, marginTop: 1 }, nextIconBubble: { width: 62, height: 62, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,.12)" }, nextIcon: { fontSize: 32 }, nextBottomRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 19 }, nextTime: { color: "#fff", fontSize: 24, fontWeight: "900" }, countdownPill: { backgroundColor: "rgba(255,255,255,.13)", borderRadius: 99, paddingHorizontal: 11, paddingVertical: 7 }, countdownText: { color: "#e7f2ee", fontSize: 11, fontWeight: "800" }, progressTrack: { height: 4, backgroundColor: "rgba(255,255,255,.17)", borderRadius: 3, marginTop: 15, overflow: "hidden" }, progressFill: { width: "56%", height: 4, backgroundColor: "#f2cc72", borderRadius: 3 },
  sectionHeadingRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 23, marginBottom: 10 }, sectionTitle: { color: "#173f35", fontSize: 19, fontWeight: "900" }, sectionHint: { color: "#7d8984", fontSize: 8, marginTop: 3, maxWidth: 260 }, sectionMeta: { color: "#77837e", fontSize: 10, fontWeight: "700" }, prayerList: { backgroundColor: "#fff", borderRadius: 22, borderWidth: 1, borderColor: "#dfddd5", overflow: "hidden" }, prayerRow: { minHeight: 67, flexDirection: "row", alignItems: "center", paddingHorizontal: 13, borderBottomWidth: 1, borderBottomColor: "#efede8" }, prayerRowActive: { backgroundColor: "#dff2e9", borderLeftWidth: 4, borderLeftColor: "#0b654f" }, prayerRowMuted: { backgroundColor: "#f5f1e9" }, prayerRowPressed: { opacity: .72 }, prayerIconWrap: { width: 39, height: 39, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "#f1f3ef", marginRight: 11 }, prayerIconWrapActive: { backgroundColor: "#d8eee5" }, prayerIcon: { fontSize: 20 }, prayerNameBlock: { flex: 1 }, prayerSubRow: { flexDirection: "row", alignItems: "center", gap: 6 }, tomorrowTag: { color: "#0b654f", backgroundColor: "#cce8dc", borderRadius: 99, paddingHorizontal: 6, paddingVertical: 2, fontSize: 7, fontWeight: "900", overflow: "hidden" }, prayerName: { color: "#173f35", fontSize: 14, fontWeight: "900" }, prayerOtherName: { color: "#8a9691", fontSize: 11, marginTop: 1 }, prayerRight: { alignItems: "flex-end", gap: 4 }, audioPill: { minWidth: 62, borderRadius: 99, backgroundColor: "#e5f2ec", paddingHorizontal: 7, paddingVertical: 3, alignItems: "center" }, audioPillMuted: { backgroundColor: "#eee5d9" }, audioPillText: { color: "#0b654f", fontSize: 5.8, fontWeight: "900", letterSpacing: .4 }, audioPillTextMuted: { color: "#8b6f59" }, prayerTime: { color: "#173f35", fontSize: 15, fontWeight: "900" }, prayerActiveText: { color: "#0a654f" }, prayerActiveMuted: { color: "#679385" }, emptyText: { padding: 18, color: "#75827d" },
  quizCard: { marginTop: 16, borderRadius: 23, backgroundColor: "#fff", borderWidth: 1, borderColor: "#dedbd2", padding: 15 }, quizTopRow: { flexDirection: "row", alignItems: "center", gap: 11 }, quizIconWrap: { width: 49, height: 49, borderRadius: 17, backgroundColor: "#f0e9d7", alignItems: "center", justifyContent: "center" }, quizIcon: { fontSize: 25 }, quizCopy: { flex: 1 }, quizEyebrow: { color: "#a27d32", fontSize: 8, fontWeight: "900", letterSpacing: 1.2 }, quizTitle: { color: "#173f35", fontSize: 17, fontWeight: "900", marginTop: 2 }, quizDescription: { color: "#78837e", fontSize: 10, lineHeight: 14, marginTop: 2 }, quizArrow: { color: "#0b5b47", fontSize: 27 }, quizStats: { flexDirection: "row", gap: 7, marginTop: 13 }, quizStat: { flex: 1, minHeight: 67, backgroundColor: "#f7f6f1", borderRadius: 15, alignItems: "center", justifyContent: "center", padding: 6 }, quizStatEmoji: { fontSize: 17 }, quizStatValue: { color: "#244e43", fontSize: 11, fontWeight: "900", marginTop: 2, textAlign: "center" }, quizStatLabel: { color: "#919994", fontSize: 8, marginTop: 1 }, quizNextBadge: { color: "#7c785f", fontSize: 9, fontWeight: "700", marginTop: 10, textAlign: "center" }, smartGrid: { flexDirection: "row", gap: 10, marginTop: 14 }, smartCard: { flex: 1, minHeight: 104, borderRadius: 21, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e1ded6", padding: 14 }, smartEmoji: { fontSize: 24 }, smartTitle: { color: "#173f35", fontSize: 14, fontWeight: "900", marginTop: 7 }, smartText: { color: "#89938f", fontSize: 10, marginTop: 2 },
  eventsEntryCard: { marginTop: 11, borderRadius: 22, backgroundColor: "#eaf4ef", borderWidth: 1, borderColor: "#cfe1d9", padding: 14, flexDirection: "row", alignItems: "center", gap: 11 }, eventsEntryIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: "#0b654f", alignItems: "center", justifyContent: "center" }, eventsEntryEmoji: { fontSize: 24 }, eventsEntryCopy: { flex: 1 }, eventsEntryEyebrow: { color: "#8f7136", fontSize: 7, fontWeight: "900", letterSpacing: 1 }, eventsEntryTitle: { color: "#173f35", fontSize: 15, fontWeight: "900", marginTop: 2 }, eventsEntryText: { color: "#74817c", fontSize: 9, marginTop: 3 }, eventsEntryArrow: { color: "#0b654f", fontSize: 28 },
  inspirationCard: { flexDirection: "row", gap: 12, marginTop: 14, borderRadius: 22, backgroundColor: "#f0ebe1", padding: 15 }, inspirationIcon: { width: 47, height: 47, borderRadius: 16, backgroundColor: "#fff9ec", alignItems: "center", justifyContent: "center" }, inspirationEmoji: { fontSize: 25 }, inspirationCopy: { flex: 1 }, inspirationEyebrow: { color: "#a58448", fontSize: 8, fontWeight: "900", letterSpacing: 1.2 }, inspirationText: { color: "#304f47", fontSize: 13, fontWeight: "800", lineHeight: 18, marginTop: 3 }, inspirationRef: { color: "#8a8b7f", fontSize: 9, fontWeight: "700", marginTop: 4 }, footer: { color: "#8a928e", fontSize: 9, textAlign: "center", marginTop: 22 }, pageEyebrow: { color: "#17705b", fontSize: 10, fontWeight: "900", letterSpacing: 1.5, marginTop: 2 }, pageTitle: { color: "#173f35", fontSize: 29, lineHeight: 34, fontWeight: "900", marginTop: 5 }, pageSubtitle: { color: "#75827d", fontSize: 13, lineHeight: 19, marginTop: 5, marginBottom: 17 }, settingsCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#fff", borderRadius: 22, borderWidth: 1, borderColor: "#dfddd5", padding: 15 }, settingIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: "#e8f3ee", alignItems: "center", justifyContent: "center" }, settingEmoji: { fontSize: 24 }, settingCopy: { flex: 1 }, settingTitle: { color: "#173f35", fontSize: 14, fontWeight: "900" }, settingText: { color: "#7c8984", fontSize: 10, lineHeight: 15, marginTop: 3 }, settingStatus: { color: "#087052", fontSize: 9, fontWeight: "900", marginTop: 5 }, settingArrow: { color: "#0b5b47", fontSize: 28 }, emailCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#f0ebe1", borderRadius: 22, borderWidth: 1, borderColor: "#dfd6c6", padding: 15, marginTop: 11 }, emailIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: "#fffaf0", alignItems: "center", justifyContent: "center" }, emailEmoji: { fontSize: 23 }, testCard: { marginTop: 12, padding: 17, borderRadius: 22, backgroundColor: "#fff", borderWidth: 1, borderColor: "#dfddd5" }, testTitle: { color: "#173f35", fontSize: 16, fontWeight: "900" }, testDescription: { color: "#75827d", fontSize: 11, lineHeight: 17, marginTop: 4 }, testRow: { flexDirection: "row", gap: 9, marginTop: 13 }, testButton: { flex: 1, minHeight: 85, borderRadius: 17, borderWidth: 1, borderColor: "#d7e2dd", backgroundColor: "#f7faf8", padding: 11, justifyContent: "center" }, testButtonPrimary: { backgroundColor: "#0b5b47", borderColor: "#0b5b47" }, testButtonIcon: { fontSize: 20 }, testButtonTitle: { color: "#164b3e", fontSize: 11, fontWeight: "900", marginTop: 5 }, testButtonMeta: { color: "#8b9792", fontSize: 9, marginTop: 2 }, testButtonPrimaryText: { color: "#fff" }, testButtonPrimaryMeta: { color: "#bdd9cf" }, moreRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72, backgroundColor: "#fff", borderRadius: 20, borderWidth: 1, borderColor: "#e0ddd5", paddingHorizontal: 14, marginBottom: 9 }, moreEmoji: { fontSize: 24 }, moreCopy: { flex: 1 }, moreTitle: { color: "#173f35", fontSize: 13, fontWeight: "900" }, moreText: { color: "#85908c", fontSize: 10, lineHeight: 14, marginTop: 2 }, sourceCard: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72, backgroundColor: "#edf6f1", borderRadius: 20, paddingHorizontal: 14, marginTop: 4 }, sourceEmoji: { fontSize: 24 },
  globalAudioBar: { minHeight: 62, flexDirection: "row", alignItems: "center", gap: 7, marginHorizontal: 10, marginBottom: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 22, backgroundColor: "#113f35", shadowColor: "#000", shadowOpacity: .18, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 10 }, globalAudioCopy: { flex: 1, minWidth: 0 }, globalAudioEyebrow: { color: "#b9d7ce", fontSize: 7, fontWeight: "900", letterSpacing: .8 }, globalAudioTitle: { color: "#fff", fontSize: 10, fontWeight: "900", marginTop: 2 }, globalAudioMeta: { color: "#b9d0c8", fontSize: 7, marginTop: 1 }, globalAudioButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,.09)", alignItems: "center", justifyContent: "center" }, globalAudioButtonText: { color: "#fff", fontSize: 24, lineHeight: 26, fontWeight: "700" }, globalAudioMain: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" }, globalAudioMainText: { color: "#0b654f", fontSize: 16, fontWeight: "900" }, globalAudioStop: { width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(255,255,255,.09)", alignItems: "center", justifyContent: "center" }, globalAudioStopText: { color: "#f0d7cf", fontSize: 11, fontWeight: "900" }, bottomNav: { minHeight: 68, flexDirection: "row", alignItems: "center", justifyContent: "space-around", backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: "#e4e1d9", paddingHorizontal: 8, paddingTop: 5 }, navItem: { flex: 1, minHeight: 54, alignItems: "center", justifyContent: "center", borderRadius: 16 }, navItemActive: { backgroundColor: "#edf5f1" }, navEmoji: { fontSize: 17, color: "#6c7974" }, navEmojiActive: { color: "#0b5b47" }, navLabel: { color: "#7f8a85", fontSize: 9, fontWeight: "700", marginTop: 2 }, navLabelActive: { color: "#0b5b47", fontWeight: "900" }
});
