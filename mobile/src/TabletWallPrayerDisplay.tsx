import AsyncStorage from "@react-native-async-storage/async-storage";
import { useKeepAwake } from "expo-keep-awake";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  Animated,
  ImageBackground,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View
} from "react-native";
import PrayerAudio from "../modules/prayer-audio";
import type { PrayerAlertPreferences } from "./alertPreferences";
import { formatPrayerTime } from "./time";
import { PRAYER_KEYS, type PrayerDay, type PrayerKey } from "./types";
import {
  ensureWallDisplayRegistered,
  publishWallDeviceSettings,
  refreshWallPairingCode,
  startWallDeviceSync,
  type WallDeviceIdentity
} from "./wallRemote";

type Locale = "en" | "ar";
type NextPrayer = { prayer: PrayerKey; time: string; secondsRemaining: number; isTomorrow: boolean };
type Props = {
  locale: Locale;
  now: Date;
  shortDate: string;
  hijriDate: string;
  locationLabel?: string;
  today?: PrayerDay;
  next: NextPrayer | null;
  preferences: PrayerAlertPreferences;
  alertsEnabled?: boolean;
  onTogglePrayer: (prayer: PrayerKey) => void;
  onOpenQibla: () => void;
  onTestNotification?: () => void;
  onTestAdhan?: () => void;
  onEnableAlerts?: () => void;
  onRefreshPrayers?: () => void;
};

type TextTarget = "clock" | "location" | "date" | "arabic" | "english" | "prayerTime" | "countdown" | "adhan" | "bottomArabic" | "bottomEnglish" | "bottomTime";
type FontWeight = "400" | "500" | "600" | "700" | "800" | "900";
type TextAppearance = { color: string; fontFamily: string; fontSize: number; fontWeight: FontWeight };
type SmartStage = "normal" | "twenty" | "ten" | "five" | "adhan";
type WallDisplaySettings = {
  backgroundPreset: string;
  customBackgroundUri: string;
  remoteBackgroundUrl: string;
  backgroundOverlayOpacity: number;
  backgroundColor: string;
  patternColor: string;
  patternOpacity: number;
  cardColor: string;
  cardBorderColor: string;
  cardBorderWidth: number;
  cardRadius: number;
  bottomCardColor: string;
  bottomCardBorderColor: string;
  selectedBottomColor: string;
  selectedBottomBorderColor: string;
  clockShadowColor: string;
  clockShadowRadius: number;
  clockShadowDepth: number;
  clockEdgeColor: string;
  clockEdgeWidth: number;
  autoSlide: boolean;
  slideSeconds: number;
  lockMinutes: number;
  transitionMs: number;
  showSeconds: boolean;
  showEnglish: boolean;
  showCountdown: boolean;
  showAdhanControl: boolean;
  showBottomCards: boolean;
  bottomCardHeight: number;
  smartPrayerStages: boolean;
  ramadanMode: boolean;
  autoBrightness: boolean;
  dayBrightness: number;
  nightBrightness: number;
  nightDimAfterIsha: boolean;
  burnInProtection: boolean;
  designerLocked: boolean;
  text: Record<TextTarget, TextAppearance>;
};

const NAMES: Record<PrayerKey, { en: string; ar: string }> = {
  fajr: { en: "Fajr", ar: "الفجر" },
  dhuhr: { en: "Dhuhr", ar: "الظهر" },
  asr: { en: "Asr", ar: "العصر" },
  maghrib: { en: "Maghrib", ar: "المغرب" },
  isha: { en: "Isha", ar: "العشاء" }
};
const GLYPHS: Record<PrayerKey, string> = { fajr: "◒", dhuhr: "☀", asr: "◐", maghrib: "◓", isha: "☾" };
const WALL_SETTINGS_KEY = "hassoun:tablet-wall-display:settings:v8";
const FONT_CHOICES = ["System", "sans-serif", "sans-serif-medium", "sans-serif-black", "sans-serif-condensed", "sans-serif-light", "sans-serif-thin", "serif", "serif-monospace", "monospace", "cursive", "Noto Naskh Arabic", "Noto Kufi Arabic", "Noto Sans Arabic", "Traditional Arabic"];
const COLOR_SWATCHES = ["#FFFFFF", "#FFFDF6", "#FFF9EB", "#F6E7B0", "#F1D27A", "#E8C767", "#D7A93A", "#C89932", "#9E6D13", "#0A5B48", "#07503F", "#03392F", "#102D27", "#171717", "#3A2A12", "#7A2D2D", "#9B2335", "#315D89", "#5E4A8A"];
const BACKGROUNDS = [
  { id: "ivory", name: "Ivory Masjid", base: "#F7F1E3", pattern: "#D3B15A" },
  { id: "pearl", name: "Pearl", base: "#FCF8EE", pattern: "#CDAF66" },
  { id: "dawn", name: "Warm Dawn", base: "#F5E5C5", pattern: "#B78C3A" },
  { id: "sage", name: "Soft Sage", base: "#E8EFE7", pattern: "#73927C" },
  { id: "emerald", name: "Emerald", base: "#0A4E3D", pattern: "#D9B85D" },
  { id: "night", name: "Night", base: "#10221E", pattern: "#BBA35B" }
];

const defaultText: Record<TextTarget, TextAppearance> = {
  clock: { color: "#FFFFFF", fontFamily: "sans-serif-black", fontSize: 218, fontWeight: "900" },
  location: { color: "#0A493C", fontFamily: "sans-serif-medium", fontSize: 18, fontWeight: "800" },
  date: { color: "#0A493C", fontFamily: "sans-serif-medium", fontSize: 18, fontWeight: "800" },
  arabic: { color: "#F0CC72", fontFamily: "Noto Naskh Arabic", fontSize: 122, fontWeight: "900" },
  english: { color: "#F5D985", fontFamily: "sans-serif-medium", fontSize: 34, fontWeight: "800" },
  prayerTime: { color: "#FFFFFF", fontFamily: "sans-serif-black", fontSize: 132, fontWeight: "900" },
  countdown: { color: "#F0CC72", fontFamily: "sans-serif-medium", fontSize: 30, fontWeight: "900" },
  adhan: { color: "#F6DB89", fontFamily: "sans-serif-medium", fontSize: 22, fontWeight: "800" },
  bottomArabic: { color: "#0A493C", fontFamily: "Noto Naskh Arabic", fontSize: 21, fontWeight: "900" },
  bottomEnglish: { color: "#0A493C", fontFamily: "sans-serif-medium", fontSize: 12, fontWeight: "700" },
  bottomTime: { color: "#0A493C", fontFamily: "sans-serif", fontSize: 19, fontWeight: "900" }
};

const DEFAULT_SETTINGS: WallDisplaySettings = {
  backgroundPreset: "ivory", customBackgroundUri: "", remoteBackgroundUrl: "", backgroundOverlayOpacity: 0.18,
  backgroundColor: "#F7F1E3", patternColor: "#D3B15A", patternOpacity: 0.16,
  cardColor: "#07503F", cardBorderColor: "#D9B65C", cardBorderWidth: 2, cardRadius: 36,
  bottomCardColor: "#FFFDF6", bottomCardBorderColor: "#0A5B48", selectedBottomColor: "#07503F", selectedBottomBorderColor: "#E8C767",
  clockShadowColor: "#5B3B08", clockShadowRadius: 10, clockShadowDepth: 10, clockEdgeColor: "#D8A42B", clockEdgeWidth: 3,
  autoSlide: true, slideSeconds: 9, lockMinutes: 5, transitionMs: 520,
  showSeconds: false, showEnglish: true, showCountdown: true, showAdhanControl: true, showBottomCards: true, bottomCardHeight: 106,
  smartPrayerStages: true, ramadanMode: false, autoBrightness: false, dayBrightness: 85, nightBrightness: 25, nightDimAfterIsha: false, burnInProtection: true, designerLocked: false,
  text: defaultText
};

function resolvedFont(fontFamily: string) { return fontFamily === "System" ? undefined : fontFamily; }
function validColor(value: string) { return /^#[0-9a-fA-F]{6}$/.test(value.trim()); }
function clamp(value: number, min: number, max: number) { return Math.max(min, Math.min(max, value)); }
function finalCountdownSeconds(next: NextPrayer | null, adhanPrayer: PrayerKey | null, showCountdown: boolean) {
  const seconds = next?.secondsRemaining;
  return showCountdown && !adhanPrayer && seconds != null && seconds > 0 && seconds <= 600 ? Math.ceil(seconds) : null;
}

function finalCountdownLabel(seconds: number, locale: Locale) {
  const format = new Intl.NumberFormat(locale === "ar" ? "ar-u-nu-arab" : "en", { minimumIntegerDigits: 2, useGrouping: false });
  return [format.format(Math.floor(seconds / 60)), format.format(seconds % 60)].join(":");
}

function useFinalCountdownPulse(active: boolean) {
  const [opacity] = useState(() => new Animated.Value(1));
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let alive = true;
    let changed = false;
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", enabled => {
      changed = true;
      setReduceMotion(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (alive && !changed) setReduceMotion(enabled);
    }).catch(() => {});
    return () => { alive = false; sub.remove(); };
  }, []);
  useEffect(() => {
    opacity.setValue(1);
    if (!active || reduceMotion) return;
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 0.76, duration: 850, useNativeDriver: true, isInteraction: false }),
      Animated.timing(opacity, { toValue: 1, duration: 850, useNativeDriver: true, isInteraction: false })
    ]));
    pulse.start();
    return () => { pulse.stop(); opacity.setValue(1); };
  }, [active, reduceMotion, opacity]);
  return opacity;
}

function remainingLabel(seconds: number, locale: Locale) {
  const safe = Math.max(0, Math.floor(seconds)); const hours = Math.floor(safe / 3600); const minutes = Math.floor((safe % 3600) / 60);
  if (safe < 60) return locale === "ar" ? `${safe} ثانية` : `${safe}s left`;
  if (safe < 3600) return locale === "ar" ? `${minutes} دقيقة` : `${Math.max(1, minutes)} minute${minutes === 1 ? "" : "s"} left`;
  return locale === "ar" ? `${hours} س ${minutes} د` : `${hours}h ${minutes}m left`;
}
function mergeSettings(raw: unknown): WallDisplaySettings { if (!raw || typeof raw !== "object") return DEFAULT_SETTINGS; const partial = raw as Partial<WallDisplaySettings>; return { ...DEFAULT_SETTINGS, ...partial, text: { ...DEFAULT_SETTINGS.text, ...(partial.text || {}) } }; }
function displayClock(now: Date, showSeconds: boolean) { let hour = now.getHours() % 12; if (hour === 0) hour = 12; const base = `${String(hour).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`; return showSeconds ? `${base}:${String(now.getSeconds()).padStart(2, "0")}` : base; }
function parsePrayerMinutes(value?: string) { if (!value) return null; const match = /(\d{1,2}):(\d{2})\s*([ap]\.?m\.?)?/i.exec(value.trim()); if (!match) return null; let hours = Number(match[1]); const minutes = Number(match[2]); const suffix = match[3]?.toLowerCase(); if (suffix) { if (hours === 12) hours = 0; if (suffix.startsWith("p")) hours += 12; } if (hours > 23 || minutes > 59) return null; return hours * 60 + minutes; }
function secondsFromPrayer(now: Date, value?: string) { const prayerMinutes = parsePrayerMinutes(value); if (prayerMinutes === null) return null; return now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds() - prayerMinutes * 60; }
function recentPrayer(today: PrayerDay | undefined, now: Date): PrayerKey | null { if (!today) return null; let selected: { prayer: PrayerKey; seconds: number } | null = null; for (const prayer of PRAYER_KEYS) { const seconds = secondsFromPrayer(now, today[prayer]); if (seconds === null || seconds < 0 || seconds > 240) continue; if (!selected || seconds < selected.seconds) selected = { prayer, seconds }; } return selected?.prayer ?? null; }
function stageFor(next: NextPrayer | null, adhanPrayer: PrayerKey | null, smart: boolean): SmartStage { if (!smart) return "normal"; if (adhanPrayer) return "adhan"; if (!next || next.isTomorrow) return "normal"; if (next.secondsRemaining <= 300) return "five"; if (next.secondsRemaining <= 600) return "ten"; if (next.secondsRemaining <= 1200) return "twenty"; return "normal"; }
function stageLabel(stage: SmartStage, locale: Locale, prayer: PrayerKey) { if (locale === "ar") { if (stage === "adhan") return "حان وقت الأذان"; if (stage === "five") return "أقل من ٥ دقائق • مثبت"; if (stage === "ten") return "١٠ دقائق للأذان"; if (stage === "twenty") return "الصلاة تقترب"; return "الصلاة القادمة"; } if (stage === "adhan") return `ADHAN NOW • ${NAMES[prayer].en.toUpperCase()}`; if (stage === "five") return "UNDER 5 MIN • LOCKED"; if (stage === "ten") return "10 MINUTES TO ADHAN"; if (stage === "twenty") return "PRAYER APPROACHING"; return "NEXT PRAYER"; }
function Stepper({ value, min, max, step = 1, onChange }: { value: number; min: number; max: number; step?: number; onChange: (value: number) => void }) { return <View style={styles.stepper}><Pressable onPress={() => onChange(clamp(value - step, min, max))} style={styles.stepButton}><Text style={styles.stepButtonText}>−</Text></Pressable><Text style={styles.stepValue}>{value}</Text><Pressable onPress={() => onChange(clamp(value + step, min, max))} style={styles.stepButton}><Text style={styles.stepButtonText}>+</Text></Pressable></View>; }
function ColorControl({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) { const [draft, setDraft] = useState(value); useEffect(() => setDraft(value), [value]); return <View style={styles.editorBlock}><Text style={styles.editorLabel}>{label}</Text><View style={styles.swatches}>{COLOR_SWATCHES.map((color) => <Pressable key={color} onPress={() => onChange(color)} style={[styles.swatch, { backgroundColor: color }, value?.toUpperCase() === color && styles.swatchSelected]} />)}</View><View style={styles.hexRow}><TextInput value={draft} onChangeText={setDraft} onEndEditing={() => validColor(draft) ? onChange(draft.toUpperCase()) : setDraft(value)} style={styles.hexInput} autoCapitalize="characters" maxLength={7} /></View></View>; }
function ToggleRow({ label, value, onValueChange, note }: { label: string; value: boolean; onValueChange: (value: boolean) => void; note?: string }) { return <View style={styles.toggleRow}><View style={styles.toggleCopy}><Text style={styles.toggleLabel}>{label}</Text>{note ? <Text style={styles.toggleNote}>{note}</Text> : null}</View><Switch value={value} onValueChange={onValueChange} /></View>; }

export default function TabletWallPrayerDisplay({ locale, now, shortDate, hijriDate, locationLabel = "Current location", today, next, preferences, alertsEnabled = false, onTogglePrayer, onOpenQibla, onTestNotification, onTestAdhan, onEnableAlerts, onRefreshPrayers }: Props) {
  useKeepAwake("hassoun-tablet-wall-display"); void hijriDate; void onOpenQibla;
  const [settings, setSettings] = useState<WallDisplaySettings>(DEFAULT_SETTINGS); const settingsRef = useRef(settings); settingsRef.current = settings;
  const [ready, setReady] = useState(false); const [editorOpen, setEditorOpen] = useState(false); const [editorTab, setEditorTab] = useState<"presets" | "text" | "boxes" | "behavior" | "smart" | "remote">("presets"); const [selectedTextTarget, setSelectedTextTarget] = useState<TextTarget>("clock");
  const [visibleIndex, setVisibleIndex] = useState(0); const [deviceIdentity, setDeviceIdentity] = useState<WallDeviceIdentity | null>(null); const [remoteOnline, setRemoteOnline] = useState(false); const [batteryLevel, setBatteryLevel] = useState<number | null>(null); const [charging, setCharging] = useState(false); const [burnShift, setBurnShift] = useState({ x: 0, y: 0 });
  const transition = useRef(new Animated.Value(1)).current; const previousIndex = useRef(visibleIndex); const applyingRemote = useRef(false);

  useEffect(() => { void AsyncStorage.getItem(WALL_SETTINGS_KEY).then((saved) => { if (!saved) return; try { setSettings(mergeSettings(JSON.parse(saved))); } catch {} }).finally(() => setReady(true)); }, []);
  useEffect(() => { if (!ready) return; void AsyncStorage.setItem(WALL_SETTINGS_KEY, JSON.stringify(settings)); try { PrayerAudio?.setRamadanMaghribMode(Boolean(settings.ramadanMode)); } catch {} }, [settings, ready]);

  useEffect(() => {
    if (!ready) return; let cancelled = false; let stopSync: (() => void) | null = null;
    void ensureWallDisplayRegistered("Hassoun Wall Display", settingsRef.current).then(({ identity, display }) => {
      if (cancelled) return; setDeviceIdentity(identity); setRemoteOnline(true);
      if (display.settings && Object.keys(display.settings).length) { applyingRemote.current = true; setSettings(mergeSettings(display.settings)); }
      stopSync = startWallDeviceSync({ identity, initialSettingsVersion: display.settingsVersion || 0, initialCommandVersion: 0,
        onSettings: (incoming) => { applyingRemote.current = true; setSettings(mergeSettings(incoming)); setRemoteOnline(true); },
        onCommand: async (incoming) => { const command = String(incoming.command || ""); if (command === "test_notification") onTestNotification?.(); if (command === "test_adhan") onTestAdhan?.(); if (command === "enable_alerts") onEnableAlerts?.(); if (command === "refresh_prayers") onRefreshPrayers?.(); if (command === "show_next_prayer" && next && !next.isTomorrow) setVisibleIndex(Math.max(0, PRAYER_KEYS.indexOf(next.prayer))); if (command === "resume_auto") setSettings((current) => ({ ...current, autoSlide: true })); if (command === "lock_designer") setSettings((current) => ({ ...current, designerLocked: true })); if (command === "unlock_designer") setSettings((current) => ({ ...current, designerLocked: false })); if (command === "dim_now" || command === "wake_now") { try { const Brightness = await import("expo-brightness"); await Brightness.setBrightnessAsync(command === "dim_now" ? 0.12 : Math.max(0.2, settingsRef.current.dayBrightness / 100)); } catch {} } },
        getStatus: () => ({ online: true, nextPrayer: next?.prayer || null, secondsRemaining: next?.secondsRemaining ?? null, location: locationLabel, alertsEnabled, exactAlarms: (() => { try { return Boolean(PrayerAudio?.canScheduleExactAlarms()); } catch { return false; } })(), ramadanMode: settingsRef.current.ramadanMode, smartStage: stageFor(next, recentPrayer(today, new Date()), settingsRef.current.smartPrayerStages), batteryLevel, charging, designerLocked: settingsRef.current.designerLocked })
      });
    }).catch(() => setRemoteOnline(false));
    return () => { cancelled = true; stopSync?.(); };
  }, [ready]);

  useEffect(() => { if (!ready || !deviceIdentity) return; if (applyingRemote.current) { applyingRemote.current = false; return; } const id = setTimeout(() => { void publishWallDeviceSettings(settings).then(() => setRemoteOnline(true)).catch(() => setRemoteOnline(false)); }, 700); return () => clearTimeout(id); }, [settings, ready, deviceIdentity]);
  useEffect(() => { let cancelled = false; const readBattery = async () => { try { const Battery = await import("expo-battery"); const [level, state] = await Promise.all([Battery.getBatteryLevelAsync(), Battery.getBatteryStateAsync()]); if (!cancelled) { setBatteryLevel(level); setCharging(state === Battery.BatteryState.CHARGING || state === Battery.BatteryState.FULL); } } catch {} }; void readBattery(); const id = setInterval(() => void readBattery(), 30_000); return () => { cancelled = true; clearInterval(id); }; }, []);
  useEffect(() => { if (!settings.burnInProtection) { setBurnShift({ x: 0, y: 0 }); return; } const shifts = [{ x: 0, y: 0 }, { x: 2, y: -1 }, { x: -2, y: 1 }, { x: 1, y: 2 }, { x: -1, y: -2 }]; let index = Math.floor(Date.now() / 300_000) % shifts.length; setBurnShift(shifts[index]); const id = setInterval(() => { index = (index + 1) % shifts.length; setBurnShift(shifts[index]); }, 300_000); return () => clearInterval(id); }, [settings.burnInProtection]);
  useEffect(() => { if (!settings.autoBrightness) return; const applyBrightness = async () => { try { const Brightness = await import("expo-brightness"); const ishaMinutes = parsePrayerMinutes(today?.isha); const nowMinutes = now.getHours() * 60 + now.getMinutes(); const afterIsha = settings.nightDimAfterIsha && ishaMinutes !== null && nowMinutes >= ishaMinutes; const isNight = afterIsha || now.getHours() >= 21 || now.getHours() < 5; await Brightness.setBrightnessAsync(clamp((isNight ? settings.nightBrightness : settings.dayBrightness) / 100, 0.05, 1)); } catch {} }; void applyBrightness(); }, [settings.autoBrightness, settings.dayBrightness, settings.nightBrightness, settings.nightDimAfterIsha, today?.isha, now.getHours(), now.getMinutes()]);

  const nextIndex = next && !next.isTomorrow ? PRAYER_KEYS.indexOf(next.prayer) : -1; const adhanPrayer = useMemo(() => recentPrayer(today, now), [today, now]); const smartStage = stageFor(next, adhanPrayer, settings.smartPrayerStages); const countdownSeconds = finalCountdownSeconds(next, adhanPrayer, settings.showCountdown); const countdownOnly = countdownSeconds !== null; const locked = smartStage === "adhan" || (nextIndex >= 0 && Boolean(next && next.secondsRemaining <= settings.lockMinutes * 60));
  const finalCountdownOpacity = useFinalCountdownPulse(countdownOnly);
  useEffect(() => { if (adhanPrayer) setVisibleIndex(PRAYER_KEYS.indexOf(adhanPrayer)); else if (locked && nextIndex >= 0) setVisibleIndex(nextIndex); }, [adhanPrayer, locked, nextIndex]);
  useEffect(() => { if (locked || !settings.autoSlide || editorOpen) return; const id = setInterval(() => setVisibleIndex((current) => (current + 1) % PRAYER_KEYS.length), clamp(settings.slideSeconds, 3, 60) * 1000); return () => clearInterval(id); }, [locked, settings.autoSlide, settings.slideSeconds, editorOpen]);
  useEffect(() => { if (previousIndex.current === visibleIndex) return; previousIndex.current = visibleIndex; transition.setValue(0); Animated.timing(transition, { toValue: 1, duration: clamp(settings.transitionMs, 120, 1800), useNativeDriver: true }).start(); }, [transition, visibleIndex, settings.transitionMs]);

  const prayer = PRAYER_KEYS[visibleIndex] ?? PRAYER_KEYS[0]; const prayerTime = today?.[prayer] ?? (next?.prayer === prayer ? next.time : ""); const isUpcoming = next?.prayer === prayer && !next.isTomorrow; const isAdhanNow = adhanPrayer === prayer; const muted = !preferences[prayer].athan; const backgroundUri = settings.customBackgroundUri || settings.remoteBackgroundUrl; const customBackground = Boolean(backgroundUri); const clockText = useMemo(() => displayClock(now, settings.showSeconds), [now, settings.showSeconds]); const displayStage: SmartStage = isAdhanNow ? "adhan" : isUpcoming ? smartStage : "normal";
  const updateSettings = (patch: Partial<WallDisplaySettings>) => setSettings((current) => ({ ...current, ...patch })); const updateText = (target: TextTarget, patch: Partial<TextAppearance>) => setSettings((current) => ({ ...current, text: { ...current.text, [target]: { ...current.text[target], ...patch } } }));
  const choosePreset = (id: string) => { const preset = BACKGROUNDS.find((item) => item.id === id); if (preset) updateSettings({ backgroundPreset: id, customBackgroundUri: "", remoteBackgroundUrl: "", backgroundColor: preset.base, patternColor: preset.pattern }); };
  const pickBackground = async () => { try { const [ImagePicker, FileSystem] = await Promise.all([import("expo-image-picker"), import("expo-file-system/legacy")]); const permission = await ImagePicker.requestMediaLibraryPermissionsAsync(); if (!permission.granted) { Alert.alert("Photo access needed", "Allow Hassoun to access your photos so it can save a wall background."); return; } const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: false, quality: 0.92 }); const asset = result.canceled ? undefined : result.assets[0]; if (!asset?.uri || !FileSystem.documentDirectory) return; const extMatch = /\.([a-zA-Z0-9]{2,5})(?:\?|$)/.exec(asset.fileName || asset.uri); const extension = extMatch?.[1]?.toLowerCase() || "jpg"; const target = `${FileSystem.documentDirectory}hassoun-wall-background.${extension}`; await FileSystem.deleteAsync(target, { idempotent: true }).catch(() => undefined); await FileSystem.copyAsync({ from: asset.uri, to: target }); const info = await FileSystem.getInfoAsync(target); if (!info.exists) throw new Error("The selected photo could not be saved."); updateSettings({ customBackgroundUri: target, remoteBackgroundUrl: "", backgroundPreset: "custom", backgroundOverlayOpacity: Math.min(settings.backgroundOverlayOpacity, 0.28) }); } catch (error) { Alert.alert("Background could not be saved", String(error)); } };
  const textStyle = (target: TextTarget) => ({ color: settings.text[target].color, fontFamily: resolvedFont(settings.text[target].fontFamily), fontSize: settings.text[target].fontSize, fontWeight: settings.text[target].fontWeight });
  const openDesigner = () => { if (settings.designerLocked) { Alert.alert("Wall designer locked", "This wall display is locked from its paired remote controller. Unlock it remotely to edit locally."); return; } setEditorOpen(true); };
  const refreshPairing = async () => { try { setDeviceIdentity(await refreshWallPairingCode()); } catch (error) { Alert.alert("Pairing unavailable", String(error)); } };
  const stageCardStyle = displayStage === "adhan" ? { borderColor: "#FFD66B", borderWidth: Math.max(4, settings.cardBorderWidth), shadowOpacity: 0.52, shadowRadius: 28 } : displayStage === "five" ? { borderColor: "#F6CF62", borderWidth: Math.max(3, settings.cardBorderWidth), shadowOpacity: 0.42, shadowRadius: 22 } : displayStage === "ten" ? { borderColor: "#E9C35B", borderWidth: Math.max(3, settings.cardBorderWidth), shadowOpacity: 0.34, shadowRadius: 18 } : displayStage === "twenty" ? { borderColor: "#D9B65C", borderWidth: Math.max(2, settings.cardBorderWidth), shadowOpacity: 0.28, shadowRadius: 16 } : {};

  const content = <View style={[styles.screen, { backgroundColor: customBackground ? "transparent" : settings.backgroundColor, transform: [{ translateX: burnShift.x }, { translateY: burnShift.y }] }]}>
    <View pointerEvents="none" style={styles.patternLayer}><View style={[styles.mosqueGlow, { borderColor: settings.patternColor, opacity: settings.patternOpacity }]} /><Text style={[styles.patternLeft, { color: settings.patternColor, opacity: settings.patternOpacity }]}>│\n│\n♢\n│\n│</Text><Text style={[styles.patternRight, { color: settings.patternColor, opacity: settings.patternOpacity }]}>│\n│\n♢\n│\n│</Text></View>
    <View style={styles.metaRow}><Text numberOfLines={1} style={[styles.metaItem, textStyle("location")]}>⌖  {locationLabel}</Text><View style={styles.metaDivider} /><Text numberOfLines={1} style={[styles.metaItem, textStyle("date")]}>▣  {shortDate}</Text></View>
    <Pressable onLongPress={openDesigner} delayLongPress={650} style={styles.clockArea}><View style={styles.clockStack}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.48} style={[styles.clock3d, textStyle("clock"), { color: settings.clockShadowColor, transform: [{ translateY: settings.clockShadowDepth }, { translateX: 2 }] }]}>{clockText}</Text>{[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,y], index) => <Text key={`edge-${index}`} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.48} style={[styles.clockEdge, textStyle("clock"), { color: settings.clockEdgeColor, transform: [{ translateX: x * settings.clockEdgeWidth }, { translateY: y * settings.clockEdgeWidth }] }]}>{clockText}</Text>)}<Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.48} style={[styles.clockFace, textStyle("clock"), { textShadowColor: settings.clockShadowColor, textShadowRadius: settings.clockShadowRadius, textShadowOffset: { width: 0, height: 4 } }]}>{clockText}</Text></View></Pressable>
    <Animated.View style={[styles.mainCard, { backgroundColor: settings.cardColor, borderColor: settings.cardBorderColor, borderWidth: settings.cardBorderWidth, borderRadius: settings.cardRadius, opacity: transition, transform: [{ scale: transition.interpolate({ inputRange: [0, 1], outputRange: [0.975, 1] }) }] }, countdownOnly && styles.finalCountdownCard, stageCardStyle]}>
      {countdownSeconds !== null && next ? (
        <View testID="wall-final-countdown" style={styles.finalCountdownContent}>
          <Text style={[styles.finalCountdownHeading, { color: settings.text.countdown.color }]}>{locale === "ar" ? "الصلاة القادمة" : "NEXT PRAYER"}</Text>
          <View style={styles.finalCountdownNames}>
            <Text style={[styles.finalCountdownName, { color: settings.text.arabic.color }]}>{NAMES[next.prayer].ar}</Text>
            {settings.showEnglish ? <Text style={[styles.finalCountdownName, { color: settings.text.english.color }]}>{NAMES[next.prayer].en}</Text> : null}
          </View>
          <Animated.Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4}
            style={[textStyle("prayerTime"), styles.finalCountdownDigits, { opacity: finalCountdownOpacity }]}>
            {finalCountdownLabel(countdownSeconds, locale)}
          </Animated.Text>
          <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.finalCountdownProgress}>
            {Array.from({ length: 10 }, (_, index) => (
              <View key={index} style={styles.finalCountdownSegment}>
                <View style={[styles.finalCountdownFill, {
                  backgroundColor: settings.text.countdown.color,
                  width: `${Math.min(100, Math.max(0, (countdownSeconds / 60 - index) * 100))}%`
                }]} />
              </View>
            ))}
          </View>
        </View>
      ) : <><View style={styles.cardOrnamentTop}><View style={[styles.goldLine, { backgroundColor: settings.cardBorderColor }]} /><Text style={[styles.ornament, { color: settings.cardBorderColor }]}>◆</Text><View style={[styles.goldLine, { backgroundColor: settings.cardBorderColor }]} /></View><View style={[styles.nextPill, displayStage === "adhan" && styles.adhanNowPill]}><Text style={[styles.nextPillText, displayStage === "adhan" && styles.adhanNowPillText]}>{isUpcoming || isAdhanNow ? stageLabel(displayStage, locale, prayer) : (locale === "ar" ? "الصلاة" : "PRAYER")}</Text></View><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.56} style={[styles.prayerArabic, textStyle("arabic")]}>{NAMES[prayer].ar}</Text>{settings.showEnglish ? <Text style={[styles.prayerEnglish, textStyle("english")]}>{NAMES[prayer].en}</Text> : null}<View style={styles.cardDivider}><View style={[styles.dividerLine, { backgroundColor: settings.cardBorderColor }]} /><Text style={[styles.dividerStar, { color: settings.cardBorderColor }]}>۞</Text><View style={[styles.dividerLine, { backgroundColor: settings.cardBorderColor }]} /></View><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.55} style={[styles.prayerTime, textStyle("prayerTime")]}>{prayerTime ? formatPrayerTime(prayerTime, locale) : "--:--"}</Text>{settings.showCountdown && isUpcoming && next && !isAdhanNow ? <Text style={[styles.countdown, textStyle("countdown")]}>{displayStage === "five" ? "◷  " : ""}{remainingLabel(next.secondsRemaining, locale)}</Text> : isAdhanNow ? <Text style={[styles.countdown, textStyle("countdown")]}>●  {locale === "ar" ? "الأذان الآن" : "Adhan is playing now"}</Text> : <View style={styles.countdownSpacer} />}<View style={styles.actionRow}>{settings.showAdhanControl ? <Pressable onPress={() => onTogglePrayer(prayer)} style={[styles.adhanButton, { borderColor: settings.cardBorderColor }]}><Text style={[styles.adhanText, textStyle("adhan")]}>{muted ? "🔇  Adhan Off" : "🔊  Adhan On"}</Text></Pressable> : null}{prayer === "maghrib" ? <Pressable onPress={() => updateSettings({ ramadanMode: !settings.ramadanMode })} style={[styles.ramadanButton, settings.ramadanMode && styles.ramadanButtonOn]}><Text style={[styles.ramadanButtonText, settings.ramadanMode && styles.ramadanButtonTextOn]}>🌙 Ramadan Mode {settings.ramadanMode ? "ON" : "OFF"}</Text></Pressable> : null}</View>{locked && !isAdhanNow ? <Text style={styles.lockedText}>{locale === "ar" ? "مثبت حتى وقت الصلاة" : `Locked on ${NAMES[prayer].en} until prayer time`}</Text> : null}</>}
    </Animated.View>
    {settings.showBottomCards ? <View style={[styles.bottomStrip, { height: settings.bottomCardHeight }]}>{PRAYER_KEYS.map((key, index) => { const active = index === visibleIndex; const approaching = next?.prayer === key && !next.isTomorrow && smartStage !== "normal"; const time = today?.[key] ?? ""; return <Pressable key={key} onPress={() => setVisibleIndex(index)} style={[styles.bottomCard, { backgroundColor: active ? settings.selectedBottomColor : settings.bottomCardColor, borderColor: active || approaching ? settings.selectedBottomBorderColor : settings.bottomCardBorderColor, borderWidth: approaching ? 2 : 1 }, approaching && styles.bottomApproaching]}><Text numberOfLines={1} style={[styles.bottomArabic, textStyle("bottomArabic"), active && styles.bottomActiveText]}>{NAMES[key].ar}</Text><Text numberOfLines={1} style={[styles.bottomEnglish, textStyle("bottomEnglish"), active && styles.bottomActiveText]}>{NAMES[key].en}</Text><Text style={[styles.bottomGlyph, active && styles.bottomActiveText]}>{GLYPHS[key]}</Text><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={[styles.bottomTime, textStyle("bottomTime"), active && styles.bottomActiveGold]}>{time ? formatPrayerTime(time, locale).replace(/\s?[ap]\.?m\.?/i, "") : "--:--"}</Text></Pressable>; })}</View> : null}

    <Modal visible={editorOpen} animationType="slide" transparent onRequestClose={() => setEditorOpen(false)}><View style={styles.modalShade}><View style={styles.editorSheet}><View style={styles.editorHeader}><View style={styles.editorHeaderCopy}><Text style={styles.editorTitle}>Wall Display Designer</Text><Text style={styles.editorHint}>Press and hold the large clock anytime to reopen.</Text></View><Pressable onPress={() => setEditorOpen(false)} style={styles.closeButton}><Text style={styles.closeButtonText}>Done</Text></Pressable></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.editorTabs}>{(["presets", "text", "boxes", "behavior", "smart", "remote"] as const).map((tab) => <Pressable key={tab} onPress={() => setEditorTab(tab)} style={[styles.editorTab, editorTab === tab && styles.editorTabActive]}><Text style={[styles.editorTabText, editorTab === tab && styles.editorTabTextActive]}>{tab.toUpperCase()}</Text></Pressable>)}</ScrollView><ScrollView contentContainerStyle={styles.editorContent}>
      {editorTab === "presets" ? <><Text style={styles.editorSection}>Background</Text><View style={styles.presetGrid}>{BACKGROUNDS.map((item) => <Pressable key={item.id} onPress={() => choosePreset(item.id)} style={[styles.presetCard, { backgroundColor: item.base, borderColor: settings.backgroundPreset === item.id ? "#0A5B48" : "#D8D2C4" }]}><Text style={{ color: item.base === "#0A4E3D" || item.base === "#10221E" ? "#FFF" : "#173F35", fontWeight: "800" }}>{item.name}</Text></Pressable>)}</View><Pressable onPress={() => void pickBackground()} style={styles.uploadButton}><Text style={styles.uploadButtonText}>Upload your own background</Text></Pressable>{settings.customBackgroundUri ? <Text style={styles.savedPhotoText}>✓ Custom photo saved permanently on this tablet</Text> : null}<Text style={styles.editorLabel}>Photo overlay strength</Text><Stepper value={Math.round(settings.backgroundOverlayOpacity * 100)} min={0} max={90} step={5} onChange={(value) => updateSettings({ backgroundOverlayOpacity: value / 100 })} /><Text style={styles.editorLabel}>Islamic pattern strength</Text><Stepper value={Math.round(settings.patternOpacity * 100)} min={0} max={40} step={5} onChange={(value) => updateSettings({ patternOpacity: value / 100 })} /></> : null}
      {editorTab === "text" ? <><Text style={styles.editorSection}>Choose text element</Text><View style={styles.targetGrid}>{(Object.keys(settings.text) as TextTarget[]).map((target) => <Pressable key={target} onPress={() => setSelectedTextTarget(target)} style={[styles.targetChip, selectedTextTarget === target && styles.targetChipActive]}><Text style={[styles.targetChipText, selectedTextTarget === target && styles.targetChipTextActive]}>{target}</Text></Pressable>)}</View>{selectedTextTarget === "clock" ? <><Text style={styles.editorLabel}>Quick clock looks</Text><View style={styles.fontGrid}><Pressable onPress={() => { updateText("clock", { color: "#FFFFFF", fontFamily: "sans-serif-black", fontSize: 218, fontWeight: "900" }); updateSettings({ clockEdgeColor: "#D8A42B", clockEdgeWidth: 3, clockShadowColor: "#5B3B08", clockShadowDepth: 10, clockShadowRadius: 10 }); }} style={styles.fontChip}><Text style={styles.fontChipText}>White + Gold 3D</Text></Pressable><Pressable onPress={() => { updateText("clock", { color: "#FFF9EB", fontFamily: "serif", fontSize: 212, fontWeight: "900" }); updateSettings({ clockEdgeColor: "#C89932", clockEdgeWidth: 2, clockShadowColor: "#3A2A12", clockShadowDepth: 8, clockShadowRadius: 8 }); }} style={styles.fontChip}><Text style={styles.fontChipText}>Classic Gold</Text></Pressable><Pressable onPress={() => { updateText("clock", { color: "#FFFFFF", fontFamily: "sans-serif-condensed", fontSize: 236, fontWeight: "900" }); updateSettings({ clockEdgeColor: "#9E6D13", clockEdgeWidth: 4, clockShadowColor: "#171717", clockShadowDepth: 12, clockShadowRadius: 12 }); }} style={styles.fontChip}><Text style={styles.fontChipText}>Bold Wall</Text></Pressable></View></> : null}<ColorControl label="Text color" value={settings.text[selectedTextTarget].color} onChange={(color) => updateText(selectedTextTarget, { color })} /><Text style={styles.editorLabel}>Font size</Text><Stepper value={settings.text[selectedTextTarget].fontSize} min={8} max={280} step={2} onChange={(fontSize) => updateText(selectedTextTarget, { fontSize })} /><Text style={styles.editorLabel}>Font</Text><View style={styles.fontGrid}>{FONT_CHOICES.map((font) => <Pressable key={font} onPress={() => updateText(selectedTextTarget, { fontFamily: font })} style={[styles.fontChip, settings.text[selectedTextTarget].fontFamily === font && styles.fontChipActive]}><Text style={styles.fontChipText}>{font}</Text></Pressable>)}</View>{selectedTextTarget === "clock" ? <><ColorControl label="Clock gold/edge color" value={settings.clockEdgeColor} onChange={(clockEdgeColor) => updateSettings({ clockEdgeColor })} /><Text style={styles.editorLabel}>Clock edge thickness</Text><Stepper value={settings.clockEdgeWidth} min={0} max={8} step={1} onChange={(clockEdgeWidth) => updateSettings({ clockEdgeWidth })} /><ColorControl label="Clock shadow color" value={settings.clockShadowColor} onChange={(clockShadowColor) => updateSettings({ clockShadowColor })} /><Text style={styles.editorLabel}>Clock 3D depth</Text><Stepper value={settings.clockShadowDepth} min={0} max={20} step={1} onChange={(clockShadowDepth) => updateSettings({ clockShadowDepth })} /><Text style={styles.editorLabel}>Clock shadow softness</Text><Stepper value={settings.clockShadowRadius} min={0} max={20} step={1} onChange={(clockShadowRadius) => updateSettings({ clockShadowRadius })} /></> : null}</> : null}
      {editorTab === "boxes" ? <><ColorControl label="Main prayer card" value={settings.cardColor} onChange={(cardColor) => updateSettings({ cardColor })} /><ColorControl label="Main card border" value={settings.cardBorderColor} onChange={(cardBorderColor) => updateSettings({ cardBorderColor })} /><Text style={styles.editorLabel}>Main card border width</Text><Stepper value={settings.cardBorderWidth} min={0} max={8} step={1} onChange={(cardBorderWidth) => updateSettings({ cardBorderWidth })} /><Text style={styles.editorLabel}>Main card corner radius</Text><Stepper value={settings.cardRadius} min={0} max={64} step={2} onChange={(cardRadius) => updateSettings({ cardRadius })} /><ColorControl label="Bottom cards" value={settings.bottomCardColor} onChange={(bottomCardColor) => updateSettings({ bottomCardColor })} /><ColorControl label="Selected bottom card" value={settings.selectedBottomColor} onChange={(selectedBottomColor) => updateSettings({ selectedBottomColor })} /><Text style={styles.editorLabel}>Bottom card height</Text><Stepper value={settings.bottomCardHeight} min={64} max={150} step={4} onChange={(bottomCardHeight) => updateSettings({ bottomCardHeight })} /></> : null}
      {editorTab === "behavior" ? <><Text style={styles.editorSection}>Wall display behavior</Text><ToggleRow label="Auto-slide prayers" value={settings.autoSlide} onValueChange={(autoSlide) => updateSettings({ autoSlide })} /><ToggleRow label="Show seconds on clock" value={settings.showSeconds} onValueChange={(showSeconds) => updateSettings({ showSeconds })} /><ToggleRow label="Show English prayer name" value={settings.showEnglish} onValueChange={(showEnglish) => updateSettings({ showEnglish })} /><ToggleRow label="Show countdown" value={settings.showCountdown} onValueChange={(showCountdown) => updateSettings({ showCountdown })} /><ToggleRow label="Show Adhan control" value={settings.showAdhanControl} onValueChange={(showAdhanControl) => updateSettings({ showAdhanControl })} /><ToggleRow label="Show bottom prayer strip" value={settings.showBottomCards} onValueChange={(showBottomCards) => updateSettings({ showBottomCards })} /><Text style={styles.editorLabel}>Seconds between slides</Text><Stepper value={settings.slideSeconds} min={3} max={60} onChange={(slideSeconds) => updateSettings({ slideSeconds })} /><Text style={styles.editorLabel}>Lock on next prayer (minutes)</Text><Stepper value={settings.lockMinutes} min={1} max={30} onChange={(lockMinutes) => updateSettings({ lockMinutes })} /><Text style={[styles.editorSection, { marginTop: 24 }]}>Sound & alert test</Text><Text style={styles.editorHint}>Hassoun will tell you if notification or exact-alarm access needs to be enabled.</Text><View style={styles.soundTestGrid}><Pressable onPress={onTestNotification} style={styles.soundTestButton}><Text style={styles.soundTestTitle}>🔔 Test notification chime</Text><Text style={styles.soundTestSub}>Arrives in about 15 seconds</Text></Pressable><Pressable onPress={onTestAdhan} style={styles.soundTestButton}><Text style={styles.soundTestTitle}>🕌 Test Fajr Adhan</Text><Text style={styles.soundTestSub}>Starts in about 30 seconds</Text></Pressable>{!alertsEnabled ? <Pressable onPress={onEnableAlerts} style={[styles.soundTestButton, styles.enableAlertsButton]}><Text style={[styles.soundTestTitle, { color: "#FFF" }]}>Enable / repair prayer alerts</Text><Text style={[styles.soundTestSub, { color: "#E8F2EE" }]}>Checks notification + exact-alarm requirements</Text></Pressable> : <View style={styles.soundStatus}><Text style={styles.soundStatusText}>✓ Prayer alerts enabled</Text></View>}</View></> : null}
      {editorTab === "smart" ? <><Text style={styles.editorSection}>Smart wall features</Text><ToggleRow label="Smart prayer approach stages" value={settings.smartPrayerStages} onValueChange={(smartPrayerStages) => updateSettings({ smartPrayerStages })} note="20 min subtle cue • 10 min stronger cue • 5 min lock • Adhan Now mode" /><ToggleRow label="🌙 Ramadan mode for Maghrib" value={settings.ramadanMode} onValueChange={(ramadanMode) => updateSettings({ ramadanMode })} note="At Maghrib: special Ramadan audio 3 times, then normal Adhan + dua. Off = normal sequence." /><ToggleRow label="Automatic day/night brightness" value={settings.autoBrightness} onValueChange={(autoBrightness) => updateSettings({ autoBrightness })} /><Text style={styles.editorLabel}>Day brightness %</Text><Stepper value={settings.dayBrightness} min={10} max={100} step={5} onChange={(dayBrightness) => updateSettings({ dayBrightness })} /><Text style={styles.editorLabel}>Night brightness %</Text><Stepper value={settings.nightBrightness} min={5} max={80} step={5} onChange={(nightBrightness) => updateSettings({ nightBrightness })} /><ToggleRow label="Dim after Isha" value={settings.nightDimAfterIsha} onValueChange={(nightDimAfterIsha) => updateSettings({ nightDimAfterIsha })} /><ToggleRow label="Burn-in protection" value={settings.burnInProtection} onValueChange={(burnInProtection) => updateSettings({ burnInProtection })} note="Gently moves static elements by a few pixels over time." /></> : null}
      {editorTab === "remote" ? <><Text style={styles.editorSection}>Remote Wall Control</Text><Text style={styles.remoteIntro}>Pair this wall tablet with Hassoun on another phone. Once paired, the phone can control the wall design, smart behavior, Ramadan mode and sound tests from anywhere with internet.</Text><View style={styles.pairingCard}><Text style={styles.pairingLabel}>PAIRING CODE</Text><Text style={styles.pairingCode}>{deviceIdentity?.pairingCode || "------"}</Text><Text style={styles.editorHint}>{remoteOnline ? "● Remote service online" : "○ Remote service reconnecting"}</Text><Pressable onPress={() => void refreshPairing()} style={styles.refreshPairButton}><Text style={styles.refreshPairText}>Generate new pairing code</Text></Pressable></View><Text style={styles.remoteInstruction}>On your phone: open Hassoun → tap Wall Displays → enter this code.</Text>{batteryLevel !== null ? <Text style={styles.remoteStatus}>Tablet battery: {Math.round(batteryLevel * 100)}% {charging ? "• Charging" : ""}</Text> : null}<Text style={styles.remoteStatus}>Alerts: {alertsEnabled ? "Enabled" : "Off"} • Exact alarms: {(() => { try { return PrayerAudio?.canScheduleExactAlarms() ? "Ready" : "Needs attention"; } catch { return "Unknown"; } })()}</Text><ToggleRow label="Lock local designer" value={settings.designerLocked} onValueChange={(designerLocked) => updateSettings({ designerLocked })} note="When locked, future changes must be made from a paired controller until remotely unlocked." /></> : null}
      <Pressable onPress={() => setSettings(DEFAULT_SETTINGS)} style={styles.resetButton}><Text style={styles.resetButtonText}>Reset to approved Hassoun wall design</Text></Pressable>
    </ScrollView></View></View></Modal>
  </View>;
  if (customBackground) return <ImageBackground source={{ uri: backgroundUri }} resizeMode="cover" style={styles.backgroundImage}><View pointerEvents="none" style={[styles.backgroundVeil, { backgroundColor: `rgba(255,249,235,${clamp(settings.backgroundOverlayOpacity, 0, 0.9)})` }]} />{content}</ImageBackground>;
  return content;
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 14, paddingTop: 4, paddingBottom: 8, overflow: "hidden" }, backgroundImage: { flex: 1 }, backgroundVeil: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }, patternLayer: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  mosqueGlow: { position: "absolute", left: "3%", right: "3%", bottom: 94, height: 390, borderWidth: 2, borderRadius: 210 }, patternLeft: { position: "absolute", left: 5, top: "32%", fontSize: 32, lineHeight: 48, textAlign: "center" }, patternRight: { position: "absolute", right: 5, top: "32%", fontSize: 32, lineHeight: 48, textAlign: "center" },
  metaRow: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18, paddingHorizontal: 16 }, metaItem: { flexShrink: 1, textAlign: "center" }, metaDivider: { width: 1, height: 24, backgroundColor: "#9AAEA5" },
  clockArea: { height: 208, justifyContent: "center", alignItems: "center", marginTop: -8 }, clockStack: { width: "100%", height: 202, justifyContent: "center", alignItems: "center" }, clock3d: { position: "absolute", width: "100%", textAlign: "center", letterSpacing: -5 }, clockEdge: { position: "absolute", width: "100%", textAlign: "center", letterSpacing: -5 }, clockFace: { position: "absolute", width: "100%", textAlign: "center", letterSpacing: -5 },
  finalCountdownCard: { justifyContent: "center" },
  finalCountdownContent: { width: "100%", alignItems: "center", justifyContent: "center", gap: 12 },
  finalCountdownHeading: { fontSize: 17, fontWeight: "900", textAlign: "center", letterSpacing: 1 },
  finalCountdownNames: { alignItems: "center", gap: 3 },
  finalCountdownName: { fontSize: 31, fontWeight: "900", textAlign: "center" },
  finalCountdownProgress: { flexDirection: "row", direction: "ltr", width: "78%", maxWidth: 540, gap: 5 },
  finalCountdownSegment: { flex: 1, height: 7, borderRadius: 4, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.2)" },
  finalCountdownFill: { height: "100%", borderRadius: 4 },
  finalCountdownDigits: { width: "100%", textAlign: "center", fontVariant: ["tabular-nums"], writingDirection: "ltr" },
  mainCard: { flex: 1, minHeight: 0, marginHorizontal: 10, marginTop: 0, marginBottom: 10, paddingHorizontal: 22, paddingVertical: 12, alignItems: "center", justifyContent: "space-evenly", shadowColor: "#3F3319", shadowOpacity: 0.28, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 10 }, cardOrnamentTop: { width: "68%", flexDirection: "row", alignItems: "center", gap: 10, marginBottom: -4 }, goldLine: { flex: 1, height: 1 }, ornament: { fontSize: 18 },
  nextPill: { borderWidth: 1, borderColor: "#D9B65C", borderRadius: 999, paddingHorizontal: 28, paddingVertical: 9 }, nextPillText: { color: "#F0CC72", fontWeight: "900", fontSize: 17, letterSpacing: 1.3 }, adhanNowPill: { backgroundColor: "#F3D06D", borderColor: "#FFF1B0" }, adhanNowPillText: { color: "#063E32" }, prayerArabic: { width: "100%", textAlign: "center", lineHeight: 142, textShadowColor: "rgba(0,0,0,.36)", textShadowRadius: 6, textShadowOffset: { width: 0, height: 5 } }, prayerEnglish: { textAlign: "center", marginTop: -8 }, cardDivider: { width: "78%", flexDirection: "row", alignItems: "center", gap: 12 }, dividerLine: { height: 1, flex: 1 }, dividerStar: { fontSize: 25 }, prayerTime: { width: "100%", textAlign: "center", lineHeight: 146, textShadowColor: "rgba(0,0,0,.48)", textShadowRadius: 6, textShadowOffset: { width: 0, height: 5 } }, countdown: { textAlign: "center", marginTop: -6 }, countdownSpacer: { height: 32 },
  actionRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 10 }, adhanButton: { minWidth: 205, minHeight: 50, borderWidth: 1, borderRadius: 999, paddingHorizontal: 20, alignItems: "center", justifyContent: "center" }, adhanText: { textAlign: "center" }, ramadanButton: { minWidth: 205, minHeight: 50, borderWidth: 1, borderColor: "#D9B65C", borderRadius: 999, paddingHorizontal: 16, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,.06)" }, ramadanButtonOn: { backgroundColor: "#E7C25B" }, ramadanButtonText: { color: "#F6DB89", fontWeight: "900", fontSize: 14 }, ramadanButtonTextOn: { color: "#064336" }, lockedText: { color: "#D7C88E", fontSize: 11, fontWeight: "700", marginTop: -2 },
  bottomStrip: { flexDirection: "row", gap: 6, marginHorizontal: 0 }, bottomCard: { flex: 1, borderRadius: 15, alignItems: "center", justifyContent: "center", paddingHorizontal: 3, paddingVertical: 6 }, bottomApproaching: { shadowColor: "#C99D32", shadowOpacity: 0.35, shadowRadius: 8, elevation: 4 }, bottomArabic: { lineHeight: 27 }, bottomEnglish: { marginTop: -2 }, bottomGlyph: { color: "#B78D31", fontSize: 17, lineHeight: 19 }, bottomTime: { marginTop: -2 }, bottomActiveText: { color: "#F7E8B5" }, bottomActiveGold: { color: "#F0CC72" },
  modalShade: { flex: 1, backgroundColor: "rgba(0,0,0,.38)", justifyContent: "flex-end" }, editorSheet: { height: "80%", backgroundColor: "#FFFDF7", borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: "hidden" }, editorHeader: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, editorHeaderCopy: { flex: 1, paddingRight: 10 }, editorTitle: { color: "#143F35", fontSize: 21, fontWeight: "900" }, editorHint: { color: "#79847E", fontSize: 11, marginTop: 3 }, closeButton: { backgroundColor: "#07503F", borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10 }, closeButtonText: { color: "#FFF", fontWeight: "900" }, editorTabs: { paddingHorizontal: 14, gap: 6, paddingBottom: 4 }, editorTab: { minWidth: 88, borderRadius: 12, paddingVertical: 9, alignItems: "center", backgroundColor: "#EEE9DE" }, editorTabActive: { backgroundColor: "#07503F" }, editorTabText: { color: "#66736D", fontWeight: "900", fontSize: 10 }, editorTabTextActive: { color: "#FFF" },
  editorContent: { padding: 18, paddingBottom: 42 }, editorSection: { color: "#143F35", fontSize: 17, fontWeight: "900", marginBottom: 10 }, presetGrid: { flexDirection: "row", flexWrap: "wrap", gap: 9 }, presetCard: { width: "31%", minHeight: 64, borderWidth: 2, borderRadius: 14, alignItems: "center", justifyContent: "center", padding: 6 }, uploadButton: { marginTop: 12, borderRadius: 14, backgroundColor: "#EDE7D8", padding: 14, alignItems: "center" }, uploadButtonText: { color: "#143F35", fontWeight: "900" }, savedPhotoText: { color: "#167257", fontWeight: "800", fontSize: 11, marginTop: 8, textAlign: "center" }, editorBlock: { marginTop: 14 }, editorLabel: { color: "#344E47", fontSize: 12, fontWeight: "900", marginTop: 14, marginBottom: 8 }, swatches: { flexDirection: "row", flexWrap: "wrap", gap: 7 }, swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: "#CCC" }, swatchSelected: { borderWidth: 3, borderColor: "#0A5B48" }, hexRow: { flexDirection: "row", marginTop: 8 }, hexInput: { minWidth: 120, borderWidth: 1, borderColor: "#D7D1C5", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, color: "#143F35", backgroundColor: "#FFF" },
  targetGrid: { flexDirection: "row", flexWrap: "wrap", gap: 7 }, targetChip: { borderWidth: 1, borderColor: "#D7D1C5", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7 }, targetChipActive: { backgroundColor: "#07503F", borderColor: "#07503F" }, targetChipText: { color: "#53655F", fontSize: 10, fontWeight: "800" }, targetChipTextActive: { color: "#FFF" }, fontGrid: { flexDirection: "row", flexWrap: "wrap", gap: 7 }, fontChip: { borderWidth: 1, borderColor: "#D5CEC2", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 }, fontChipActive: { backgroundColor: "#E8D9A7", borderColor: "#C89A2C" }, fontChipText: { color: "#29493F", fontSize: 10, fontWeight: "700" }, stepper: { flexDirection: "row", alignItems: "center", gap: 12 }, stepButton: { width: 40, height: 36, borderRadius: 10, backgroundColor: "#E9E4D9", alignItems: "center", justifyContent: "center" }, stepButtonText: { color: "#07503F", fontSize: 22, fontWeight: "900" }, stepValue: { minWidth: 45, textAlign: "center", color: "#173F35", fontWeight: "900" },
  soundTestGrid: { gap: 10, marginTop: 12 }, soundTestButton: { borderWidth: 1, borderColor: "#D4B45A", backgroundColor: "#FFF8E8", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 13 }, soundTestTitle: { color: "#17483D", fontSize: 14, fontWeight: "900" }, soundTestSub: { color: "#6B756F", fontSize: 11, marginTop: 3 }, enableAlertsButton: { backgroundColor: "#07503F", borderColor: "#07503F" }, soundStatus: { borderRadius: 14, backgroundColor: "#E3F2EB", padding: 12, alignItems: "center" }, soundStatusText: { color: "#07503F", fontWeight: "900" }, toggleRow: { minHeight: 54, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#E7E1D5" }, toggleCopy: { flex: 1, paddingRight: 12 }, toggleLabel: { color: "#23473D", fontWeight: "800", fontSize: 13 }, toggleNote: { color: "#7A837F", fontSize: 10, lineHeight: 14, marginTop: 3 },
  pairingCard: { marginTop: 12, borderWidth: 1, borderColor: "#D6BC73", backgroundColor: "#FFF7E4", borderRadius: 20, padding: 18, alignItems: "center" }, pairingLabel: { color: "#6D684E", fontSize: 10, fontWeight: "900", letterSpacing: 1.4 }, pairingCode: { color: "#07503F", fontSize: 42, lineHeight: 52, fontWeight: "900", letterSpacing: 6 }, refreshPairButton: { marginTop: 12, backgroundColor: "#07503F", borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10 }, refreshPairText: { color: "#FFF", fontWeight: "900" }, remoteIntro: { color: "#53655F", lineHeight: 18, fontSize: 12 }, remoteInstruction: { color: "#344E47", fontWeight: "800", fontSize: 12, marginTop: 14, lineHeight: 18 }, remoteStatus: { color: "#5B6B65", fontSize: 11, marginTop: 8 }, resetButton: { marginTop: 26, borderRadius: 14, borderWidth: 1, borderColor: "#C9A448", paddingVertical: 13, alignItems: "center" }, resetButtonText: { color: "#765815", fontWeight: "900" }
});
