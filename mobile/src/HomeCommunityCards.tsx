import * as Location from "expo-location";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { findNearbyMosques, type MosqueRow } from "./NearbyMosquesPage";
import { openMosqueDirections } from "./mosqueDirections";
import { loadShowNearestMosqueOnHome, subscribeShowNearestMosqueOnHome } from "./nearestMosquePreference";

type Props = {
  locale: "en" | "ar";
  onOpenNearbyMosques: () => void;
  onOpenEmailAlerts?: () => void;
};

export default function HomeCommunityCards({ locale, onOpenNearbyMosques, onOpenEmailAlerts }: Props) {
  const ar = locale === "ar";
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 340 || fontScale > 1.25;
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
  const distance = mosque ? new Intl.NumberFormat(ar ? "ar-CA" : "en-CA", {
    style: "unit", unit: mosque.distanceKm < 1 ? "meter" : "kilometer",
    maximumFractionDigits: mosque.distanceKm < 1 ? 0 : 1,
  }).format(mosque.distanceKm < 1 ? mosque.distanceKm * 1000 : mosque.distanceKm) : "";

  return (
    <View testID="home-community-cards" style={[styles.row, stacked ? styles.stacked : ar && styles.reversed]}>
      {enabled ? <View style={[styles.card, stacked && styles.full]} testID="home-nearest-mosque">
        <Text style={[styles.icon, textDirection]} accessible={false}>🕌</Text>
        <Text style={[styles.title, textDirection]}>{t("Nearest Mosque", "أقرب مسجد")}</Text>
        <Text style={[styles.body, textDirection]} accessibilityLiveRegion="polite">{mosque?.name ?? (
          status === "loading" ? t("Finding nearby mosques…", "جارٍ البحث عن المساجد…") :
          status === "location" ? t("Open the directory to use your location.", "افتح الدليل لاستخدام موقعك.") :
          status === "empty" ? t("No nearby mosque found.", "لم يتم العثور على مسجد قريب.") :
          t("Directory temporarily unavailable.", "دليل المساجد غير متاح مؤقتاً.")
        )}</Text>
        {mosque ? <Text style={[styles.distance, textDirection]}>{distance}</Text> : null}
        <View style={styles.actions}>
          {mosque ? <Pressable accessibilityRole="button" testID="home-mosque-directions" style={styles.primary}
            onPress={() => { void openMosqueDirections(mosque, locale); }}>
            <Text style={styles.primaryText}>{t("Directions", "الاتجاهات")}</Text>
          </Pressable> : null}
          <Pressable accessibilityRole="button" accessibilityLabel={t("Show more nearby mosques", "عرض المزيد من المساجد القريبة")}
            testID="home-mosque-show-more" style={styles.secondary} onPress={onOpenNearbyMosques}>
            <Text style={styles.secondaryText}>{t("Show more", "عرض المزيد")}</Text>
          </Pressable>
        </View>
      </View> : null}
      {onOpenEmailAlerts ? <View style={[styles.card, stacked && styles.full]}>
        <Text style={[styles.icon, textDirection]} accessible={false}>✉</Text>
        <Text style={[styles.title, textDirection]}>{t("Prayer Email Alerts", "تنبيهات الصلاة بالبريد")}</Text>
        <Text style={[styles.body, textDirection]}>{t("Choose which prayers to get emails for and when.", "اختر الصلوات وموعد وصول التنبيه.")}</Text>
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" testID="home-prayer-email-alerts" onPress={onOpenEmailAlerts} style={styles.primary}>
            <Text style={styles.primaryText}>{t("Set up email alerts", "إعداد التنبيهات")}</Text>
          </Pressable>
        </View>
      </View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "stretch", gap: 10, marginTop: 12 },
  reversed: { flexDirection: "row-reverse" },
  stacked: { flexDirection: "column" },
  card: { flex: 1, minWidth: 0, backgroundColor: "#fff", borderColor: "#dae6de", borderWidth: 1,
    borderRadius: 18, padding: 12, gap: 4 },
  full: { flex: 0 },
  icon: { fontSize: 20, color: "#075f4a" },
  title: { color: "#163f35", fontWeight: "900", fontSize: 14 },
  body: { color: "#4a6157", fontSize: 12 },
  distance: { color: "#075f4a", fontSize: 12, fontWeight: "800" },
  rtl: { textAlign: "right", writingDirection: "rtl" },
  actions: { marginTop: "auto", paddingTop: 6, gap: 3 },
  primary: { minHeight: 44, backgroundColor: "#e9f4ee", alignItems: "center", justifyContent: "center", borderRadius: 11, padding: 7 },
  primaryText: { textAlign: "center", color: "#075f4a", fontSize: 12, fontWeight: "800" },
  secondary: { minHeight: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  secondaryText: { textAlign: "center", color: "#075f4a", fontSize: 12, fontWeight: "700" }
});
