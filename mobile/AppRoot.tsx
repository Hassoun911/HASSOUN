import { useCallback, useEffect, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import AppExperience from "./AppExperience";

import HassounSplashAnimation from "./src/HassounSplashAnimation";

export default function AppRoot() {
  const [locationEpoch, setLocationEpoch] = useState(0);
  const [showStartup, setShowStartup] = useState(true);
  const dismissStartup = useCallback(() => setShowStartup(false), []);

  useEffect(() => {
    let lastActiveAt = Date.now();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      const now = Date.now();
      if (now - lastActiveAt > 30_000) setLocationEpoch((value) => value + 1);
      lastActiveAt = now;
    });
    return () => subscription.remove();
  }, []);

  return (
    <View style={styles.root}>
      <AppExperience key={locationEpoch} />
      {showStartup ? <HassounSplashAnimation onFinished={dismissStartup} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
