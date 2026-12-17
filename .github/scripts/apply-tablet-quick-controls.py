from pathlib import Path
path=Path(__file__).resolve().parents[2]/"mobile/src/MasjidDisplayPage.tsx"
source=path.read_text()
if "HASSOUN_TABLET_QUICK_CONTROLS" not in source:
    def once(old,new):
        global source
        if source.count(old)!=1:
            raise SystemExit(f"Tablet quick controls anchor missing or ambiguous: {old}")
        source=source.replace(old,new,1)
    once('import AsyncStorage from "@react-native-async-storage/async-storage";',
         'import AsyncStorage from "@react-native-async-storage/async-storage";\nimport TabletQuickControls, { TabletSettingsGear, useTabletQuickControls } from "./TabletQuickControls";')
    once('const [remoteTheme, setRemoteTheme] =',
         'const [pairedTheme, setRemoteTheme] =')
    once('  const tabletLayoutBackupReadyRef =',
         '''  // HASSOUN_TABLET_QUICK_CONTROLS: persisted local choices override only settings changed on this screen.
  const quickControls = useTabletQuickControls();
  const remoteTheme = useMemo<Record<string, any>>(() => ({ ...pairedTheme, ...quickControls.local }), [pairedTheme, quickControls.local]);
  const tabletLayoutBackupReadyRef =''')
    # Keep paired settings separate in the backup; local controls have their own key.
    once('JSON.stringify(remoteTheme));\n  }, [remoteTheme]);','JSON.stringify(pairedTheme));\n  }, [pairedTheme]);')
    once('  const pageA =', '''  const configuredAngle = Number(remoteTheme.pageGradientAngle);
  const angleRadians = configuredAngle * Math.PI / 180;
  const pageGradientStart = Number.isFinite(configuredAngle) ? { x: .5 - Math.sin(angleRadians) / 2, y: .5 + Math.cos(angleRadians) / 2 } : undefined;
  const pageGradientEnd = Number.isFinite(configuredAngle) ? { x: .5 + Math.sin(angleRadians) / 2, y: .5 - Math.cos(angleRadians) / 2 } : undefined;
  const pageA =''')
    once('<LinearGradient colors={[pageA, pageB]} style={styles.root}>',
         '<LinearGradient colors={[pageA, pageB]} start={pageGradientStart} end={pageGradientEnd} style={styles.root}>')
    once('        <View style={styles.meta}>','''        <TabletSettingsGear locale={locale} color={cardBorder} onPress={() => setSetup(true)}/>
        <View style={[styles.meta, { paddingHorizontal: 47 }]}>''')
    once('t("Native Tablet Display", "شاشة الجهاز اللوحي")','t("Tablet Wall Display", "شاشة الجهاز اللوحي")')
    once('t("Always-on native mode. Hassoun notifications and Adhan alarms continue running in the app.", "وضع أصلي دائم التشغيل مع استمرار التنبيهات والأذان داخل التطبيق.")',
         't("Pair this screen, or use the quick controls below.", "اربط هذه الشاشة أو استخدم الإعدادات السريعة أدناه.")')
    once('                <Pressable onPress={onBack} style={styles.exit}>','''                <TabletQuickControls locale={locale} theme={remoteTheme} onChange={quickControls.update}/>
                <Pressable onPress={onBack} style={styles.exit}>''')
    path.write_text(source)


# Tablet clocks are always 12-hour and never display a day-period suffix.
if "HASSOUN_TABLET_FIXED_12H_CLOCK" not in source:
    old = 'import TabletCountdownCard, { nextTabletCountdown } from "./TabletCountdownCard";'
    token = '{forcedClockTextV1033}</Text>'
    if source.count(old) != 1 or source.count(token) != 1:
        raise SystemExit("Tablet clock renderer anchor missing or ambiguous")
    source = source.replace(old, 'import TabletCountdownCard, { nextTabletCountdown, tabletClock12 } from "./TabletCountdownCard";', 1)
    source = source.replace(token, '{tabletClock12(forcedClockPartsV1033.hour, forcedClockPartsV1033.minute, forcedClockPartsV1033.second, forcedClockShowSecondsV1035)}</Text>{/* HASSOUN_TABLET_FIXED_12H_CLOCK */}', 1)
    path.write_text(source)
