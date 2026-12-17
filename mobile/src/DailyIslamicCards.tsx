import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { dailyIslamicContentForDate } from "./dailyIslamicContent";

type Props = { locale: "en" | "ar"; date: Date; timeZone: string; todayCard: ReactNode };
const COMPACT_HEIGHT = 106;
const AUTO_ADVANCE_MS = [10_000, 16_000, 16_000] as const;
const labels = { en: ["Today", "Verse", "Hadith"], ar: ["اليوم", "الآية", "الحديث"] };

export default function DailyIslamicCards({ locale, date, timeZone, todayCard }: Props) {
  const ar = locale === "ar";
  const daily = dailyIslamicContentForDate(date, timeZone);
  const [page, setPage] = useState(0);
  const [width, setWidth] = useState(0);
  const [measurements, setMeasurements] = useState<{ width: number; heights: Record<number, number> }>({ width: 0, heights: {} });
  const measuredHeight = measurements.width === width ? measurements.heights[page] : undefined;
  const galleryHeight = Math.max(COMPACT_HEIGHT, measuredHeight ?? COMPACT_HEIGHT);

  function recordHeight(index: number, height: number) {
    const measured = Math.ceil(height);
    if (measured <= 0) return;
    setMeasurements(previous => {
      const heights = previous.width === width ? previous.heights : {};
      return heights[index] === measured ? previous : { width, heights: { ...heights, [index]: measured } };
    });
  }
  const [paused, setPaused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [interaction, setInteraction] = useState(0);
  const [foreground, setForeground] = useState(AppState.currentState !== "background" && AppState.currentState !== "inactive");
  const [reduceMotion, setReduceMotion] = useState(true);
  const [screenReader, setScreenReader] = useState(true);
  const canAutoAdvance = !reduceMotion && !screenReader;
  const scroll = useRef<ScrollView>(null);
  const currentPage = useRef(0);

  useEffect(() => {
    if (width > 0) scroll.current?.scrollTo({ x: width * currentPage.current, animated: false });
  }, [width, locale]);

  useEffect(() => {
    let alive = true;
    let motionChanged = false;
    let readerChanged = false;
    const appSubscription = AppState.addEventListener("change", state => setForeground(state === "active"));
    const motionSubscription = AccessibilityInfo.addEventListener("reduceMotionChanged", value => { motionChanged = true; setReduceMotion(value); });
    const readerSubscription = AccessibilityInfo.addEventListener("screenReaderChanged", value => { readerChanged = true; setScreenReader(value); });
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (alive && !motionChanged) setReduceMotion(value);
    }).catch(() => {});
    void AccessibilityInfo.isScreenReaderEnabled().then(value => {
      if (alive && !readerChanged) setScreenReader(value);
    }).catch(() => {});
    return () => { alive = false; appSubscription.remove(); motionSubscription.remove(); readerSubscription.remove(); };
  }, []);

  useEffect(() => {
    if (width <= 0 || paused || dragging || !foreground || !canAutoAdvance) return;
    const timer = setTimeout(() => {
      const nextPage = (currentPage.current + 1) % labels.en.length;
      currentPage.current = nextPage;
      setPage(nextPage);
      // Jump directly when looping, without sliding backwards across two cards.
      scroll.current?.scrollTo({ x: width * nextPage, animated: nextPage !== 0 });
    }, AUTO_ADVANCE_MS[page]);
    return () => clearTimeout(timer);
  }, [width, page, paused, dragging, interaction, foreground, canAutoAdvance]);

  function showPage(nextPage: number) {
    currentPage.current = nextPage;
    setPage(nextPage);
    setInteraction(value => value + 1);
    scroll.current?.scrollTo({ x: width * nextPage, animated: false });
  }

  const scripture = (kind: "ayah" | "hadith") => {
    const verse = kind === "ayah";
    const content = daily[kind];
    return (
      <View style={styles.card}>
        <Text style={styles.title}>{verse ? (ar ? "آية اليوم" : "Qur’an verse of the day") : (ar ? "حديث اليوم" : "Hadith of the day")}</Text>
        <Text style={styles.arabic}>{content.ar}</Text>
        <Text style={styles.english}>{content.en}</Text>
        <Pressable accessibilityRole="link" onPress={() => {
          const url = ar && !verse ? content.source.replace("/en/", "/ar/") : content.source;
          void Linking.openURL(url).catch(() => undefined);
        }}>
          <Text style={[styles.reference, { textDecorationLine: "underline" }]}>
            {content.ref + " · " + content.sourceLabel}{verse ? "" : (ar ? " · اقرأ الحديث كاملاً" : " · Read full Hadith")}
          </Text>
        </Pressable>
      </View>
    );
  };

  const slides = [todayCard, scripture("ayah"), scripture("hadith")];
  const next = (page + 1) % 3;
  return (
    <View testID="home-daily-gallery" style={styles.wrap}>
      <View style={[styles.row, { direction: ar ? "rtl" : "ltr" }]}>
        <View testID="home-daily-viewport" style={styles.viewport} onLayout={event => setWidth(Math.floor(event.nativeEvent.layout.width))}>
          {width <= 0 ? todayCard : (
            <>
            <ScrollView testID="home-daily-pager" ref={scroll} horizontal pagingEnabled directionalLockEnabled showsHorizontalScrollIndicator={false}
              style={[styles.physicalLTR, { height: galleryHeight }, ar && styles.mirror]}
              contentContainerStyle={styles.track}
              onScrollBeginDrag={() => setDragging(true)}
              onScrollEndDrag={() => { setDragging(false); setInteraction(value => value + 1); }}
              onMomentumScrollEnd={event => {
                const index = Math.min(2, Math.max(0, Math.round(event.nativeEvent.contentOffset.x / width)));
                currentPage.current = index;
                setPage(index);
              }}>
              {slides.map((content, index) => (
                <View key={index} testID={`home-daily-slide-${index}`}
                  accessibilityElementsHidden={page !== index} importantForAccessibility={page === index ? "auto" : "no-hide-descendants"}
                  style={[styles.slide, { width }, ar && styles.mirror]}>{content}</View>
              ))}
            </ScrollView>
            {/* Measure each slide independently, without letting the tallest one set the viewport height. */}
            <View style={styles.measureLayer} pointerEvents="none" accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants" aria-hidden>
              {slides.map((content, index) => (
                <View key={index} testID={`home-daily-measure-${index}`} style={{ width }}
                  onLayout={event => recordHeight(index, event.nativeEvent.layout.height)}>{content}</View>
              ))}
            </View>
            </>
          )}
        </View>
        <Pressable testID="home-daily-next" onPress={() => showPage(next)} disabled={width <= 0}
          accessibilityRole="button" accessibilityLabel={ar ? `عرض ${labels.ar[next]}` : `Show ${labels.en[next]}`}
          style={styles.peek}>
          <Text style={styles.peekMeta}>{ar ? "التالي" : "NEXT"}</Text>
          <Text style={styles.peekText}>{labels[locale][next]}</Text>
          <Text style={styles.peekArrow} accessible={false}>{ar ? "‹" : "›"}</Text>
        </Pressable>
      </View>
      <View style={[styles.dots, { direction: ar ? "rtl" : "ltr" }]}>
        {labels[locale].map((label, index) => (
          <Pressable key={label} onPress={() => showPage(index)} disabled={width <= 0} testID={`home-daily-dot-${index}`}
            accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: index === page }} style={styles.dotButton}>
            <View style={[styles.dot, index === page && styles.activeDot]} />
          </Pressable>
        ))}
        {canAutoAdvance ? (
          <Pressable testID="home-daily-autoplay" accessibilityRole="button"
            accessibilityLabel={paused ? (ar ? "تشغيل التدوير التلقائي" : "Resume automatic rotation") : (ar ? "إيقاف التدوير التلقائي" : "Pause automatic rotation")}
            onPress={() => setPaused(value => !value)} style={styles.autoplayButton}>
            <Text style={styles.autoplayGlyph}>{paused ? "▶" : "Ⅱ"}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 9 },
  row: { flexDirection: "row", gap: 8, alignItems: "stretch" },
  viewport: { flex: 1, minWidth: 0, overflow: "hidden" },
  track: { alignItems: "flex-start" },
  measureLayer: { position: "absolute", top: 0, start: 0, opacity: 0 },
  physicalLTR: { direction: "ltr" },
  mirror: { transform: [{ scaleX: -1 }] },
  slide: { minWidth: 0 },
  card: { minHeight: COMPACT_HEIGHT, justifyContent: "center", borderRadius: 21, backgroundColor: "#fffdf8", borderWidth: 1, borderColor: "#dedfd9", paddingHorizontal: 12, paddingVertical: 8 },
  title: { color: "#163f35", fontSize: 13, fontWeight: "900" },
  arabic: { color: "#123f34", fontSize: 18, lineHeight: 25, fontWeight: "700", writingDirection: "rtl", textAlign: "right", marginTop: 2 },
  english: { color: "#566b64", fontSize: 12, lineHeight: 15, marginTop: 2 },
  reference: { color: "#795c20", fontSize: 10, fontWeight: "800", marginTop: 3 },
  peek: { width: 56, borderRadius: 16, backgroundColor: "#e3eee3", borderColor: "#c9dcce", borderWidth: 1, alignItems: "center", justifyContent: "space-evenly", paddingVertical: 6, paddingHorizontal: 3 },
  peekMeta: { color: "#205744", fontSize: 8, fontWeight: "900" },
  peekText: { color: "#173f35", fontSize: 10, textAlign: "center", fontWeight: "800" },
  peekArrow: { color: "#205744", fontSize: 22, fontWeight: "700" },
  dots: { flexDirection: "row", justifyContent: "center", alignItems: "center" },
  autoplayButton: { position: "absolute", end: 1, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  autoplayGlyph: { fontSize: 12, color: "#205744", fontWeight: "900" },
  dotButton: { width: 44, height: 32, justifyContent: "center", alignItems: "center" },
  dot: { width: 6, height: 6, borderRadius: 4, backgroundColor: "#9bb0a4" },
  activeDot: { width: 14, backgroundColor: "#1b5744" }
});
