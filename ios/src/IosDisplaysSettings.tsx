import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

type Props = { locale: "en" | "ar"; onBack: () => void };

const destinations = [
  {
    id: "pair",
    url: "https://hassoun.app/masjid-tv/pair/",
    title: ["Pair a display", "ربط شاشة"],
    detail: ["Enter the six-digit code shown on your TV or tablet.", "أدخل الرمز المكوّن من ستة أرقام الظاهر على التلفاز أو الجهاز اللوحي."],
  },
  {
    id: "manage",
    url: "https://hassoun.app/masjid-tv/devices/",
    title: ["Manage paired displays", "إدارة الشاشات المرتبطة"],
    detail: ["View and control displays paired in this browser.", "اعرض وتحكّم في الشاشات المرتبطة بهذا المتصفح."],
  },
  {
    id: "open",
    url: "https://hassoun.app/masjid-tv/",
    title: ["Open Masjid TV", "فتح شاشة المسجد"],
    detail: ["Open the prayer display on this device.", "افتح شاشة مواقيت الصلاة على هذا الجهاز."],
  },
] as const;

export default function IosDisplaysSettings({ locale, onBack }: Props) {
  const ar = locale === "ar";
  const [failed, setFailed] = useState(false);
  const [opening, setOpening] = useState(false);
  const t = (english: string, arabic: string) => ar ? arabic : english;
  const open = async (url: typeof destinations[number]["url"]) => {
    setFailed(false);
    setOpening(true);
    try {
      await Linking.openURL(url);
    } catch {
      setFailed(true);
    } finally {
      setOpening(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}>
        <Text style={styles.link}>{t("‹ Settings & Support", "الإعدادات والدعم ›")}</Text>
      </Pressable>
      <Text accessibilityRole="header" style={styles.heading}>{t("Displays", "الشاشات")}</Text>
      <Text style={styles.body}>
        {t("Pair and manage TVs and tablets in your browser. Use the same browser to access your paired displays later.", "اربط أجهزة التلفاز والأجهزة اللوحية وأدرها في المتصفح. استخدم المتصفح نفسه للوصول إلى الشاشات المرتبطة لاحقًا.")}
      </Text>
      {destinations.map(item => (
        <Pressable
          key={item.id}
          testID={`ios-displays-${item.id}`}
          accessibilityRole="link"
          accessibilityHint={t("Opens the Hassoun website in your browser", "يفتح موقع حسّون في المتصفح")}
          accessibilityState={{ disabled: opening }}
          disabled={opening}
          onPress={() => { void open(item.url); }}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        >
          <View style={styles.row}>
            <Text style={styles.label}>{item.title[ar ? 1 : 0]}</Text>
            <Text accessible={false} style={styles.link}>↗</Text>
          </View>
          <Text style={styles.body}>{item.detail[ar ? 1 : 0]}</Text>
        </Pressable>
      ))}
      {failed && <Text accessibilityRole="alert" style={styles.error}>
        {t("Couldn’t open the browser. Try again.", "تعذّر فتح المتصفح. حاول مرة أخرى.")}
      </Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, gap: 12, backgroundColor: "#f6f3e9", flexGrow: 1 },
  back: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  heading: { color: "#034b3d", fontSize: 26, fontWeight: "900" },
  card: { minHeight: 64, gap: 5, padding: 14, borderRadius: 16, backgroundColor: "#fffdf8", borderColor: "#d9ded5", borderWidth: 1 },
  pressed: { backgroundColor: "#e2f0e8" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  label: { flex: 1, color: "#034b3d", fontSize: 17, fontWeight: "800" },
  link: { color: "#075f4a", fontSize: 16, fontWeight: "700" },
  body: { color: "#51635c", fontSize: 14, lineHeight: 21 },
  error: { color: "#8d2431", fontSize: 14, fontWeight: "700" },
});
