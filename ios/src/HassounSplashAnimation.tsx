import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Image, StyleSheet, View, useWindowDimensions } from "react-native";

type Props = { onFinished: () => void };

// Reem Kufi and Cinzel, rendered from the approved bilingual lockup.
// Reveal from the proper edges without re-shaping partial Arabic words.
const LETTERING = {"ar":{"w":403,"h":94,"uri":"data:image/png;base64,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"},"en":{"w":390,"h":62,"uri":"data:image/png;base64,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"}};
const LETTERS = 13;
const TYPE_MS = 40;
const READ_MS = 1550;
const FADE_MS = 180;

export default function HassounSplashAnimation({ onFinished }: Props) {
  const opacity = useRef(new Animated.Value(1)).current;

  const [typed, setTyped] = useState(0);
  const { width } = useWindowDimensions();
  const arWidth = Math.min(222, Math.max(100, width - 60));
  const enWidth = Math.min(138, arWidth * 0.72);
  const arHeight = Math.round(arWidth * LETTERING.ar.h / LETTERING.ar.w);
  const enHeight = Math.round(enWidth * LETTERING.en.h / LETTERING.en.w);
  const progress = typed / LETTERS;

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
      <View style={styles.caption} accessible accessibilityLabel="صدقة جارية · Sadaqa Jaria">
        <View style={{ width: arWidth, height: arHeight, alignItems: "flex-end", direction: "ltr" }}>
          <View style={[styles.reveal, { width: arWidth * progress, height: arHeight }]}>
            <Image accessible={false} source={{ uri: LETTERING.ar.uri }} resizeMode="stretch" style={{ position: "absolute", end: 0, width: arWidth, height: arHeight }} />
          </View>
        </View>
        <View style={{ width: enWidth, height: enHeight, alignItems: "flex-start", direction: "ltr", marginTop: 10 }}>
          <View style={[styles.reveal, { width: enWidth * progress, height: enHeight }]}>
            <Image accessible={false} source={{ uri: LETTERING.en.uri }} resizeMode="stretch" style={{ position: "absolute", start: 0, width: enWidth, height: enHeight }} />
          </View>
        </View>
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
  reveal: { overflow: "hidden", position: "relative", direction: "ltr" }
});
