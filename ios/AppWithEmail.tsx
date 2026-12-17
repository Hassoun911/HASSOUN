import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Component, type ErrorInfo, type ReactNode, useEffect, useState } from "react";
import {
  AppState,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View
} from "react-native";
import {
  SafeAreaProvider,
  SafeAreaView,
  initialWindowMetrics,
  useSafeAreaInsets
} from "react-native-safe-area-context";
import App from "./App";
import EmailSignupCard, { type EmailSignupCompletion } from "./src/EmailSignupCard";
import BrandMark from "./src/BrandMark";
import { STORAGE_KEYS } from "./src/config";
import { configureNotificationChannels } from "./src/notifications";
import { registerDeviceForServerPush } from "./src/push";
import SystemMessageTicker from "./src/SystemMessageTicker";
import {
  DEFAULT_RUNTIME_CONFIG,
  loadHassounRuntimeConfig,
  versionIsBelow,
  type HassounRuntimeConfig
} from "./src/remoteConfig";

async function syncServerPush(locale: "en" | "ar", allowPrompt: boolean) {
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && allowPrompt && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (!permission.granted) return false;
  await registerDeviceForServerPush(locale);
  return true;
}


class EmailFeatureBoundary extends Component<{ children: ReactNode; locale: "en" | "ar"; onClose: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.warn("Hassoun email alerts UI error", error, info.componentStack); }
  render() {
    if (!this.state.failed) return this.props.children;
    return <View style={styles.emailErrorCard}><BrandMark size={58}/><Text style={styles.emailErrorTitle}>{this.props.locale === "ar" ? "تعذر فتح تنبيهات البريد" : "Email alerts could not open"}</Text><Text style={styles.emailErrorText}>{this.props.locale === "ar" ? "لم يتوقف Hassoun. أغلق هذه الشاشة وحاول مرة أخرى أو استخدم اتصل بنا إذا استمرت المشكلة." : "Hassoun is still running. Close this screen and try again, or use Contact us if the problem continues."}</Text><Pressable onPress={this.props.onClose} style={styles.emailErrorButton}><Text style={styles.emailErrorButtonText}>{this.props.locale === "ar" ? "إغلاق" : "Close safely"}</Text></Pressable></View>;
  }
}

function RuntimeBlock({ title, message }: { title: string; message: string }) {
  return (
    <SafeAreaView style={styles.runtimeBlock} edges={["top", "bottom", "left", "right"]}>
      <BrandMark size={86} />
      <Text style={styles.runtimeEyebrow}>HASSOUN</Text>
      <Text style={styles.runtimeTitle}>{title}</Text>
      <Text style={styles.runtimeMessage}>{message}</Text>
    </SafeAreaView>
  );
}

function AppWithEmailShell() {
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [locale, setLocale] = useState<"en" | "ar">("en");
  const [completion, setCompletion] = useState<EmailSignupCompletion | null>(null);
  const [runtime, setRuntime] = useState<HassounRuntimeConfig>(DEFAULT_RUNTIME_CONFIG);

  useEffect(() => {
    void loadHassounRuntimeConfig().then(setRuntime).catch(() => undefined);

    void (async () => {
      await configureNotificationChannels();
      const saved = await AsyncStorage.getItem(STORAGE_KEYS.locale);
      const currentLocale = saved === "ar" ? "ar" : "en";
      setLocale(currentLocale);
      await syncServerPush(currentLocale, true).catch(() => false);
    })().catch(() => undefined);

    const subscription = AppState.addEventListener("change", state => {
      if (state !== "active") return;
      void loadHassounRuntimeConfig().then(setRuntime).catch(() => undefined);
      void AsyncStorage.getItem(STORAGE_KEYS.locale).then(saved => {
        const currentLocale = saved === "ar" ? "ar" : "en";
        setLocale(currentLocale);
        return syncServerPush(currentLocale, false);
      }).catch(() => undefined);
    });

    const refreshTimer = setInterval(() => {
      void AsyncStorage.getItem(STORAGE_KEYS.locale).then(saved => {
        const currentLocale = saved === "ar" ? "ar" : "en";
        return syncServerPush(currentLocale, false);
      }).catch(() => undefined);
    }, 6 * 60 * 60 * 1000);

    return () => {
      subscription.remove();
      clearInterval(refreshTimer);
    };
  }, []);

  useEffect(() => {
    if (!completion) return;
    const timer = setTimeout(() => setCompletion(null), 14000);
    return () => clearTimeout(timer);
  }, [completion]);

  const open = async () => {
    if (!runtime.emailEnabled) return;
    const saved = await AsyncStorage.getItem(STORAGE_KEYS.locale);
    setLocale(saved === "ar" ? "ar" : "en");
    setCompletion(null);
    setVisible(true);
  };

  const completeSignup = (summary: EmailSignupCompletion) => {
    setVisible(false);
    setCompletion(summary);
  };

  const currentVersion = Constants.expoConfig?.version ?? "0.0.0";
  const updateRequired = runtime.forceUpdate && versionIsBelow(currentVersion, runtime.minimumVersion);

  if (runtime.maintenanceMode) {
    return (
      <RuntimeBlock
        title={locale === "ar" ? "الصيانة جارية" : "Maintenance in progress"}
        message={locale === "ar"
          ? "نقوم حالياً بتحديث Hassoun. يرجى المحاولة مرة أخرى قريباً. مواقيت الصلاة والتنبيهات المجدولة على جهازك لا تتغير بسبب هذه الشاشة."
          : "Hassoun is being updated right now. Please check again shortly. Prayer times and alarms already scheduled on your device are not changed by this screen."}
      />
    );
  }

  if (updateRequired) {
    return (
      <RuntimeBlock
        title={locale === "ar" ? "يلزم تحديث Hassoun" : "Hassoun update required"}
        message={locale === "ar"
          ? `الإصدار ${runtime.minimumVersion} أو أحدث مطلوب للمتابعة. يرجى تحديث التطبيق من المتجر.`
          : `Version ${runtime.minimumVersion} or newer is required to continue. Please update Hassoun from your app store.`}
      />
    );
  }

  const receiptTop = Math.max(insets.top, 12) + 12;
  const bannerTop = Math.max(insets.top, 8) + 8;

  return (
    <View style={styles.root}>
      <App onOpenEmailAlerts={runtime.emailEnabled ? () => void open() : undefined} />
      <View pointerEvents="none" style={[styles.systemTickerOverlay, { top: Math.max(insets.top, 0) }]}>
        <SystemMessageTicker locale={locale} />
      </View>

      {runtime.systemBanner.enabled && (runtime.systemBanner.title || runtime.systemBanner.message) ? (
        <View style={[styles.systemBanner, { top: bannerTop }]}>
          {runtime.systemBanner.title ? <Text style={styles.systemBannerTitle}>{runtime.systemBanner.title}</Text> : null}
          {runtime.systemBanner.message ? <Text style={styles.systemBannerMessage}>{runtime.systemBanner.message}</Text> : null}
        </View>
      ) : null}

      {completion ? (
        <View style={[styles.receipt, { top: receiptTop }]}>
          <View style={styles.receiptTopRow}>
            <View style={styles.receiptCheck}><Text style={styles.receiptCheckText}>✓</Text></View>
            <View style={styles.receiptHeadingWrap}>
              <Text style={styles.receiptEyebrow}>HASSOUN EMAIL ALERTS</Text>
              <Text style={styles.receiptTitle}>
                {completion.alreadySubscribed
                  ? (locale === "ar" ? "تم إرسال رابط إدارة آمن" : "Manage link sent")
                  : (locale === "ar" ? "تم إرسال رسالة التأكيد" : "Confirmation email sent")}
              </Text>
            </View>
            <Pressable onPress={() => setCompletion(null)} style={styles.receiptClose}>
              <Text style={styles.receiptCloseText}>✕</Text>
            </Pressable>
          </View>

          <View style={styles.receiptDetails}>
            <View style={styles.receiptLine}>
              <Text style={styles.receiptLabel}>{locale === "ar" ? "البريد" : "Email"}</Text>
              <Text style={styles.receiptValue} numberOfLines={1}>{completion.email}</Text>
            </View>
            <View style={styles.receiptLine}>
              <Text style={styles.receiptLabel}>{locale === "ar" ? "موقع الصلاة" : "Prayer location"}</Text>
              <Text style={styles.receiptValue}>{completion.location}</Text>
            </View>
            <View style={styles.receiptLine}>
              <Text style={styles.receiptLabel}>{locale === "ar" ? "التنبيهات" : "Alerts"}</Text>
              <Text style={styles.receiptValue}>{completion.timing}</Text>
            </View>
          </View>

          <Text style={styles.receiptMessage}>
            {completion.alreadySubscribed
              ? (locale === "ar"
                  ? "افتح بريدك لإدارة تنبيهات الصلاة."
                  : "Open your email to manage your prayer alerts.")
              : (locale === "ar"
                  ? "افتح بريدك واضغط تأكيد التنبيهات لتفعيل الاشتراك."
                  : "Open your inbox and tap “Confirm email alerts” to activate your subscription.")}
          </Text>
        </View>
      ) : null}

      <Modal visible={visible && runtime.emailEnabled} animationType="slide" onRequestClose={() => setVisible(false)}>
        <SafeAreaView style={styles.modalSafe} edges={["top", "bottom", "left", "right"]}>
          <View style={styles.modalHeader}>
            <BrandMark size={44} />
            <View style={{ flex: 1 }}>
              <Text style={styles.modalEyebrow}>HASSOUN</Text>
              <Text style={styles.modalTitle}>
                {locale === "ar" ? "تنبيهات الصلاة عبر البريد" : "Prayer email alerts"}
              </Text>
            </View>
            <Pressable onPress={() => setVisible(false)} style={styles.closeButton}>
              <Text style={styles.closeIcon}>✕</Text>
              <Text style={styles.closeText}>{locale === "ar" ? "إغلاق" : "Close"}</Text>
            </Pressable>
          </View>

          <KeyboardAvoidingView style={styles.emailForm} behavior="padding">
            <EmailFeatureBoundary locale={locale} onClose={() => setVisible(false)}>
              <EmailSignupCard locale={locale} onComplete={completeSignup} />
            </EmailFeatureBoundary>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

export default function AppWithEmail() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <AppWithEmailShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  emailErrorCard: { margin: 18, padding: 22, borderRadius: 22, backgroundColor: "#fff8ed", borderWidth: 1, borderColor: "#e7d4a7", alignItems: "center" },
  emailErrorTitle: { color: "#173f35", fontSize: 20, fontWeight: "900", marginTop: 12, textAlign: "center" },
  emailErrorText: { color: "#6e756e", fontSize: 12, lineHeight: 19, textAlign: "center", marginTop: 8 },
  emailErrorButton: { marginTop: 16, minHeight: 46, paddingHorizontal: 18, borderRadius: 14, backgroundColor: "#0b654f", alignItems: "center", justifyContent: "center" },
  emailErrorButtonText: { color: "#fff", fontSize: 13, fontWeight: "900" },
  root: { flex: 1 },
  systemTickerOverlay: { position: "absolute", left: 0, right: 0, zIndex: 95, elevation: 15 },
  runtimeBlock: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#f6f0e5", paddingHorizontal: 28 },
  runtimeEyebrow: { color: "#9a8a70", fontSize: 10, fontWeight: "900", letterSpacing: 2, marginTop: 16 },
  runtimeTitle: { color: "#153f35", fontSize: 28, lineHeight: 34, fontWeight: "900", textAlign: "center", marginTop: 8 },
  runtimeMessage: { color: "#65756f", fontSize: 14, lineHeight: 22, textAlign: "center", maxWidth: 430, marginTop: 12 },
  systemBanner: { position: "absolute", left: 14, right: 14, zIndex: 90, backgroundColor: "#153f35", borderRadius: 16, paddingHorizontal: 15, paddingVertical: 12, shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 12 },
  systemBannerTitle: { color: "#fffdf8", fontSize: 14, fontWeight: "900" },
  systemBannerMessage: { color: "#e4eee9", fontSize: 12, lineHeight: 17, marginTop: 3 },
  receipt: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 100,
    backgroundColor: "#fffdf8",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#d7dfd4",
    padding: 16,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 16
  },
  receiptTopRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  receiptCheck: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#d9eee5", alignItems: "center", justifyContent: "center" },
  receiptCheckText: { color: "#087052", fontSize: 22, fontWeight: "900" },
  receiptHeadingWrap: { flex: 1 },
  receiptEyebrow: { color: "#8a806f", fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
  receiptTitle: { color: "#153f35", fontSize: 17, fontWeight: "900", marginTop: 2 },
  receiptClose: { width: 34, height: 34, borderRadius: 12, backgroundColor: "#f2eee5", alignItems: "center", justifyContent: "center" },
  receiptCloseText: { color: "#4c5c56", fontSize: 14, fontWeight: "900" },
  receiptDetails: { backgroundColor: "#f8f4eb", borderRadius: 15, padding: 12, marginTop: 13, gap: 8 },
  receiptLine: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  receiptLabel: { width: 88, color: "#81796c", fontSize: 11, fontWeight: "800" },
  receiptValue: { flex: 1, color: "#254d43", fontSize: 11, fontWeight: "800" },
  receiptMessage: { color: "#5d7069", fontSize: 11, lineHeight: 17, marginTop: 11 },
  modalSafe: { flex: 1, backgroundColor: "#f6f0e5" },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 10 },
  modalEyebrow: { color: "#9a8a70", fontSize: 9, fontWeight: "900", letterSpacing: 1.8 },
  modalTitle: { color: "#153f35", fontSize: 22, fontWeight: "900", marginTop: 2 },
  closeButton: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 7, borderWidth: 1.5, borderColor: "#cbbda7", borderRadius: 15, backgroundColor: "#fffdf8", paddingHorizontal: 13 },
  closeIcon: { color: "#173f35", fontSize: 13, fontWeight: "900" },
  closeText: { color: "#173f35", fontSize: 12, fontWeight: "900" },
  emailForm: { flex: 1, minHeight: 0 }
});
