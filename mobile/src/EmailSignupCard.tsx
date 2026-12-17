import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import {
  DEFAULT_EMAIL_PRAYER_ALERTS,
  summarizePrayerAlertPreferences
} from "./alertPreferences";
import BrandMark from "./BrandMark";
import { detectPrayerLocation, type DetectedPrayerLocation } from "./deviceLocation";
import {
  getEmailBackendStatus,
  subscribeToPrayerEmails,
  type EmailAlertChoices
} from "./emailSignup";
import PrayerAlertPreferenceGrid from "./PrayerAlertPreferenceGrid";

type Props = {
  locale: "en" | "ar";
  onComplete: (summary: EmailSignupCompletion) => void;
};

export type EmailSignupCompletion = {
  email: string;
  location: string;
  timezone: string;
  timing: string;
  alreadySubscribed: boolean;
};

const COPY = {
  en: {
    eyebrow: "PRAYER EMAIL ALERTS",
    title: "Email alerts, your way",
    description: "Choose exactly which prayers you want and whether Hassoun emails you 20 minutes before, 10 minutes before, at prayer time, or any combination.",
    emailLabel: "Your email address",
    placeholder: "you@example.com",
    emailGood: "Email looks good",
    locationTitle: "Prayer location",
    locating: "Detecting your location…",
    locationDenied: "Allow location so Hassoun can select your local prayer times.",
    refresh: "Refresh",
    detected: "Detected automatically",
    timingTitle: "Customize prayer emails",
    privacy: "Your choices are stored securely with your subscription. Existing subscribers receive a secure manage link before changes are made.",
    subscribe: "Save prayer email preferences",
    checking: "Checking email service…",
    unavailable: "Email service is temporarily unavailable. Please try again shortly.",
    creating: "Saving your Hassoun email preferences…"
  },
  ar: {
    eyebrow: "تنبيهات الصلاة عبر البريد",
    title: "تنبيهات البريد كما تريد",
    description: "اختر كل صلاة على حدة وحدد التنبيه قبل ٢٠ دقيقة أو ١٠ دقائق أو عند دخول وقت الصلاة أو أي مجموعة منها.",
    emailLabel: "بريدك الإلكتروني",
    placeholder: "you@example.com",
    emailGood: "البريد صحيح",
    locationTitle: "موقع الصلاة",
    locating: "جارٍ تحديد موقعك…",
    locationDenied: "اسمح بالموقع ليختار Hassoun مواقيت الصلاة المحلية.",
    refresh: "تحديث",
    detected: "تم تحديده تلقائياً",
    timingTitle: "خصص تنبيهات البريد لكل صلاة",
    privacy: "تُحفظ اختياراتك بأمان مع الاشتراك. المشترك الحالي يستلم رابط إدارة آمن قبل إجراء أي تغيير.",
    subscribe: "حفظ إعدادات تنبيهات البريد",
    checking: "جارٍ التحقق من خدمة البريد…",
    unavailable: "خدمة البريد غير متاحة مؤقتاً. حاول مرة أخرى بعد قليل.",
    creating: "جارٍ حفظ إعدادات بريد Hassoun…"
  }
} as const;

function locationLabel(location: DetectedPrayerLocation | null) {
  if (!location) return "";
  return [location.city, location.region, location.countryName].filter(Boolean).join(", ") || location.timezone;
}

export default function EmailSignupCard({ locale, onComplete }: Props) {
  const copy = COPY[locale];
  const [email, setEmail] = useState("");
  const [choices, setChoices] = useState<EmailAlertChoices>(() => JSON.parse(JSON.stringify(DEFAULT_EMAIL_PRAYER_ALERTS)) as EmailAlertChoices);
  const [checking, setChecking] = useState(true);
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [location, setLocation] = useState<DetectedPrayerLocation | null>(null);
  const [locationBusy, setLocationBusy] = useState(true);
  const [locationError, setLocationError] = useState("");

  useEffect(() => {
    let mounted = true;
    void getEmailBackendStatus()
      .then((status) => {
        if (mounted) setAvailable(status.emailSignup === true && status.emailDeliveryConfigured === true);
      })
      .catch(() => {
        if (mounted) setAvailable(false);
      })
      .finally(() => {
        if (mounted) setChecking(false);
      });

    void detectPrayerLocation()
      .then((detected) => {
        if (!mounted) return;
        setLocation(detected);
        setLocationError(detected ? "" : copy.locationDenied);
      })
      .catch(() => {
        if (mounted) setLocationError(copy.locationDenied);
      })
      .finally(() => {
        if (mounted) setLocationBusy(false);
      });

    return () => { mounted = false; };
  }, [copy.locationDenied]);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const timing = useMemo(() => summarizePrayerAlertPreferences(choices, locale), [choices, locale]);

  const refreshLocation = async () => {
    if (locationBusy) return;
    setLocationBusy(true);
    setLocationError("");
    try {
      const detected = await detectPrayerLocation();
      setLocation(detected);
      if (!detected) setLocationError(copy.locationDenied);
    } catch {
      setLocationError(copy.locationDenied);
    } finally {
      setLocationBusy(false);
    }
  };

  const submit = async () => {
    if (!emailValid || !location || busy || !available) return;
    setBusy(true);
    setError("");
    try {
      const { result, detectedLocation } = await subscribeToPrayerEmails(email, locale, choices, location);
      onComplete({
        email: email.trim(),
        location: locationLabel(detectedLocation),
        timezone: detectedLocation.timezone,
        timing,
        alreadySubscribed: result.alreadySubscribed === true
      });
    } catch (cause) {
      setError(String(cause instanceof Error ? cause.message : cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.frame}>
      <ScrollView
        testID="prayer-email-scroll"
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <View style={styles.decorativeRow}>
            <BrandMark size={42} />
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>HASSOUN • {copy.eyebrow}</Text>
              <Text style={styles.micro}>{locale === "ar" ? "إعدادات خاصة بهذا المستخدم" : "Personal settings for this subscriber"}</Text>
            </View>
          </View>
    
          <Text style={styles.title}>{copy.title}</Text>
          <Text style={styles.description}>{copy.description}</Text>
    
          <Text style={styles.fieldLabel}>{copy.emailLabel}</Text>
          <View style={[styles.inputWrap, emailValid && styles.inputWrapValid]}>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder={copy.placeholder}
              placeholderTextColor="#9b968c"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              editable={!busy}
              style={styles.input}
            />
            <Text style={[styles.emailStatus, emailValid && styles.emailStatusValid]}>{emailValid ? "✓" : "✉"}</Text>
          </View>
          {emailValid ? <Text style={styles.emailGood}>✓ {copy.emailGood}</Text> : null}
    
          <Text style={styles.sectionTitle}>{copy.locationTitle}</Text>
          <View style={[styles.locationCard, !!location && styles.locationCardReady]}>
            <View style={styles.locationIconWrap}><Text style={styles.locationIcon}>⌖</Text></View>
            <View style={styles.locationCopy}>
              {locationBusy ? (
                <View style={styles.locationLoading}>
                  <ActivityIndicator size="small" color="#0b6a53" />
                  <Text style={styles.locationText}>{copy.locating}</Text>
                </View>
              ) : location ? (
                <>
                  <Text style={styles.locationTitle}>{locationLabel(location)}</Text>
                  <Text style={styles.locationText}>{location.timezone} • {copy.detected}</Text>
                </>
              ) : (
                <Text style={styles.locationError}>{locationError}</Text>
              )}
            </View>
            {!locationBusy ? (
              <Pressable onPress={() => void refreshLocation()} style={styles.refreshButton}>
                <Text style={styles.refreshText}>{location ? "↻" : copy.refresh}</Text>
              </Pressable>
            ) : null}
          </View>
    
          <View style={styles.preferenceHeader}>
            <Text style={styles.sectionTitleNoMargin}>{copy.timingTitle}</Text>
            <Text style={styles.preferenceSummary}>{timing}</Text>
          </View>
          <PrayerAlertPreferenceGrid locale={locale} value={choices} onChange={setChoices} disabled={busy} showSummary={false} />
    
          <View style={styles.privacyCard}>
            <Text style={styles.privacyIcon}>◇</Text>
            <Text style={styles.privacyText}>{copy.privacy}</Text>
          </View>
        </View>
      </ScrollView>
      <View testID="prayer-email-footer" style={styles.footer}>
        {checking ? (
          <View style={styles.inlineStatus}>
            <ActivityIndicator size="small" color="#0b6a53" />
            <Text style={styles.statusText}>{copy.checking}</Text>
          </View>
        ) : !available ? (
          <Text style={styles.unavailable}>{copy.unavailable}</Text>
        ) : null}
  
        {error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
  
        <Pressable
          testID="prayer-email-save"
          accessibilityRole="button"
          accessibilityState={{ disabled: !available || busy || !emailValid || !location, busy }}
          onPress={submit}
          disabled={!available || busy || !emailValid || !location}
          style={({ pressed }) => [
            styles.button,
            (!available || busy || !emailValid || !location) && styles.buttonDisabled,
            pressed && available && !busy && styles.buttonPressed
          ]}
        >
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{copy.subscribe}</Text>}
        </Pressable>
        {busy ? <Text style={styles.busyText}>{copy.creating}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, minHeight: 0 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 14 },
  footer: { flexShrink: 0, backgroundColor: "#fffdf8", borderTopWidth: 1, borderTopColor: "#e3dac9", paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, gap: 6 },
  card: { padding: 20, borderRadius: 24, backgroundColor: "#fffdf8", borderWidth: 1, borderColor: "#e3dac9", shadowColor: "#604f35", shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 7 }, elevation: 3 },
  decorativeRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  eyebrow: { color: "#7a6b53", fontSize: 9, fontWeight: "900", letterSpacing: 1.4 },
  micro: { color: "#9a9488", fontSize: 8, marginTop: 3 },
  title: { color: "#153f35", fontSize: 25, lineHeight: 30, fontWeight: "900", marginTop: 15 },
  description: { color: "#6f746c", fontSize: 13, lineHeight: 20, marginTop: 7 },
  fieldLabel: { color: "#3f524b", fontSize: 12, fontWeight: "900", marginTop: 22, marginBottom: 7 },
  inputWrap: { minHeight: 56, flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderColor: "#d8cfbe", backgroundColor: "#fff", borderRadius: 15, paddingLeft: 14, paddingRight: 12 },
  inputWrapValid: { borderColor: "#8bbcab", backgroundColor: "#fbfffd" },
  input: { flex: 1, minHeight: 54, fontSize: 16, color: "#173f35" },
  emailStatus: { color: "#9a8f7d", fontSize: 17, fontWeight: "900" },
  emailStatusValid: { color: "#0b7a5c" },
  emailGood: { color: "#0b7a5c", fontSize: 11, fontWeight: "800", marginTop: 6 },
  sectionTitle: { color: "#3f524b", fontSize: 12, fontWeight: "900", marginTop: 20, marginBottom: 8 },
  sectionTitleNoMargin: { color: "#3f524b", fontSize: 12, fontWeight: "900" },
  locationCard: { flexDirection: "row", alignItems: "center", gap: 11, padding: 13, borderRadius: 16, borderWidth: 1, borderColor: "#e2d8c7", backgroundColor: "#f8f3e9" },
  locationCardReady: { backgroundColor: "#f4f7ef", borderColor: "#d5e1d5" },
  locationIconWrap: { width: 38, height: 38, borderRadius: 12, backgroundColor: "#e9e4d8", alignItems: "center", justifyContent: "center" },
  locationIcon: { color: "#0b6a53", fontSize: 21, fontWeight: "900" },
  locationCopy: { flex: 1 },
  locationLoading: { flexDirection: "row", alignItems: "center", gap: 8 },
  locationTitle: { color: "#214d42", fontSize: 13, fontWeight: "900" },
  locationText: { color: "#7d8179", fontSize: 11, lineHeight: 16, marginTop: 2 },
  locationError: { color: "#945244", fontSize: 11, lineHeight: 16 },
  refreshButton: { minWidth: 32, minHeight: 32, borderRadius: 10, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  refreshText: { color: "#0b6a53", fontSize: 16, fontWeight: "900" },
  preferenceHeader: { marginTop: 22, marginBottom: 9 },
  preferenceSummary: { color: "#7e8a85", fontSize: 9, fontWeight: "800", marginTop: 4 },
  privacyCard: { flexDirection: "row", alignItems: "flex-start", gap: 9, backgroundColor: "#f7f0e3", borderRadius: 14, padding: 12, marginTop: 14 },
  privacyIcon: { color: "#0b6a53", fontSize: 17, fontWeight: "900" },
  privacyText: { flex: 1, color: "#746e63", fontSize: 11, lineHeight: 17 },
  inlineStatus: { flexDirection: "row", alignItems: "center", gap: 8 },
  statusText: { color: "#617871", fontSize: 12 },
  unavailable: { color: "#8a6b2d", backgroundColor: "#fff8e7", padding: 12, borderRadius: 12, fontSize: 12, lineHeight: 18 },
  error: { color: "#9c4035", backgroundColor: "#fff1ee", padding: 12, borderRadius: 12, fontSize: 12, lineHeight: 18 },
  button: { minHeight: 56, borderRadius: 16, backgroundColor: "#0b5b47", alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  buttonDisabled: { opacity: 0.38 },
  buttonPressed: { transform: [{ scale: 0.99 }], opacity: 0.94 },
  buttonText: { color: "#fff", fontSize: 14, fontWeight: "900", textAlign: "center" },
  busyText: { color: "#617871", fontSize: 11, lineHeight: 16, textAlign: "center" }
});
