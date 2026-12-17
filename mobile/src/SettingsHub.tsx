import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useColorScheme
} from "react-native";
import HassounWidget, { type HassounWidgetAppearance, type HassounWidgetCountdownStyle, type HassounWidgetFocus, type HassounWidgetLayout, type HassounWidgetPreferences, type HassounWidgetTheme, type HassounWidgetTimeSize } from "../modules/hassoun-widget";
import { ReaderSettingsSheet, useQuranAppearance } from "./quran/quranRendering";
import { submitSupportMessage } from "./support";
import BrandMark from "./BrandMark";
import VoiceAssistantsPage from "./VoiceAssistantsPage";
import PermissionsStatusPage from "./PermissionsStatusPage";
import FeatureGuidePage from "./FeatureGuidePage";
import AboutHassounPage from "./AboutHassounPage";
import PrayerCalculationSettingsPage from "./PrayerCalculationSettingsPage";
import ConnectDisplayPage from "./ConnectDisplayPage";
import MasjidDisplayPage from "./MasjidDisplayPage";

type SettingsPage = "root" | "about" | "guide" | "contact" | "privacy" | "terms" | "data" | "permissions" | "widgets" | "calculation" | "displays" | "connectDisplay" | "masjidDisplay" | "voiceAssistants";

type Props = {
  locale: "en" | "ar";
  onToggleLocale: () => void;
  onOpenAlerts: () => void;
  onOpenWallDisplays: () => void;
  onOpenEmailAlerts?: () => void;
};

const PUBLIC_BASE = "https://hassoun.app";

const WIDGET_THEME_META: Record<HassounWidgetTheme, { bg: string; fg: string; muted: string; accent: string; border: string }> = {
  emerald: { bg: "#0B654F", fg: "#FFFFFF", muted: "#C7DDD6", accent: "#F0D27A", border: "#D2B25A" },
  ivory: { bg: "#FFF7E8", fg: "#173F35", muted: "#7D725F", accent: "#B27A23", border: "#D8B875" },
  ocean: { bg: "#3B7EAB", fg: "#FFFFFF", muted: "#D8ECF8", accent: "#F5D784", border: "#9FD1EE" },
  sunset: { bg: "#CB8291", fg: "#FFFFFF", muted: "#F9E4E1", accent: "#FFE29C", border: "#F2C9A2" },
  midnight: { bg: "#10294A", fg: "#FFFFFF", muted: "#CAD7E7", accent: "#F3D083", border: "#7186A2" }
};

function Row({ emoji, title, text, onPress }: { emoji: string; title: string; text: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.row}>
      <View style={styles.rowIcon}><Text style={styles.rowEmoji}>{emoji}</Text></View>
      <View style={styles.rowCopy}><Text style={styles.rowTitle}>{title}</Text><Text style={styles.rowText}>{text}</Text></View>
      <Text style={styles.arrow}>›</Text>
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <View style={styles.section}><Text style={styles.sectionLabel}>{title}</Text>{children}</View>;
}

function BackHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={styles.subHeader}>
      <Pressable onPress={onBack} style={styles.backButton}><Text style={styles.backText}>‹</Text></Pressable>
      <Text style={styles.subHeaderTitle}>{title}</Text>
    </View>
  );
}

function LegalCard({ title, children }: { title: string; children: React.ReactNode }) {
  return <View style={styles.legalCard}><Text style={styles.legalTitle}>{title}</Text><View style={styles.legalBody}>{children}</View></View>;
}

export default function SettingsHub({ locale, onToggleLocale, onOpenAlerts, onOpenWallDisplays, onOpenEmailAlerts }: Props) {
  const ar = locale === "ar";
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const systemColorScheme = useColorScheme();
  const [page, setPage] = useState<SettingsPage>("root");
  const [settingsRouteReady, setSettingsRouteReady] = useState(false);
  const settingsCurrentPageRef = useRef<SettingsPage>("root");
  settingsCurrentPageRef.current = page;
  const [settingsPageRestoredV3, setSettingsPageRestoredV3] = useState(false);
  const [settingsPageRestored, setSettingsPageRestored] = useState(false);
  const [readerOpen, setReaderOpen] = useState(false);

  // HASSOUN_SETTINGS_NESTED_RESUME_V1
  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem("hassoun:settings-nested-route:v1")
      .then((saved) => {
        if (alive && saved) setPage(saved as SettingsPage);
      })
      .finally(() => { if (alive) setSettingsRouteReady(true); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!settingsRouteReady) return;
    void AsyncStorage.setItem("hassoun:settings-nested-route:v1", page).catch(() => undefined);
  }, [page, settingsRouteReady]);


  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem("hassoun:last-settings-page:v3")
      .then((saved) => {
        if (!alive || !saved || settingsCurrentPageRef.current !== "root") return;
        setPage(saved as SettingsPage);
      })
      .finally(() => { if (alive) setSettingsPageRestoredV3(true); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!settingsPageRestoredV3) return;
    void AsyncStorage.setItem("hassoun:last-settings-page:v3", page).catch(() => undefined);
  }, [page, settingsPageRestoredV3]);



  // Android system back inside Settings follows the same hierarchy as the
  // visible back buttons instead of allowing Android to exit the app.
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (readerOpen) {
        setReaderOpen(false);
        return true;
      }
      if (page === "connectDisplay") {
        setPage("displays");
        return true;
      }
      if (page !== "root") {
        setPage("root");
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [page, readerOpen]);
  const { appearance, setAppearance, reset } = useQuranAppearance();
  const appVersion = Constants.expoConfig?.version ?? "0.5.0";

  const [widgetPrefs, setWidgetPrefs] = useState<HassounWidgetPreferences>(() => ({ ...HassounWidget.getPreferences(), locale }));

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem("hassoun:last-settings-page:v1").then((saved) => {
      if (!alive || !saved) return;
      const allowed = ["root","about","contact","privacy","terms","data","permissions","widgets","displays","connectDisplay","prayerCalculation","calculation"];
      if (allowed.includes(saved)) setPage(saved as SettingsPage);
    }).finally(() => { if (alive) setSettingsPageRestored(true); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!settingsPageRestored) return;
    void AsyncStorage.setItem("hassoun:last-settings-page:v1", page).catch(() => undefined);
  }, [page, settingsPageRestored]);
  const widgetCapabilities = useMemo(() => HassounWidget.getCapabilities(), [page]);

  useEffect(() => {
    const next = { ...HassounWidget.getPreferences(), locale };
    setWidgetPrefs(next);
    HassounWidget.setPreferences(next);
  }, [locale]);

  useEffect(() => {
    if (page !== "widgets") return;
    setWidgetPrefs({ ...HassounWidget.getPreferences(), locale });
    HassounWidget.refresh();
  }, [page, locale]);

  const updateWidget = (patch: Partial<HassounWidgetPreferences>) => {
    setWidgetPrefs((previous) => {
      const next = { ...previous, ...patch, locale };
      HassounWidget.setPreferences(next);
      return next;
    });
  };

  const root = (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <BrandMark size={50} />
      <Text style={styles.eyebrow}>⚙️ HASSOUN</Text>
      <Text style={styles.title}>{t("Settings & Support", "الإعدادات والدعم")}</Text>
      <Text style={styles.subtitle}>{t("Reading, widgets, alerts, privacy and help in one place.", "إعدادات القراءة والويدجت والتنبيهات والخصوصية والدعم في مكان واحد.")}</Text>

      <Section title={t("APP SETTINGS", "إعدادات التطبيق")}>
        <Row emoji="📖" title={t("Qur’an reading", "إعدادات قراءة القرآن")} text={t("Font, Tajweed, page browsing, layout, size and colors", "الخط والتجويد والتنقل وشكل الصفحات والحجم والألوان")} onPress={() => setReaderOpen(true)} />
        <Row emoji="🧩" title={t("Widgets", "الويدجت")} text={t("Choose layout and what appears on home and supported lock screens", "اختر التصميم والمعلومات التي تظهر على الشاشة الرئيسية وشاشة القفل المدعومة")} onPress={() => setPage("widgets")} />
        <Row emoji="🖥️" title={t("Displays", "الشاشات")} text={t("Connect, control, or open tablet and TV wall displays", "ربط أو التحكم أو فتح شاشات الحائط على الأجهزة اللوحية والتلفاز")} onPress={() => setPage("displays")} />
        <Row emoji="🔔" title={t("Prayer & Adhan alerts", "تنبيهات الصلاة والأذان")} text={t("Notification, Adhan and email alert controls", "التحكم بالتنبيهات والأذان وتنبيهات البريد")} onPress={onOpenAlerts} />
        <Row emoji="🎙️" title={t("Voice Assistants", "المساعدات الصوتية")} text={t("Connect Hassoun to Alexa and Google Home", "اربط Hassoun مع Alexa وGoogle Home")} onPress={() => setPage("voiceAssistants")} />
        <Row emoji="🧭" title={t("Prayer Times & Nearby Mosques", "مواقيت الصلاة والمساجد القريبة")} text={t("Smart source, official mosque schedule, calculated times, Asr school and tuning", "مصدر ذكي أو جدول مسجد رسمي أو مواقيت محسوبة ومذهب العصر والضبط")} onPress={() => setPage("calculation")} />
        <Row emoji="🌐" title={t("Language", "اللغة")} text={t("Switch to Arabic", "التبديل إلى الإنجليزية")} onPress={onToggleLocale} />
      </Section>

      <Section title={t("HELP & SUPPORT", "المساعدة والدعم")}>
        <Row emoji="🧭" title={t("Learn the App", "تعرّف على التطبيق")} text={t("Easy feature guide with search, steps, examples, emojis and troubleshooting", "دليل سهل للميزات مع البحث والخطوات والأمثلة والإيموجي وحل المشاكل")} onPress={() => setPage("guide")} />
        <Row emoji="✉️" title={t("Contact us", "اتصل بنا")} text={t("Send Hassoun support a message from inside the app", "أرسل رسالة إلى دعم Hassoun من داخل التطبيق")} onPress={() => setPage("contact")} />
        <Row emoji="🔐" title={t("Permissions", "الأذونات")} text={t("Why Hassoun requests location, notifications, alarms and microphone", "لماذا يطلب Hassoun الموقع والتنبيهات والمنبهات والميكروفون")} onPress={() => setPage("permissions")} />
        <Row emoji="ℹ️" title={t("About Hassoun", "حول Hassoun")} text={t(`Version ${appVersion} • Prayer • Qur’an • Knowledge`, `الإصدار ${appVersion} • الصلاة • القرآن • المعرفة`)} onPress={() => setPage("about")} />
      </Section>

      <Section title={t("PRIVACY & LEGAL", "الخصوصية والقانون")}>
        <Row emoji="🛡️" title={t("Privacy Policy", "سياسة الخصوصية")} text={t("What data Hassoun uses and how it is protected", "ما البيانات التي يستخدمها Hassoun وكيف تتم حمايتها")} onPress={() => setPage("privacy")} />
        <Row emoji="🧾" title={t("Terms of Use", "شروط الاستخدام")} text={t("Important terms for prayer times, Qur’an tools and app use", "شروط مهمة لمواقيت الصلاة وأدوات القرآن واستخدام التطبيق")} onPress={() => setPage("terms")} />
        <Row emoji="🗂️" title={t("Data & privacy choices", "خيارات البيانات والخصوصية")} text={t("Email subscriptions, local data and deletion choices", "اشتراكات البريد والبيانات المحلية وخيارات الحذف")} onPress={() => setPage("data")} />
      </Section>

      <Text style={styles.footer}>Hassoun • v{appVersion}</Text>

      <ReaderSettingsSheet visible={readerOpen} locale={locale} appearance={appearance} setAppearance={setAppearance} reset={reset} onDone={() => setReaderOpen(false)} />
    </ScrollView>
  );

  if (page === "root") return root;

  if (page === "voiceAssistants") return <VoiceAssistantsPage locale={locale} onBack={() => setPage("root")} />;

  if (page === "permissions") return <PermissionsStatusPage locale={locale} onBack={() => setPage("root")} />;

  if (page === "connectDisplay") return <ConnectDisplayPage locale={locale} onBack={() => setPage("displays")} />;

  if (page === "masjidDisplay") return <MasjidDisplayPage locale={locale} onBack={() => setPage("displays")} />;

  if (page === "displays") {
    return (
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <BackHeader title={t("Displays", "الشاشات")} onBack={() => setPage("root")} />
        <Text style={styles.subtitle}>{t("Open this device as a wall display, or pair and remotely control another display.", "افتح هذا الجهاز كشاشة حائط أو اربط شاشة أخرى وتحكم بها عن بُعد.")}</Text>
        <Section title={t("DISPLAY OPTIONS", "خيارات الشاشة")}>
          <Row emoji="🕌" title={t("Tablet / Wall Display", "شاشة الجهاز اللوحي / الحائط")} text={t("Open the full-screen rotating prayer display on this device", "افتح شاشة الصلاة الدوارة بملء الشاشة على هذا الجهاز")} onPress={() => setPage("masjidDisplay")} />
          <Row emoji="🔗" title={t("Connect Display", "ربط شاشة")} text={t("Scan a QR code or enter the 6-digit pairing code", "امسح رمز QR أو أدخل رمز الربط المكوّن من 6 أرقام")} onPress={() => setPage("connectDisplay")} />
          <Row emoji="🖥️" title={t("Manage Wall & Masjid Displays", "إدارة شاشات الحائط والمسجد")} text={t("Manage saved displays and open their remote admin controls", "إدارة الشاشات المحفوظة وفتح أدوات التحكم عن بُعد")} onPress={() => setPage("connectDisplay")} />
        </Section>
      </ScrollView>
    );
  }

  if (page === "calculation") return <PrayerCalculationSettingsPage locale={locale} onBack={() => setPage("root")} />;

  if (page === "widgets") {
    const effectivePreviewTheme: HassounWidgetTheme = widgetPrefs.appearance === "light" ? "ivory" : widgetPrefs.appearance === "dark" ? "midnight" : systemColorScheme === "dark" ? "midnight" : "ivory";
    const previewTheme = WIDGET_THEME_META[effectivePreviewTheme];
    const widgetLogo = require("../assets/hassoun-logo.png");
    const previewTimeSize = widgetPrefs.timeSize === "xlarge" ? 28 : widgetPrefs.timeSize === "large" ? 23 : widgetPrefs.timeSize === "medium" ? 19 : 16;
    const previewPrayerSize = widgetPrefs.focus === "next" ? 29 : widgetPrefs.focus === "balanced" ? 25 : 21;
    return (
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <BackHeader title={t("Widgets", "الويدجت")} onBack={() => setPage("root")} />
        <Text style={styles.subtitle}>{t("Choose Light, Dark or Auto, then pick a widget size. Hassoun keeps the layout optimized for the actual size Android gives it.", "اختر فاتح أو داكن أو تلقائي، ثم اختر حجم الويدجت. يحافظ Hassoun على التصميم المناسب للحجم الفعلي الذي يمنحه أندرويد.")}</Text>

        <Text style={styles.sectionLabel}>{t("WIDGET APPEARANCE", "مظهر الويدجت")}</Text>
        <Text style={styles.layoutNote}>{t("Choose Light, Dark, or Auto. Auto follows your Android light/dark setting and refreshes the widget when the phone theme changes.", "اختر فاتح أو داكن أو تلقائي. الوضع التلقائي يتبع مظهر أندرويد ويحدّث الويدجت عند تغيير مظهر الهاتف.")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.themeScrollContent}>
          {([
            ["light", t("Light", "فاتح"), "#FFF9EE", "#165445", "#B27A23"],
            ["dark", t("Dark", "داكن"), "#10294A", "#FFFFFF", "#F3D083"],
            ["auto", t("Auto", "تلقائي"), systemColorScheme === "dark" ? "#10294A" : "#FFF9EE", systemColorScheme === "dark" ? "#FFFFFF" : "#165445", "#D2B25A"]
          ] as Array<[HassounWidgetAppearance, string, string, string, string]>).map(([appearance, label, bg, fg, accent]) => (
            <Pressable key={appearance} onPress={() => updateWidget({ appearance })} style={[styles.themeChoice, widgetPrefs.appearance === appearance && styles.themeChoiceActive]}>
              <View style={[styles.themeSwatch, { backgroundColor: bg, borderColor: accent }]}>
                <Image source={widgetLogo} style={styles.themeLogo} resizeMode="contain" />
                <Text style={[styles.themePrayer, { color: fg }]}>Maghrib</Text>
                <Text style={[styles.themeTime, { color: accent }]}>8:31</Text>
              </View>
              <Text style={styles.themeLabel}>{widgetPrefs.appearance === appearance ? `✓ ${label}` : label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.sectionLabel}>{t("WIDGET LAYOUT", "تصميم الويدجت")}</Text>
        <View style={styles.layoutGrid}>
          {([
            ["full", t("Large", "كبير"), t("Next prayer + all five", "الصلاة القادمة والخمس")],
            ["square", t("Square", "مربع"), t("Next prayer focus", "تركيز على القادمة")],
            ["vertical", t("Vertical", "طولي"), t("Tall prayer list", "قائمة طولية")],
            ["slim", t("Slim", "رفيع"), t("Logo + next prayer", "الشعار والصلاة القادمة")]
          ] as Array<[HassounWidgetLayout, string, string]>).map(([layout, label, note]) => (
            <Pressable key={layout} onPress={() => updateWidget({ layout })} style={[styles.layoutChoice, widgetPrefs.layout === layout && styles.layoutChoiceActive]}>
              {widgetPrefs.layout === layout ? <View style={{ position: "absolute", top: 10, right: 10, zIndex: 3, backgroundColor: "#0B654F", borderRadius: 14, paddingHorizontal: 9, paddingVertical: 4 }}><Text style={{ color: "#FFFFFF", fontSize: 10, fontWeight: "900" }}>✓ {t("SELECTED", "محدد")}</Text></View> : null}
              <View style={[
                styles.layoutMock,
                layout === "full" && styles.layoutMockWide,
                layout === "square" && styles.layoutMockSquare,
                layout === "vertical" && styles.layoutMockVertical,
                layout === "slim" && styles.layoutMockSlim
              ]}><View style={styles.layoutMockLine} /></View>
              <Text style={styles.layoutTitle}>{label}</Text><Text style={styles.layoutNote}>{note}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionLabel}>{t("LIVE PREVIEW", "معاينة مباشرة")}</Text>
        <View style={styles.previewStage}>
          <View style={[
            styles.widgetRichPreview,
            widgetPrefs.layout === "vertical" && styles.widgetRichPreviewVertical,
            widgetPrefs.layout === "square" && styles.widgetRichPreviewSquare,
            widgetPrefs.layout === "slim" && styles.widgetRichPreviewSlim,
            { backgroundColor: previewTheme.bg, borderColor: previewTheme.border }
          ]}>
            <View pointerEvents="none" style={styles.previewIslamicPattern}><Text style={[styles.previewPatternText, { color: previewTheme.accent }]}>✦  ◇  ✦  ◇  ✦  ◇  ✦</Text><Text style={[styles.previewPatternMosque, { color: previewTheme.muted }]}>⌒⌒  ◇  ⌒⌒  ◇  ⌒⌒</Text></View>
            <View style={styles.previewHeaderRow}>
              {widgetPrefs.showLogo ? <Image source={widgetLogo} style={styles.previewLogo} resizeMode="contain" /> : null}
              <View style={styles.previewBrandBlock}><Text style={[styles.previewBrand, { color: previewTheme.fg }]}>HASSOUN</Text><Text style={[styles.previewTiny, { color: previewTheme.muted }]}>PRAYER TIMES • WINDSOR</Text></View>
              {widgetPrefs.layout !== "slim" && <Text style={[styles.previewTiny, { color: previewTheme.muted }]}>Mon, Aug 17</Text>}
            </View>
            {widgetPrefs.layout === "slim" ? (
              <View style={styles.slimPreviewRow}><Text style={[styles.slimPrayer, { color: previewTheme.fg }]}>Dhuhr</Text><Text style={[styles.slimTime, { color: previewTheme.accent }]}>1:36 p.m.</Text><Text style={[styles.slimCountdown, { color: previewTheme.fg }]}>50:34</Text></View>
            ) : (
              <>
                <View style={styles.previewPrayerRow}><View style={styles.previewSide}><Text style={[styles.previewTiny, { color: previewTheme.accent }]}>NEXT PRAYER</Text><Text style={[styles.previewPrayer, { color: previewTheme.fg, fontSize: previewPrayerSize }]}>Dhuhr</Text>{widgetPrefs.showArabicNames ? <Text style={[styles.previewArabic, { color: previewTheme.muted }]}>الظهر</Text> : null}</View>{widgetPrefs.showCountdown ? <View style={[styles.previewCountdownCenter, widgetPrefs.countdownStyle === "circle" && styles.previewCountdownCircle, widgetPrefs.countdownStyle === "pill" && styles.previewCountdownPill, { borderColor: previewTheme.accent }]}><Text style={[styles.previewCountdownBig, { color: widgetPrefs.countdownStyle === "circle" ? "#173f35" : previewTheme.accent }]}>50:34</Text><Text style={[styles.previewCountdownLabel, { color: widgetPrefs.countdownStyle === "circle" ? "#31564b" : previewTheme.muted }]}>LEFT</Text></View> : null}<View style={[styles.previewTimeBlock, styles.previewSide]}><Text style={[styles.previewTiny, { color: previewTheme.muted }]}>ADHAN</Text><Text style={[styles.previewTime, { color: previewTheme.fg, fontSize: previewTimeSize }]}>1:36 p.m.</Text></View></View>
                {widgetPrefs.showHijri && <Text style={[styles.previewMeta, { color: previewTheme.muted }]}>Rabiʿ I 4, 1448 AH</Text>}
                {(widgetPrefs.layout === "full" || widgetPrefs.layout === "vertical") && widgetPrefs.showAllPrayers && (
                  <View style={widgetPrefs.layout === "vertical" ? styles.previewPrayerListVertical : styles.previewPrayerList}>
                    {["Fajr 5:06", "● Dhuhr 1:36", "Asr 5:26", "Maghrib 8:32", "Isha 9:55"].map((item) => <Text key={item} style={[styles.previewPrayerChip, { color: item.startsWith("●") ? previewTheme.accent : previewTheme.fg, borderColor: previewTheme.muted }]}>{item}</Text>)}
                  </View>
                )}
              </>
            )}
          </View>
        </View>
        <Text style={styles.previewHint}>{t("The preview changes immediately. After adding the widget, resize it on your Home screen to match the selected shape.", "تتغير المعاينة فوراً. بعد إضافة الويدجت غيّر حجمه على الشاشة الرئيسية ليتناسب مع الشكل المختار.")}</Text>

        <Text style={styles.sectionLabel}>{t("SHOW ON WIDGET", "إظهار على الويدجت")}</Text>
        {([
          ["showCountdown", t("Live countdown", "العد التنازلي المباشر")],
          ["showLogo", t("Hassoun logo", "شعار Hassoun")],
          ["showArabicNames", t("Arabic prayer names", "أسماء الصلوات بالعربية")],
          ["highlightNext", t("Highlight next prayer", "تمييز الصلاة القادمة")],
          ["showHijri", t("Hijri date", "التاريخ الهجري")],
          ["showGregorian", t("Gregorian date", "التاريخ الميلادي")],
          ["showAllPrayers", t("All five prayer times", "مواقيت الصلوات الخمس")],
          ["showLocation", t("Location", "الموقع")]
        ] as Array<[keyof HassounWidgetPreferences, string]>).map(([key, label]) => (
          <View key={key} style={styles.toggleRow}><Text style={styles.toggleLabel}>{label}</Text><Switch value={Boolean(widgetPrefs[key])} onValueChange={(value) => updateWidget({ [key]: value } as Partial<HassounWidgetPreferences>)} trackColor={{ false: "#d6dbd8", true: "#8cc9b7" }} thumbColor={Boolean(widgetPrefs[key]) ? "#0b7057" : "#fff"} /></View>
        ))}


        <Text style={styles.sectionLabel}>{t("NEXT PRAYER TIME SIZE", "حجم وقت الصلاة القادمة")}</Text>
        <View style={styles.optionGrid}>{([ ["small", t("Small", "صغير")], ["medium", t("Medium", "متوسط")], ["large", t("Large", "كبير")], ["xlarge", t("Extra large", "كبير جداً")] ] as Array<[HassounWidgetTimeSize, string]>).map(([value, label]) => <Pressable key={value} onPress={() => updateWidget({ timeSize: value })} style={[styles.optionChip, widgetPrefs.timeSize === value && styles.optionChipActive]}><Text style={[styles.optionChipText, widgetPrefs.timeSize === value && styles.optionChipTextActive]}>{label}</Text></Pressable>)}</View>

        <Text style={styles.sectionLabel}>{t("COUNTDOWN STYLE", "شكل العد التنازلي")}</Text>
        <View style={styles.optionGrid}>{([ ["circle", t("Circle", "دائرة")], ["pill", t("Pill", "كبسولة")], ["minimal", t("Minimal", "بسيط")] ] as Array<[HassounWidgetCountdownStyle, string]>).map(([value, label]) => <Pressable key={value} onPress={() => updateWidget({ countdownStyle: value })} style={[styles.optionChip, widgetPrefs.countdownStyle === value && styles.optionChipActive]}><Text style={[styles.optionChipText, widgetPrefs.countdownStyle === value && styles.optionChipTextActive]}>{label}</Text></Pressable>)}</View>

        <Text style={styles.sectionLabel}>{t("LAYOUT EMPHASIS", "تركيز التصميم")}</Text>
        <View style={styles.optionGrid}>{([ ["next", t("Next prayer", "الصلاة القادمة")], ["balanced", t("Balanced", "متوازن")], ["all", t("All prayers", "كل الصلوات")] ] as Array<[HassounWidgetFocus, string]>).map(([value, label]) => <Pressable key={value} onPress={() => updateWidget({ focus: value })} style={[styles.optionChip, widgetPrefs.focus === value && styles.optionChipActive]}><Text style={[styles.optionChipText, widgetPrefs.focus === value && styles.optionChipTextActive]}>{label}</Text></Pressable>)}</View>

        <Pressable onPress={() => {
          const ok = HassounWidget.requestPin();
          if (!ok) Alert.alert(t("Widget picker", "اختيار الويدجت"), t("Your launcher does not support adding a widget directly. Touch and hold the Home screen, choose Widgets, then choose Hassoun.", "مشغل هاتفك لا يدعم إضافة الويدجت مباشرة. اضغط مطولاً على الشاشة الرئيسية ثم اختر الويدجت ثم Hassoun."));
        }} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>＋ {t("Add selected widget", "إضافة الويدجت المحدد")}</Text>
        </Pressable>
        <Pressable onPress={() => HassounWidget.refresh()} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>↻ {t("Refresh widgets", "تحديث الويدجت")}</Text></Pressable>

        <LegalCard title={t("🔒 Lock-screen widget", "🔒 ويدجت شاشة القفل") }>
          <View style={styles.lockPreview}>
            <View style={styles.lockPreviewTop}><Image source={widgetLogo} style={styles.lockPreviewLogo} resizeMode="contain" /><View><Text style={styles.lockPreviewBrand}>HASSOUN</Text><Text style={styles.lockPreviewSub}>NEXT PRAYER</Text></View><Text style={styles.lockPreviewTime}>Dhuhr  •  1:36</Text></View>
            <View style={styles.lockPrayerRow}>{["Fajr 5:06", "● Dhuhr 1:36", "Asr 5:26", "Maghrib 8:32", "Isha 9:55"].map((item) => <Text key={item} style={[styles.lockPrayerText, item.startsWith("●") && styles.lockPrayerActive]}>{item}</Text>)}</View>
          </View>
          <Text style={styles.legalText}>{t("Hassoun now includes a second widget named ‘Hassoun Lock Screen — Transparent’. It has no solid background and is designed specifically for LockStar / compatible lock-screen widget hosts.", "يتضمن Hassoun الآن ويدجت ثانياً باسم «Hassoun Lock Screen — Transparent» بدون خلفية صلبة ومصمم خصيصاً لـ LockStar وشاشات القفل المتوافقة.")}</Text>
          <Text style={styles.legalText}>{t("Samsung’s built-in Brief widget list does not show every third-party app. On Samsung, install Good Lock, open LockStar, edit the Lock screen, choose Add widget, then select Hassoun Lock Screen — Transparent.", "قائمة Brief Widgets في Samsung لا تعرض كل تطبيقات الطرف الثالث. على Samsung ثبّت Good Lock ثم افتح LockStar وعدّل شاشة القفل واختر Add widget ثم Hassoun Lock Screen — Transparent.")}</Text>
          <Pressable onPress={() => Linking.openURL("samsungapps://ProductDetail/com.samsung.android.goodlock").catch(() => Linking.openURL("https://galaxystore.samsung.com/detail/com.samsung.android.goodlock"))} style={styles.inlineButton}><Text style={styles.inlineButtonText}>Samsung Good Lock / LockStar ›</Text></Pressable>
          {widgetCapabilities.lockScreenEligible ? <Text style={styles.legalText}>{t("Your Android version also reports native lock-screen widget eligibility.", "إصدار Android لديك يعلن أيضاً دعم ويدجت شاشة القفل الأصلي.")}</Text> : null}
        </LegalCard>
      </ScrollView>
    );
  }

  if (page === "guide") return <FeatureGuidePage locale={locale} onBack={() => setPage("root")} />;

  if (page === "contact") return <ContactPage locale={locale} version={appVersion} onBack={() => setPage("root")} />;

  if (page === "about") return <AboutHassounPage locale={locale} version={appVersion} onBack={() => setPage("root")} />;

  if (page === "privacy") {
    return (
      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        <BackHeader title={t("Privacy Policy", "سياسة الخصوصية")} onBack={() => setPage("root")} />
        <Text style={styles.updated}>{t("Effective: August 17, 2026", "سارية من: 17 أغسطس 2026")}</Text>
        <LegalCard title={t("Information Hassoun uses", "المعلومات التي يستخدمها Hassoun")}><Text style={styles.legalText}>{t("Depending on the features you choose, Hassoun may process location, push-notification tokens, prayer email address and preferences, support-form contact details, Qur’an reading settings, bookmarks and memorization progress. Microphone access is only requested for recitation practice.", "بحسب الميزات التي تختارها، قد يعالج Hassoun الموقع ورموز التنبيه والبريد وخيارات تنبيهات الصلاة وبيانات نموذج الدعم وإعدادات قراءة القرآن والإشارات المرجعية وتقدم الحفظ. يطلب الميكروفون فقط لتدريب التلاوة.")}</Text></LegalCard>
        <LegalCard title={t("How information is used", "كيفية استخدام المعلومات")}><Text style={styles.legalText}>{t("Data is used to provide prayer times and alerts, synchronize optional email reminders, operate Qur’an and memorization features, respond to support requests, protect the service and maintain reliability. Hassoun does not sell personal information and does not use personal information for third-party advertising.", "تستخدم البيانات لتوفير مواقيت الصلاة والتنبيهات ومزامنة تنبيهات البريد الاختيارية وتشغيل ميزات القرآن والحفظ والرد على طلبات الدعم وحماية الخدمة والمحافظة على موثوقيتها. لا يبيع Hassoun المعلومات الشخصية ولا يستخدمها لإعلانات أطراف ثالثة.")}</Text></LegalCard>
        <LegalCard title={t("Service providers", "مزودو الخدمات")}><Text style={styles.legalText}>{t("Hassoun may rely on platform and infrastructure providers such as Expo push services, Cloudflare, Resend email delivery, Android speech recognition and Qur’an/prayer-data services. Only information needed for the selected feature is sent to those services.", "قد يعتمد Hassoun على خدمات البنية والمنصة مثل Expo للتنبيهات وCloudflare وResend للبريد وخدمة التعرف على الكلام في Android وخدمات بيانات القرآن والصلاة. يتم إرسال المعلومات اللازمة فقط للميزة المختارة.")}</Text></LegalCard>
        <LegalCard title={t("Retention, deletion & consent", "الاحتفاظ والحذف والموافقة")}><Text style={styles.legalText}>{t("Local settings remain until you change them, clear app data or uninstall. Email subscriptions remain until you unsubscribe. Support messages may be retained as needed to answer and document the request. You can revoke operating-system permissions at any time in device settings and can contact Hassoun for privacy or deletion requests.", "تبقى الإعدادات المحلية حتى تغيرها أو تمسح بيانات التطبيق أو تحذفه. تبقى اشتراكات البريد حتى تلغيها. قد يتم الاحتفاظ برسائل الدعم بقدر الحاجة للرد وتوثيق الطلب. يمكنك سحب أذونات النظام في أي وقت من إعدادات الجهاز والتواصل مع Hassoun لطلبات الخصوصية أو الحذف.")}</Text></LegalCard>
        <Pressable onPress={() => Linking.openURL(`${PUBLIC_BASE}/privacy/`)} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>{t("Open public Privacy Policy", "فتح سياسة الخصوصية العامة")}</Text></Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
      <BackHeader title={t("Terms of Use", "شروط الاستخدام")} onBack={() => setPage("root")} />
      <Text style={styles.updated}>{t("Effective: August 17, 2026", "سارية من: 17 أغسطس 2026")}</Text>
      <LegalCard title={t("Using Hassoun", "استخدام Hassoun")}><Text style={styles.legalText}>{t("Hassoun is provided for personal religious, educational and informational use. Use the app lawfully and do not attempt to disrupt, reverse-engineer or misuse its services.", "يوفر Hassoun للاستخدام الديني والتعليمي والمعلوماتي الشخصي. استخدم التطبيق بشكل قانوني ولا تحاول تعطيل خدماته أو إساءة استخدامها.")}</Text></LegalCard>
      <LegalCard title={t("Prayer times & Hijri dates", "مواقيت الصلاة والتاريخ الهجري")}><Text style={styles.legalText}>{t("Prayer times and Hijri dates can vary by mosque, calculation convention, local observation or authority. Hassoun identifies its source where practical, but users should follow their trusted local mosque or religious authority when a difference matters.", "قد تختلف مواقيت الصلاة والتاريخ الهجري حسب المسجد أو طريقة الحساب أو الرؤية المحلية أو الجهة المعتمدة. يوضح Hassoun مصدره قدر الإمكان، ويُنصح باتباع المسجد أو المرجع الديني المحلي الموثوق عند وجود اختلاف مهم.")}</Text></LegalCard>
      <LegalCard title={t("Qur’an content & audio", "محتوى القرآن والصوت")}><Text style={styles.legalText}>{t("Hassoun is designed to preserve verified Qur’anic text and clearly separate Qur’an from translations, transliterations and learning tools. Network audio and external data availability can change and may occasionally be unavailable.", "صمم Hassoun للحفاظ على النص القرآني الموثق والفصل بوضوح بين القرآن والترجمة والكتابة اللاتينية وأدوات التعلم. قد تتغير إتاحة الصوت والبيانات عبر الشبكة وقد تتوقف مؤقتاً.")}</Text></LegalCard>
      <LegalCard title={t("Changes & support", "التغييرات والدعم")}><Text style={styles.legalText}>{t("Hassoun may improve features, sources and these terms over time. Material legal or privacy changes will be reflected in the published pages. Contact support if you have questions.", "قد يقوم Hassoun بتحسين الميزات والمصادر وهذه الشروط مع الوقت. ستنعكس التغييرات القانونية أو المتعلقة بالخصوصية المهمة في الصفحات المنشورة. تواصل مع الدعم لأي استفسار.")}</Text></LegalCard>
      <Pressable onPress={() => Linking.openURL(`${PUBLIC_BASE}/terms/`)} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>{t("Open public Terms of Use", "فتح شروط الاستخدام العامة")}</Text></Pressable>
    </ScrollView>
  );
}

function ContactPage({ locale, version, onBack }: { locale: "en" | "ar"; version: string; onBack: () => void }) {
  const ar = locale === "ar";
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) return Alert.alert(t("Email required", "البريد مطلوب"), t("Enter a valid email address so support can reply.", "أدخل بريداً صحيحاً ليتمكن الدعم من الرد."));
    if (message.trim().length < 10) return Alert.alert(t("Message required", "الرسالة مطلوبة"), t("Tell us a little more about what you need help with.", "اكتب تفاصيل أكثر قليلاً عن المساعدة المطلوبة."));
    setSending(true);
    try {
      await submitSupportMessage({ name: name.trim(), email: email.trim(), subject: subject.trim() || "Hassoun app support", message: message.trim(), locale, appVersion: version, platform: Platform.OS });
      setMessage(""); setSubject("");
      Alert.alert(t("Message sent", "تم إرسال الرسالة"), t("Hassoun support received your message.", "استلم دعم Hassoun رسالتك."));
    } catch (error) {
      Alert.alert(t("Could not send", "تعذر الإرسال"), String(error));
    } finally { setSending(false); }
  };

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <BackHeader title={t("Contact us", "اتصل بنا")} onBack={onBack} />
      <Text style={styles.subtitle}>{t("Send a support, privacy, bug or feature request directly from Hassoun.", "أرسل طلب دعم أو خصوصية أو بلاغ مشكلة أو اقتراح ميزة مباشرة من Hassoun.")}</Text>
      <TextInput value={name} onChangeText={setName} placeholder={t("Name (optional)", "الاسم (اختياري)")} style={styles.input} textAlign={ar ? "right" : "left"} />
      <TextInput value={email} onChangeText={setEmail} placeholder={t("Email", "البريد الإلكتروني")} autoCapitalize="none" keyboardType="email-address" style={styles.input} textAlign={ar ? "right" : "left"} />
      <TextInput value={subject} onChangeText={setSubject} placeholder={t("Subject", "الموضوع")} style={styles.input} textAlign={ar ? "right" : "left"} />
      <TextInput value={message} onChangeText={setMessage} placeholder={t("How can we help?", "كيف يمكننا مساعدتك؟")} multiline style={[styles.input, styles.messageInput]} textAlignVertical="top" textAlign={ar ? "right" : "left"} />
      <Pressable onPress={send} disabled={sending} style={[styles.primaryButton, sending && styles.disabledButton]}>{sending ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>{t("Send message", "إرسال الرسالة")}</Text>}</Pressable>
      <Text style={styles.formNote}>{t("Your email and message are used only to respond to this request and operate support.", "يستخدم بريدك ورسالتك فقط للرد على هذا الطلب وتشغيل خدمة الدعم.")}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 48 },
  eyebrow: { color: "#17705b", fontSize: 10, fontWeight: "900", letterSpacing: 1.4 },
  title: { color: "#173f35", fontSize: 27, fontWeight: "900", marginTop: 5 },
  subtitle: { color: "#6f7f79", fontSize: 13, lineHeight: 20, marginTop: 5, marginBottom: 16 },
  section: { marginTop: 8 },
  sectionLabel: { color: "#9a7c42", fontSize: 10, fontWeight: "900", letterSpacing: 1.2, marginBottom: 7, marginTop: 10 },
  row: { minHeight: 78, flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: "#fff", borderWidth: 1, borderColor: "#e1ded6", borderRadius: 20, paddingHorizontal: 13, marginBottom: 8 },
  rowIcon: { width: 43, height: 43, borderRadius: 15, backgroundColor: "#edf5f1", alignItems: "center", justifyContent: "center" },
  rowEmoji: { fontSize: 21 },
  rowCopy: { flex: 1 },
  rowTitle: { color: "#173f35", fontSize: 14, fontWeight: "900" },
  rowText: { color: "#798782", fontSize: 11, lineHeight: 16, marginTop: 4 },
  arrow: { color: "#0b7057", fontSize: 27 },
  footer: { color: "#929995", textAlign: "center", fontSize: 9, marginTop: 18 },
  subHeader: { flexDirection: "row", alignItems: "center", gap: 11, marginBottom: 10 },
  backButton: { width: 44, height: 44, borderRadius: 15, backgroundColor: "#fff", borderWidth: 1, borderColor: "#dedbd3", alignItems: "center", justifyContent: "center" },
  backText: { color: "#0b654f", fontSize: 32, lineHeight: 35 },
  subHeaderTitle: { flex: 1, color: "#173f35", fontSize: 22, fontWeight: "900" },
  legalCard: { backgroundColor: "#fff", borderRadius: 20, borderWidth: 1, borderColor: "#e1ded6", padding: 15, marginBottom: 10 },
  legalTitle: { color: "#173f35", fontSize: 14, fontWeight: "900", marginBottom: 7 },
  legalBody: { gap: 8 },
  legalText: { color: "#65736e", fontSize: 12, lineHeight: 19 },
  updated: { color: "#8a948f", fontSize: 10, marginBottom: 14 },
  aboutHero: { alignItems: "center", backgroundColor: "#0b654f", borderRadius: 26, padding: 24, marginBottom: 13 },
  aboutMoon: { color: "#f2cc72", fontSize: 45 },
  aboutTitle: { color: "#fff", fontSize: 28, fontWeight: "900", marginTop: 3 },
  aboutTagline: { color: "#c8e1d8", fontSize: 11, marginTop: 3 },
  version: { color: "#f1d58c", fontSize: 10, fontWeight: "800", marginTop: 10 },
  themeScrollContent: { gap: 9, paddingBottom: 10 },
  themeChoice: { width: 112, borderRadius: 18, borderWidth: 1, borderColor: "#e0ddd5", backgroundColor: "#fff", padding: 7 },
  themeChoiceActive: { borderColor: "#0b7057", borderWidth: 2 },
  themeSwatch: { height: 82, borderRadius: 14, borderWidth: 1, padding: 8, justifyContent: "center" },
  themeLogo: { width: 30, height: 30, position: "absolute", top: 6, left: 6 },
  themePrayer: { fontSize: 13, fontWeight: "900", marginTop: 22 },
  themeTime: { fontSize: 11, fontWeight: "900", marginTop: 2 },
  themeLabel: { color: "#264b41", fontSize: 9, fontWeight: "900", textAlign: "center", marginTop: 6 },
  layoutGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  layoutChoice: { width: "48.5%", minHeight: 124, borderRadius: 17, borderWidth: 1, borderColor: "#dfddd5", backgroundColor: "#fff", alignItems: "center", justifyContent: "center", padding: 8 },
  layoutChoiceActive: { borderColor: "#0b7057", backgroundColor: "#eaf5f0" },
  layoutMock: { borderRadius: 6, borderWidth: 2, borderColor: "#0b7057", alignItems: "center", justifyContent: "center" },
  layoutMockWide: { width: 67, height: 38 },
  layoutMockSquare: { width: 48, height: 48 },
  layoutMockVertical: { width: 32, height: 60 },
  layoutMockSlim: { width: 72, height: 22 },
  layoutMockLine: { width: "65%", height: 3, borderRadius: 2, backgroundColor: "#0b7057" },
  layoutTitle: { color: "#173f35", fontSize: 12, fontWeight: "900", marginTop: 7, textAlign: "center" },
  layoutNote: { color: "#7d8a85", fontSize: 10, lineHeight: 14, textAlign: "center", marginTop: 3 },
  previewStage: { alignItems: "center", marginBottom: 6 },
  previewIslamicPattern: { position: "absolute", top: 5, left: 4, right: 4, bottom: 4, opacity: .16, justifyContent: "space-between", overflow: "hidden" }, previewPatternText: { fontSize: 22, letterSpacing: 8, textAlign: "center" }, previewPatternMosque: { fontSize: 20, letterSpacing: 7, textAlign: "center", marginBottom: 4 },
  widgetRichPreview: { width: "100%", minHeight: 184, borderRadius: 25, borderWidth: 1, padding: 14 },
  widgetRichPreviewSquare: { width: 250, minHeight: 250 },
  widgetRichPreviewVertical: { width: 220, minHeight: 350 },
  widgetRichPreviewSlim: { width: "100%", minHeight: 88, paddingVertical: 10 },
  previewHeaderRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  previewLogo: { width: 42, height: 42 },
  previewBrandBlock: { flex: 1 },
  previewBrand: { fontSize: 11, fontWeight: "900" },
  previewTiny: { fontSize: 9, fontWeight: "800" },
  previewPrayerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 12, gap: 6 }, previewSide: { flex: 1 }, previewCountdownCenter: { minWidth: 64, minHeight: 48, borderRadius: 20, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 }, previewCountdownCircle: { width: 66, height: 66, borderRadius: 33, backgroundColor: "#F2E0A8" }, previewCountdownPill: { minWidth: 76, minHeight: 42, borderRadius: 22, backgroundColor: "rgba(0,0,0,.12)" }, previewCountdownBig: { fontSize: 11, fontWeight: "900" }, previewCountdownLabel: { fontSize: 8, fontWeight: "900", marginTop: 1 },
  previewPrayer: { fontSize: 27, fontWeight: "900" },
  previewArabic: { fontSize: 10, marginTop: 1 },
  previewTimeBlock: { alignItems: "flex-end" },
  previewTime: { fontSize: 18, fontWeight: "900" },
  previewCountdown: { fontSize: 9, fontWeight: "900", marginTop: 4 },
  previewMeta: { fontSize: 10, marginTop: 6 },
  previewPrayerList: { flexDirection: "row", gap: 4, marginTop: 12 },
  previewPrayerListVertical: { gap: 5, marginTop: 12 },
  previewPrayerChip: { flex: 1, borderWidth: 1, borderRadius: 9, paddingVertical: 7, paddingHorizontal: 4, textAlign: "center", fontSize: 9, fontWeight: "900" },
  slimPreviewRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 7 },
  slimPrayer: { fontSize: 18, fontWeight: "900" },
  slimTime: { fontSize: 15, fontWeight: "900" },
  slimCountdown: { fontSize: 11, fontWeight: "900" },
  previewHint: { color: "#74817c", fontSize: 11, lineHeight: 16, marginBottom: 8 },
  lockPreview: { borderRadius: 18, backgroundColor: "#566A79", padding: 11, marginBottom: 5 },
  lockPreviewTop: { flexDirection: "row", alignItems: "center", gap: 7 },
  lockPreviewLogo: { width: 32, height: 32 },
  lockPreviewBrand: { color: "#F4D26F", fontSize: 9, fontWeight: "900" },
  lockPreviewSub: { color: "#fff", fontSize: 8, fontWeight: "800" },
  lockPreviewTime: { color: "#fff", fontSize: 10, fontWeight: "900", marginLeft: "auto" },
  lockPrayerRow: { flexDirection: "row", gap: 4, marginTop: 9 },
  lockPrayerText: { flex: 1, color: "#fff", borderWidth: 1, borderColor: "#55FFFFFF", borderRadius: 7, paddingVertical: 6, textAlign: "center", fontSize: 8, fontWeight: "900" },
  lockPrayerActive: { color: "#F4D26F", borderColor: "#F4D26F" },
  toggleRow: { minHeight: 58, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#fff", borderRadius: 17, borderWidth: 1, borderColor: "#e2dfd7", paddingHorizontal: 14, marginBottom: 7 },
  toggleLabel: { color: "#264b41", fontSize: 12, fontWeight: "800" }, optionGrid: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 8 }, optionChip: { minWidth: "22%", flexGrow: 1, minHeight: 43, borderRadius: 14, backgroundColor: "#fff", borderWidth: 1, borderColor: "#dedbd3", alignItems: "center", justifyContent: "center", paddingHorizontal: 8 }, optionChipActive: { backgroundColor: "#0b654f", borderColor: "#0b654f" }, optionChipText: { color: "#53645e", fontSize: 10.5, fontWeight: "900", textAlign: "center" }, optionChipTextActive: { color: "#fff" },
  primaryButton: { minHeight: 52, backgroundColor: "#0b654f", borderRadius: 17, alignItems: "center", justifyContent: "center", paddingHorizontal: 16, marginTop: 10 },
  primaryButtonText: { color: "#fff", fontSize: 12, fontWeight: "900" },
  secondaryButton: { minHeight: 50, backgroundColor: "#edf5f1", borderRadius: 17, alignItems: "center", justifyContent: "center", paddingHorizontal: 16, marginTop: 8, marginBottom: 10 },
  secondaryButtonText: { color: "#0b654f", fontSize: 11, fontWeight: "900" },
  inlineButton: { alignSelf: "flex-start", backgroundColor: "#e8f3ee", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, marginTop: 8 },
  inlineButtonText: { color: "#0b654f", fontSize: 10, fontWeight: "900" },
  input: { minHeight: 52, borderRadius: 17, backgroundColor: "#fff", borderWidth: 1, borderColor: "#dfddd5", paddingHorizontal: 14, color: "#173f35", fontSize: 12, marginBottom: 9 },
  messageInput: { minHeight: 150, paddingTop: 14 },
  disabledButton: { opacity: 0.65 },
  formNote: { color: "#8a948f", fontSize: 9, lineHeight: 14, marginTop: 10, textAlign: "center" }
});
