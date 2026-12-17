import * as Location from "expo-location";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View, useColorScheme, useWindowDimensions } from "react-native";
import { findNearbyMosques, type MosqueRow } from "./NearbyMosquesPage";
import { openMosqueDirections } from "./mosqueDirections";
import { loadShowNearestMosqueOnHome, subscribeShowNearestMosqueOnHome } from "./nearestMosquePreference";

type Props = {
  locale: "en" | "ar";
  onOpenNearbyMosques: () => void;
  onOpenEmailAlerts?: () => void;
};

// Strip a generic description only on this compact card. Directions and the
// directory keep the original mosque record and full name.
export function compactMosqueName(name: string): string {
  const cleaned = name.trim();
  return cleaned.replace(/\s+[-–—|]\s+(?:(?:masjid|mosque)\s+(?:and|&)\s+(?:islamic\s+)?school|(?:islamic\s+)?school\s+(?:and|&)\s+(?:masjid|mosque))\s*$/iu, "").trim() || cleaned;
}

const LIGHT = {
  mosqueBackground: "#e6f2e9", mosqueBorder: "#c1daca", mosqueRule: "#cbded0",
  emailBackground: "#fbf3e3", emailBorder: "#e6d7ba", emailRule: "#e6d8bd",
  heading: "#123f34", body: "#365d51", name: "#20594b",
  badge: "#d8ecdf", action: "#0d5c4a", actionLabel: "#ffffff"
};
const DARK = {
  mosqueBackground: "#16382f", mosqueBorder: "#33574a", mosqueRule: "#365a4c",
  emailBackground: "#342f22", emailBorder: "#65563a", emailRule: "#605237",
  heading: "#e8f3e9", body: "#cadbd1", name: "#b5e1ce",
  badge: "#28493b", action: "#a9e0c9", actionLabel: "#153d32"
};

export default function HomeCommunityCards({ locale, onOpenNearbyMosques, onOpenEmailAlerts }: Props) {
  const ar = locale === "ar";
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 340 || fontScale > 1.25 || (width < 370 && fontScale > 1.08);
  const palette = useColorScheme?.() === "dark" ? DARK : LIGHT;
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [mosque, setMosque] = useState<MosqueRow | null>(null);
  const [status, setStatus] = useState<"loading" | "location" | "empty" | "error">("loading");

  useEffect(() => {
    let active = true;
    let changed = false;
    const cancel = subscribeShowNearestMosqueOnHome(value => { changed = true; setEnabled(value); });
    void loadShowNearestMosqueOnHome().then(value => { if (active && !changed) setEnabled(value); });
    return () => { active = false; cancel(); };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setStatus("loading");
    setMosque(null);
    const lookup = async () => {
      // Never open a permission prompt from Home or use the prayer fallback city as GPS.
      const permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted || !active) return { status: "location" as const, nearest: null };
      const position = await Location.getLastKnownPositionAsync({ maxAge: 180000, requiredAccuracy: 1000 })
        ?? await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (!active) return { status: "error" as const, nearest: null };
      const nearest = (await findNearbyMosques(position.coords.latitude, position.coords.longitude))[0];
      return { status: "empty" as const, nearest };
    };
    void Promise.race([lookup(), new Promise<never>((_, reject) => {
      timer = setTimeout(() => { active = false; setStatus("error"); reject(new Error("MOSQUE_SEARCH_TIMEOUT")); }, 15000);
    })]).then(result => {
      if (!active) return;
      setMosque(result.nearest ?? null);
      setStatus(result.status);
    }).catch(() => { if (active) setStatus("error"); })
      .finally(() => { if (timer) clearTimeout(timer); });
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [enabled]);

  if (!enabled && !onOpenEmailAlerts) return null;
  const textDirection = ar ? styles.rtl : undefined;
  const distance = mosque ? (mosque.distanceKm < 1
    ? `${Math.round(mosque.distanceKm * 1000)} ${t("m", "م")}`
    : `${mosque.distanceKm.toFixed(1)} ${t("km", "كم")}`) : "";

  const mosqueStatus = status === "loading" ? t("Finding nearby mosques…", "جارٍ البحث عن المساجد…")
    : status === "location" ? t("Open the directory to use your location.", "افتح الدليل لاستخدام موقعك.")
    : status === "empty" ? t("No nearby mosque found.", "لم يتم العثور على مسجد قريب.")
    : t("Directory temporarily unavailable.", "دليل المساجد غير متاح مؤقتاً.");
  const arrow = ar ? "←" : "→";
  const chevron = ar ? "‹" : "›";

  return (
    <View testID="home-community-cards" style={[styles.row, stacked ? styles.stacked : ar && styles.reversed]}>
      {enabled ? <View style={[
        styles.card, stacked && styles.full,
        { backgroundColor: palette.mosqueBackground, borderColor: palette.mosqueBorder }
      ]} testID="home-nearest-mosque">
        <View style={styles.content}>
          <View
            pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
            style={[styles.art, ar && styles.artRtl]} testID="home-mosque-art"
          >
            <Text allowFontScaling={false} style={[styles.glyph, styles.mosqueGlyph]}>🕌</Text>
          </View>
          <Text style={[styles.title, textDirection, { color: palette.heading }]}>{t("Nearby Mosques", "المساجد القريبة")}</Text>
          {mosque ? <>
            <Text numberOfLines={2} accessibilityLabel={mosque.name} accessibilityLiveRegion="polite"
              style={[styles.name, textDirection, { color: palette.name }]}>{compactMosqueName(mosque.name)}</Text>
            <View style={[styles.badge, ar && styles.badgeRtl, { backgroundColor: palette.badge }]}>
              <Text style={[styles.distance, textDirection, { color: palette.heading }]}>{distance}</Text>
            </View>
          </> : <Text style={[styles.body, textDirection, { color: palette.body }]} accessibilityLiveRegion="polite">{mosqueStatus}</Text>}
        </View>
        <View style={[styles.actions, ar && styles.reversed, { borderTopColor: palette.mosqueRule }]}>
          {mosque ? <Pressable
            accessibilityRole="button" accessibilityLabel={t("Directions", "الاتجاهات")} testID="home-mosque-directions"
            style={styles.action} onPress={() => { void openMosqueDirections(mosque, locale); }}
          >
            <View style={[styles.pill, ar && styles.reversed, { backgroundColor: palette.action }]}>
              <Text style={[styles.primaryText, textDirection, { color: palette.actionLabel }]}>{t("Directions", "الاتجاهات")}</Text>
              <Text accessible={false} style={[styles.primaryText, { color: palette.actionLabel }]}>{chevron}</Text>
            </View>
          </Pressable> : null}
          <Pressable
            accessibilityRole="button" accessibilityLabel={t("See all nearby mosques", "عرض كل المساجد القريبة")}
            testID="home-mosque-show-more" style={[styles.action, styles.inlineAction, ar && styles.reversed]}
            onPress={onOpenNearbyMosques}
          >
            <Text style={[styles.linkText, textDirection, { color: palette.heading }]}>{t("See all", "عرض الكل")}</Text>
            <Text accessible={false} style={[styles.arrow, { color: palette.heading }]}>{arrow}</Text>
          </Pressable>
        </View>
      </View> : null}
      {onOpenEmailAlerts ? <View style={[
        styles.card, stacked && styles.full,
        { backgroundColor: palette.emailBackground, borderColor: palette.emailBorder }
      ]} testID="home-email-alert-card">
        <View style={styles.content}>
          <View
            pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
            style={[styles.art, ar && styles.artRtl]} testID="home-email-art"
          >
            <Text allowFontScaling={false} style={[styles.glyph, styles.emailGlyph]}>✉️</Text>
          </View>
          <Text style={[styles.title, textDirection, { color: palette.heading }]}>{t("Prayer Email Alerts", "تنبيهات الصلاة بالبريد")}</Text>
          <Text style={[styles.body, styles.emailBody, ar && styles.emailBodyRtl, textDirection, { color: palette.body }]}>
            {t("Email reminders for salah", "تذكيرات الصلاة عبر البريد")}
          </Text>
        </View>
        <View style={[styles.actions, { borderTopColor: palette.emailRule }]}>
          <Pressable
            accessibilityRole="button" accessibilityLabel={t("Prayer email alerts", "تنبيهات الصلاة عبر البريد")}
            testID="home-prayer-email-alerts" onPress={onOpenEmailAlerts}
            style={[styles.action, styles.inlineAction, styles.emailAction, ar && styles.reversed]}
          >
            <Text style={[styles.linkText, textDirection, { color: palette.heading }]}>{t("Set up alerts", "إعداد التنبيهات")}</Text>
            <Text accessible={false} style={[styles.arrow, { color: palette.heading }]}>{arrow}</Text>
          </Pressable>
        </View>
      </View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { direction: "ltr", flexDirection: "row", alignItems: "stretch", gap: 10, marginTop: 10 },
  reversed: { flexDirection: "row-reverse" },
  stacked: { flexDirection: "column" },
  card: {
    flex: 1, minWidth: 0, minHeight: 123, borderWidth: 1, borderRadius: 18,
    paddingHorizontal: 10, paddingTop: 10, overflow: "hidden"
  },
  full: { flex: 0 },
  content: { flexGrow: 1, paddingBottom: 8, gap: 4 },
  art: { position: "absolute", right: -3, top: -7, opacity: 0.25 },
  artRtl: { right: undefined, left: -3 },
  glyph: { fontSize: 65, lineHeight: 79, includeFontPadding: false },
  mosqueGlyph: { transform: [{ rotate: "-9deg" }] },
  emailGlyph: { fontSize: 62, transform: [{ rotate: "-14deg" }] },
  title: { fontWeight: "900", fontSize: 14 },
  name: { fontWeight: "800", fontSize: 12 },
  body: { fontSize: 12, lineHeight: 16 },
  emailBody: { width: "75%", maxWidth: 190 },
  emailBodyRtl: { alignSelf: "flex-end" },
  badge: { alignSelf: "flex-start", borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
  badgeRtl: { alignSelf: "flex-end" },
  distance: { fontSize: 10, fontWeight: "800" },
  rtl: { textAlign: "right", writingDirection: "rtl" },
  actions: {
    marginTop: "auto", flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    borderTopWidth: StyleSheet.hairlineWidth, minHeight: 44, gap: 3
  },
  action: { minHeight: 44, minWidth: 44, justifyContent: "center" },
  inlineAction: { flexDirection: "row", alignItems: "center", gap: 3 },
  emailAction: { flex: 1, justifyContent: "space-between" },
  pill: { flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 6, paddingVertical: 6, borderRadius: 8 },
  primaryText: { textAlign: "center", fontSize: 10, fontWeight: "800" },
  linkText: { fontSize: 10, fontWeight: "800" },
  arrow: { fontSize: 11, fontWeight: "800" }
});
