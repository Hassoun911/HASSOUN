import { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, View } from "react-native";

type Props = { onFinished: () => void };

export default function HassounSplashAnimation({ onFinished }: Props) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const fade = Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true });
    // Finish even if the native animation is interrupted or animations are off.
    const reveal = setTimeout(() => fade.start(), 150);
    const finish = setTimeout(onFinished, 360);
    return () => {
      clearTimeout(reveal);
      clearTimeout(finish);
      fade.stop();
    };
  }, [onFinished, opacity]);

  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[styles.root, { opacity }]}>
      <View style={styles.mark}>
        <Image source={require("../assets/hassoun-logo.png")} resizeMode="contain" style={styles.logo} />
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
  logo: { width: "100%", height: "100%" }
});
