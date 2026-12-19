import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { DEFAULT_CALCULATION_PREFS, loadPrayerCalculationPreferences, METHOD_OPTIONS, PRAYER_OFFSET_LIMIT, type PrayerCalculationPreferences } from "./prayerCalculationSettings";
import { PRAYER_KEYS } from "./types";

type Props = {
  locale: "en" | "ar";
  officialSchedule: boolean;
  onBack: () => void;
  onApply: (preferences: PrayerCalculationPreferences | null) => Promise<boolean>;
};
const labels = { fajr: ["Fajr", "الفجر"], dhuhr: ["Dhuhr", "الظهر"], asr: ["Asr", "العصر"], maghrib: ["Maghrib", "المغرب"], isha: ["Isha", "العشاء"] };
const methods: Record<number, string> = { 0: "الجعفري", 1: "جامعة كراتشي", 2: "أمريكا الشمالية (ISNA)", 3: "رابطة العالم الإسلامي", 4: "أم القرى، مكة المكرمة", 5: "الهيئة المصرية العامة للمساحة", 7: "معهد الجيوفيزياء، طهران" };

export default function PrayerCalculationSettingsPage({ locale, officialSchedule, onBack, onApply }: Props) {
  const t = (en: string, ar: string) => locale === "ar" ? ar : en;
  const [draft, setDraft] = useState(DEFAULT_CALCULATION_PREFS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<"saved" | "failed" | null>(null);
  useEffect(() => {
    let active = true;
    void loadPrayerCalculationPreferences().then(value => {
      if (!active) return;
      if (value) setDraft(value);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);
  const disabled = officialSchedule || loading || saving;
  function change(update: (previous: PrayerCalculationPreferences) => PrayerCalculationPreferences) {
    setResult(null);
    setDraft(update);
  }
  async function apply(reset = false) {
    if (loading || saving || (!reset && officialSchedule)) return;
    setSaving(true);
    setResult(null);
    try {
      const saved = await onApply(reset ? null : draft);
      if (saved && reset) setDraft(DEFAULT_CALCULATION_PREFS);
      setResult(saved ? "saved" : "failed");
    }
    catch { setResult("failed"); }
    finally { setSaving(false); }
  }
  const choice = (caption: string, selected: boolean, onPress: () => void) => (
    <Pressable key={caption} accessibilityRole="radio" accessibilityState={{ selected, disabled }}
      disabled={disabled} onPress={onPress} style={[styles.choice, selected && styles.selected, disabled && styles.unavailable]}>
      <Text style={styles.copy}>{selected ? "✓ " : ""}{caption}</Text>
    </Pressable>
  );
  return <ScrollView contentContainerStyle={styles.container}>
    <Pressable accessibilityRole="button" accessibilityLabel={t("Back", "رجوع")} disabled={saving} onPress={onBack} style={styles.choice}>
      <Text style={styles.copy}>{t("‹ Back", "رجوع ›")}</Text>
    </Pressable>
    <Text accessibilityRole="header" style={styles.title}>{t("Prayer calculation", "حساب مواقيت الصلاة")}</Text>
    <Text style={styles.note}>{t("Adjust calculated prayer times for your current location. The official Windsor timetable stays unchanged when available.", "اضبط المواقيت المحسوبة لموقعك الحالي. يبقى جدول وندسور الرسمي بلا تغيير عند توفره.")}</Text>
    {officialSchedule && <Text accessibilityLiveRegion="polite" style={styles.note}>{t("The official Windsor timetable is active. These settings apply only to calculated times.", "جدول وندسور الرسمي مفعّل. تنطبق هذه الإعدادات على المواقيت المحسوبة فقط.")}</Text>}
    <Text accessibilityRole="header" style={styles.heading}>{t("Calculation method", "طريقة الحساب")}</Text>
    {METHOD_OPTIONS.map(({ id, name }) => choice(t(name, methods[id] ?? name), draft.method === id, () => change(previous => ({ ...previous, method: id }))))}
    <Text accessibilityRole="header" style={styles.heading}>{t("Asr school", "مذهب صلاة العصر")}</Text>
    {choice(t("Standard", "القياسي"), draft.school === 0, () => change(previous => ({ ...previous, school: 0 })))}
    {choice(t("Hanafi", "الحنفي"), draft.school === 1, () => change(previous => ({ ...previous, school: 1 })))}
    <Text accessibilityRole="header" style={styles.heading}>{t("High-latitude rule", "قاعدة خطوط العرض العليا")}</Text>
    {choice(t("Middle of the night", "منتصف الليل"), draft.highLatitude === 1, () => change(previous => ({ ...previous, highLatitude: 1 })))}
    {choice(t("One seventh of the night", "سُبع الليل"), draft.highLatitude === 2, () => change(previous => ({ ...previous, highLatitude: 2 })))}
    {choice(t("Angle-based", "حسب الزاوية"), draft.highLatitude === 3, () => change(previous => ({ ...previous, highLatitude: 3 })))}
    <Text accessibilityRole="header" style={styles.heading}>{t("Minute adjustments", "التعديلات بالدقائق")}</Text>
    {PRAYER_KEYS.map(key => {
      const name = t(labels[key][0], labels[key][1]);
      const value = draft.offsets[key];
      const adjust = (step: number) => change(previous => ({ ...previous, offsets: { ...previous.offsets, [key]: Math.max(-PRAYER_OFFSET_LIMIT, Math.min(PRAYER_OFFSET_LIMIT, previous.offsets[key] + step)) } }));
      return <View style={styles.row} key={key}>
        <Text style={[styles.copy, styles.spacer]}>{name}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Subtract one minute from " + name, "إنقاص دقيقة من " + name)}
          disabled={disabled || value <= -PRAYER_OFFSET_LIMIT} onPress={() => adjust(-1)} style={styles.choice}><Text style={styles.copy}>−</Text></Pressable>
        <Text accessibilityLiveRegion="polite" style={styles.value}>{value > 0 ? "+" : ""}{value}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Add one minute to " + name, "إضافة دقيقة إلى " + name)}
          disabled={disabled || value >= PRAYER_OFFSET_LIMIT} onPress={() => adjust(1)} style={styles.choice}><Text style={styles.copy}>+</Text></Pressable>
      </View>;
    })}
    <Pressable accessibilityRole="button" accessibilityState={{ disabled, busy: saving }} disabled={disabled} onPress={() => void apply()}
      style={[styles.apply, disabled && styles.unavailable]}>
      <Text style={styles.applyText}>{saving ? t("Applying…", "جارٍ التطبيق…") : t("Apply to prayer times", "تطبيق على مواقيت الصلاة")}</Text>
    </Pressable>
    <Pressable accessibilityRole="button" disabled={loading || saving} onPress={() => void apply(true)} style={styles.choice}>
      <Text style={styles.copy}>{t("Restore automatic prayer times", "استعادة مواقيت الصلاة التلقائية")}</Text>
    </Pressable>
    {!!result && <Text accessibilityLiveRegion="polite" style={styles.note}>{result === "saved"
      ? t("Prayer times updated.", "تم تحديث مواقيت الصلاة.")
      : t("Nothing changed. A current location and a supported calculated timetable are needed to apply these settings.", "لم يتغير شيء. يلزم توفر الموقع الحالي وجدول مواقيت محسوب مدعوم لتطبيق الإعدادات.")}</Text>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 42, gap: 8 },
  title: { fontSize: 28, fontWeight: "800", color: "#034b3d", marginTop: 8 },
  heading: { fontSize: 18, fontWeight: "800", color: "#034b3d", marginTop: 16 },
  note: { fontSize: 14, color: "#435b52", lineHeight: 21 },
  copy: { fontSize: 15, fontWeight: "700", color: "#034b3d" },
  choice: { minHeight: 44, minWidth: 44, borderRadius: 12, borderWidth: 1, borderColor: "#ccded5", backgroundColor: "#fffdf8", justifyContent: "center", paddingHorizontal: 12, paddingVertical: 6 },
  selected: { borderColor: "#075f4a", backgroundColor: "#e0efe7" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  spacer: { flex: 1 },
  value: { minWidth: 34, textAlign: "center", color: "#034b3d", fontWeight: "700" },
  apply: { marginTop: 14, minHeight: 48, backgroundColor: "#075f4a", borderRadius: 14, padding: 12, alignItems: "center", justifyContent: "center" },
  applyText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  unavailable: { opacity: 0.58 }
});
