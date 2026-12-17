from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

p=ROOT/'mobile/src/MasjidDisplayPage.tsx';s=p.read_text()
if 'testID="tablet-full-width-clock"' not in s:
    s=s.replace('nextTabletCountdown, tabletClock12','nextTabletCountdown, tabletClock12, displayViewportMode, tabletDisplayBands',1)
    s=s.replace('import { PRAYER_KEYS,','import MasjidTvDisplay from "./MasjidTvDisplay";\nimport { useSafeAreaInsets } from "react-native-safe-area-context";\nimport { PRAYER_KEYS,',1)
    s=s.replace('  const { width, height } = useWindowDimensions();','''  const { width, height } = useWindowDimensions();
      const insets = useSafeAreaInsets();
      const [displayHeight, setDisplayHeight] = useState(0);
      const wideDisplay = height <= width && displayViewportMode(width, height, Boolean(Platform.isTV)) === "tv";''',1)
    a=s.index('  const contentHeight =');b=s.index('  const backgroundMode',a)
    s=s[:a]+'''  const bottomPadding = Math.max(8, insets.bottom);
      const topPadding = Math.max(10, insets.top);
      const bands = tabletDisplayBands(width, (displayHeight || height) - (topPadding - 10), bottomPadding, requestedMiniBand, requestedClockBand);
      const clockBandHeight = bands.clock;
      const miniBandHeight = bands.strip;
      const heroAvailableHeight = bands.hero; // height:heroAvailableHeight remains the canonical tablet band.
    '''+s[b:]
    a=s.index('  return (\n    <Modal visible animationType="fade" presentationStyle="fullScreen"')
    s=s[:a]+'''  if (wideDisplay) {
        const tomorrowKey = new Date(new Date(`${key}T12:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10);
        const isTomorrow = (minutes(day?.[next]) ?? -1) <= cur;
        const wideNextTime = isTomorrow ? times[tomorrowKey]?.[next] : day?.[next];
        return (
          <Modal visible presentationStyle="fullScreen" statusBarTranslucent onRequestClose={onBack}>
            <MasjidTvDisplay locale={locale} now={now} dateKey={key} shortDate={date} hijriDate=""
              locationLabel={location.label} today={day}
              next={wideNextTime ? { prayer: next, time: wideNextTime, secondsRemaining: secondsUntilPrayer(now, location.timezone, wideNextTime), isTomorrow } : null}
              onRefreshPrayers={() => void refresh()} followViewport onExitDisplay={onBack}/>
          </Modal>
        );
      }

    '''+s[a:]
    s=s.replace('end={pageGradientEnd} style={styles.root}>','end={pageGradientEnd} onLayout={event=>setDisplayHeight(Math.floor(event.nativeEvent.layout.height))} style={[styles.root,{paddingBottom:bottomPadding,paddingTop:topPadding}]}>',1)
    a=s.index('          <Text numberOfLines={1}',s.index('style={[styles.clockButton'))
    b=s.index('\n        </Pressable>',a)
    s=s[:a]+'''          <View testID="tablet-full-width-clock" accessible accessibilityLabel={tabletClock12(forcedClockPartsV1033.hour, forcedClockPartsV1033.minute, forcedClockPartsV1033.second, forcedClockShowSecondsV1035)}
                style={{width:"100%",flexDirection:"row",direction:"ltr",alignItems:"center",justifyContent:"space-between"}}>
                {tabletClock12(forcedClockPartsV1033.hour, forcedClockPartsV1033.minute, forcedClockPartsV1033.second, forcedClockShowSecondsV1035).split(/(:)/).map((part,index) => (
                  <Text key={index} accessible={false} numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false} minimumFontScale={0.4}
                    style={[styles.clock,{flex:part === ":" ? 0.26 : 1,textAlign:"center",fontVariant:["tabular-nums"],includeFontPadding:false,fontSize:Math.min(clockBandHeight * 1.08, width * (forcedClockShowSecondsV1035 ? .25 : .37)),color:clockColor,fontFamily:clockFont}]}>{part}</Text>
                ))}
              </View>{/* HASSOUN_TABLET_FIXED_12H_CLOCK */}'''+s[b:]
    s=s.replace('height:Math.max(34, Math.round(miniBandHeight * (miniHeight / requestedMiniBand)))','height:miniBandHeight')
    s=s.replace('height: Math.max(34, Math.round(miniBandHeight * (miniHeight / requestedMiniBand)))','height: miniBandHeight')
    s=s.replace('style={[styles.mini, active && styles.miniActive]}','style={[styles.mini, { paddingVertical: Math.min(3,bands.miniText * 3) }, active && styles.miniActive]}',1)
    s=s.replace('fontSize: 13 * miniArabicScale','fontSize: 13 * Math.min(1.22,miniArabicScale) * bands.miniText').replace('fontSize: 14 * miniEnglishScale','fontSize: 14 * Math.min(1.22,miniEnglishScale) * bands.miniText').replace('fontSize: 16 * miniTimeScale','fontSize: 16 * Math.min(1.22,miniTimeScale) * bands.miniText')
    s=s.replace('styles.miniIcon, { color: miniTextColor, fontFamily: miniFont }','styles.miniIcon, { color: miniTextColor, fontFamily: miniFont, fontSize:13 * bands.miniText }',1)
    s=s.replace('<Text style={{fontSize:13,fontWeight:"900",marginTop:2,color:active?', '<Text numberOfLines={1} adjustsFontSizeToFit style={{fontSize:12*bands.miniText,fontWeight:"900",marginTop:1,color:active?',1)
    s=s.replace('<Text style={[styles.mini', '<Text numberOfLines={1} adjustsFontSizeToFit style={[styles.mini')
    s=s.replace('t("Exit tablet display", "الخروج من وضع الشاشة")', 't("Return to app mode", "العودة إلى التطبيق")', 1)
    p.write_text(s)
p=ROOT/'mobile/src/MasjidTvDisplay.tsx';s=p.read_text()
if 'testID="tv-settings-exit-display"' not in s:
    s=s.replace('  onRefreshPrayers?: () => void;','  onRefreshPrayers?: () => void;\n  onExitDisplay?: () => void;\n  followViewport?: boolean;',1)
    s=s.replace('const landscape = settings.orientationMode','const landscape = props.followViewport ? physicalLandscape : settings.orientationMode',1)
    s=s.replace('if (settings.orientationMode === "landscape") await ScreenOrientation.lockAsync', 'if (props.followViewport) await ScreenOrientation.unlockAsync();\n        else if (settings.orientationMode === "landscape") await ScreenOrientation.lockAsync',1)
    s=s.replace('}, [settings.orientationMode]);','}, [props.followViewport, settings.orientationMode]);',1)
    s=s.replace('''            {tab === "display" ? <>''','''            {tab === "display" ? <>
                  {props.onExitDisplay ? <Pressable testID="tv-settings-exit-display" accessibilityRole="button" style={styles.smallButton} onPress={() => { setAdminOpen(false); props.onExitDisplay?.(); }}>
                    <Text style={styles.smallButtonText}>{props.locale === "ar" ? "العودة إلى التطبيق" : "Return to app mode"}</Text>
                  </Pressable> : null}''',1)
    s=s.replace('              <Text style={styles.adminSection}>TV orientation</Text>','              {props.followViewport ? null : <><Text style={styles.adminSection}>TV orientation</Text>',1)
    s=s.replace('              <Text style={styles.adminSection}>Mosque location (saved; TV GPS not required)</Text>','              </>}\n              <Text style={styles.adminSection}>Mosque location (saved; TV GPS not required)</Text>',1)
    if 'import { TabletSettingsGear } from "./TabletQuickControls";' not in s:
        s = 'import { TabletSettingsGear } from "./TabletQuickControls";\n' + s
    s = s.replace('      <View style={styles.layoutFill}>{body}</View>',
                  '      <TabletSettingsGear locale={props.locale} color="#e3bb69" onPress={() => setAdminOpen(true)}/>\n      <View style={styles.layoutFill}>{body}</View>', 1)
    p.write_text(s)
