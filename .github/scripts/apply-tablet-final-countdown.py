"""Install the reviewed ten-minute treatment after the canonical tablet generator."""
from pathlib import Path

path = Path(__file__).resolve().parents[2] / "mobile/src/MasjidDisplayPage.tsx"
source = path.read_text()
marker = "HASSOUN_TABLET_FINAL_COUNTDOWN_CARD"
if marker not in source:
    def once(old, new):
        global source
        if source.count(old) != 1:
            raise SystemExit(f"Tablet countdown anchor missing or ambiguous: {old}")
        source = source.replace(old, new, 1)
    once('import AsyncStorage from "@react-native-async-storage/async-storage";',
         'import AsyncStorage from "@react-native-async-storage/async-storage";\nimport TabletCountdownCard, { nextTabletCountdown } from "./TabletCountdownCard";')
    once('  // HASSOUN_TABLET_5MIN_BEAT_V1',
         '''  // HASSOUN_TABLET_FINAL_COUNTDOWN_CARD
  const finalCountdown = !prayerNow && remoteTheme.showCountdown !== false ? nextTabletCountdown(times, key, now, location.timezone) : null;
  const finalPrayer = finalCountdown ? PRAYERS.find(prayer => prayer.key === finalCountdown.prayer) : undefined;
  const finalCountdownActive = Boolean(finalPrayer);

  // HASSOUN_TABLET_5MIN_BEAT_V1''')
    once('    if (!isImminent || !beatEnabled)',
         '    if (finalCountdownActive || !isImminent || !beatEnabled)')
    once('}, [isImminent, beatEnabled, beatAnim]);','}, [finalCountdownActive, isImminent, beatEnabled, beatAnim]);')
    once('          <View style={styles.ornamentRow}>', '''          {finalCountdown && finalPrayer ? (
            <TabletCountdownCard locale={locale} seconds={finalCountdown.seconds} arabic={finalPrayer.ar} english={finalPrayer.en}
              gold={countdownColor} ink={prayerTimeColor} font={countdownFont || prayerTimeFont}
              size={Math.min(Math.max(58, width * 0.24 * countdownScale), Math.max(58, heroAvailableHeight * 0.37))}/>
          ) : <><View style={styles.ornamentRow}>''')
    once('        </LinearGradient></Animated.View>', '          </>}\n        </LinearGradient></Animated.View>')
    path.write_text(source)
