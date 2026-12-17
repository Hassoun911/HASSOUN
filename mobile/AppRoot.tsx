import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import AppExperience from "./AppExperience";

import HassounSplashAnimation from "./src/HassounSplashAnimation";

export default function AppRoot() {
  const [showStartup, setShowStartup] = useState(true);
  const dismissStartup = useCallback(() => setShowStartup(false), []);

  return (
    <View style={styles.root}>
      <AppExperience />
      {showStartup ? <HassounSplashAnimation onFinished={dismissStartup} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
