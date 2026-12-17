import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Image, StyleSheet, Text, View } from "react-native";

type Props = { onFinished: () => void };

const ENGLISH = Array.from("Sadaqa Jaria");
const ARABIC = Array.from("صدقة جارية");
const LETTERS = Math.max(ENGLISH.length, ARABIC.length);
const TYPE_MS = 40;
const READ_MS = 1550;
const FADE_MS = 180;

export default function HassounSplashAnimation({ onFinished }: Props) {
  const opacity = useRef(new Animated.Value(1)).current;

  const [typed, setTyped] = useState(0);

  useEffect(() => {
    let active = true;
    const fade = Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true });
    const timers = Array.from({ length: LETTERS }, (_, index) =>
      setTimeout(() => setTyped(index + 1), (index + 1) * TYPE_MS)
    );
    timers.push(setTimeout(() => fade.start(), LETTERS * TYPE_MS + READ_MS));
    // Always dismiss even if a native fade is interrupted.
    timers.push(setTimeout(onFinished, LETTERS * TYPE_MS + READ_MS + FADE_MS));

    void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (!active || !reduced) return;
      timers.forEach(clearTimeout);
      setTyped(LETTERS);
      opacity.setValue(1);
      fade.stop();
      timers.push(setTimeout(onFinished, READ_MS));
    }).catch(() => {});

    return () => {
      active = false;
      timers.forEach(clearTimeout);
      fade.stop();
    };
  }, [onFinished, opacity]);

  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[styles.root, { opacity }]}>
      <View style={styles.mark}>
        <Image source={require("../assets/hassoun-logo.png")} resizeMode="contain" style={styles.logo} />
      </View>
      <View style={styles.caption}>
        <Text style={styles.arabic}>{ARABIC.slice(0, typed).join("")}</Text>
        <Text style={styles.english}>{ENGLISH.slice(0, typed).join("")}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
    elevation: 9999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0C1F1D"
  },
  mark: { width: 124, height: 124, borderRadius: 28, overflow: "hidden" },
  logo: { width: "100%", height: "100%" },
  caption: { marginTop: 18, alignItems: "center" },
  arabic: { minHeight: 39, color: "#E8C780", fontSize: 27, fontWeight: "600", textAlign: "center", writingDirection: "rtl" },
  english: { minHeight: 26, marginTop: 3, color: "#F5EBDA", fontSize: 17, fontWeight: "500", letterSpacing: 1.2, textAlign: "center", writingDirection: "ltr" }
});
