import { HStack, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { font, foregroundStyle, padding } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

export type HassounPrayerWidgetProps = {
  locale: "en" | "ar";
  location: string;
  showCountdown?: boolean;
  showLocation?: boolean;
  showAllPrayers?: boolean;
  showArabicNames?: boolean;
  highlightNext?: boolean;
  timeSize?: "small" | "medium" | "large" | "xlarge";
  nextPrayer: string;
  nextTime: string;
  countdown: string;
  countdownStartMs?: number;
  countdownEndMs?: number;
  fajr: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
};

const HassounPrayerWidgetView = (props: HassounPrayerWidgetProps, environment: WidgetEnvironment) => {
  "widget";
  const isArabic = props.locale === "ar";
  const timerInterval = typeof props.countdownStartMs === "number" && typeof props.countdownEndMs === "number" &&
    props.countdownEndMs > props.countdownStartMs
    ? { lower: new Date(props.countdownStartMs), upper: new Date(props.countdownEndMs) }
    : undefined;
  const useArabicRows = isArabic || props.showArabicNames === true;
  const timeSize = props.timeSize === "small" ? 15 : props.timeSize === "medium" ? 17 : props.timeSize === "xlarge" ? 23 : 19;
  const titleColor = props.highlightNext === false ? "#52645E" : "#0B654F";
  const nextLabel = isArabic ? "الصلاة القادمة" : "NEXT PRAYER";
  const locationLabel = props.location || (isArabic ? "موقع GPS" : "GPS location");

  if (environment.widgetFamily === "accessoryInline") {
    return <Text>{props.nextPrayer} · {props.nextTime}</Text>;
  }

  if (environment.widgetFamily === "accessoryCircular") {
    return (
      <VStack spacing={1} alignment="center">
        <Text modifiers={[font({ size: 10, weight: "bold" })]}>{props.nextPrayer}</Text>
        <Text modifiers={[font({ size: 13, weight: "bold" })]}>{props.nextTime}</Text>
      </VStack>
    );
  }

  if (environment.widgetFamily === "accessoryRectangular") {
    return (
      <VStack spacing={2} alignment="leading">
        <Text modifiers={[font({ size: 11, weight: "bold" })]}>{props.nextPrayer} · {props.nextTime}</Text>
        {props.showCountdown === false ? null : timerInterval ? <Text modifiers={[font({ size: 10 })]} timerInterval={timerInterval} countsDown /> : <Text modifiers={[font({ size: 10 })]}>{props.countdown}</Text>}
        {props.showLocation !== false ? <Text modifiers={[font({ size: 9 })]}>{locationLabel}</Text> : null}
      </VStack>
    );
  }

  if (environment.widgetFamily === "systemSmall") {
    return (
      <VStack spacing={5} alignment="leading" modifiers={[padding({ all: 4 })]}>
        <Text modifiers={[font({ size: 10, weight: "bold" }), foregroundStyle("#B88B2D")]}>{nextLabel}</Text>
        <Text modifiers={[font({ size: 20, weight: "bold" }), foregroundStyle(titleColor)]}>{props.nextPrayer}</Text>
        <Text modifiers={[font({ size: timeSize, weight: "bold" })]}>{props.nextTime}</Text>
        {props.showCountdown === false ? null : timerInterval ? <Text modifiers={[font({ size: 11 })]} timerInterval={timerInterval} countsDown /> : <Text modifiers={[font({ size: 11 })]}>{props.countdown}</Text>}
        {props.showLocation !== false ? <Text modifiers={[font({ size: 9 })]}>{locationLabel}</Text> : null}
      </VStack>
    );
  }

  return (
    <VStack spacing={7} alignment="leading" modifiers={[padding({ all: 5 })]}>
      <HStack spacing={8} alignment="center">
        <VStack spacing={2} alignment="leading">
          <Text modifiers={[font({ size: 10, weight: "bold" }), foregroundStyle("#B88B2D")]}>{nextLabel}</Text>
          <Text modifiers={[font({ size: 20, weight: "bold" }), foregroundStyle(titleColor)]}>{props.nextPrayer}</Text>
        </VStack>
        <Spacer />
        <VStack spacing={2} alignment="trailing">
          <Text modifiers={[font({ size: timeSize, weight: "bold" })]}>{props.nextTime}</Text>
          {props.showCountdown === false ? null : timerInterval ? <Text modifiers={[font({ size: 10 })]} timerInterval={timerInterval} countsDown /> : <Text modifiers={[font({ size: 10 })]}>{props.countdown}</Text>}
        </VStack>
      </HStack>
      {props.showAllPrayers !== false ? <HStack spacing={8} alignment="center">
        <VStack spacing={1} alignment="center"><Text modifiers={[font({ size: 9, weight: "bold" })]}>{useArabicRows ? "الفجر" : "Fajr"}</Text><Text modifiers={[font({ size: 10 })]}>{props.fajr}</Text></VStack>
        <Spacer />
        <VStack spacing={1} alignment="center"><Text modifiers={[font({ size: 9, weight: "bold" })]}>{useArabicRows ? "الظهر" : "Dhuhr"}</Text><Text modifiers={[font({ size: 10 })]}>{props.dhuhr}</Text></VStack>
        <Spacer />
        <VStack spacing={1} alignment="center"><Text modifiers={[font({ size: 9, weight: "bold" })]}>{useArabicRows ? "العصر" : "Asr"}</Text><Text modifiers={[font({ size: 10 })]}>{props.asr}</Text></VStack>
        <Spacer />
        <VStack spacing={1} alignment="center"><Text modifiers={[font({ size: 9, weight: "bold" })]}>{useArabicRows ? "المغرب" : "Maghrib"}</Text><Text modifiers={[font({ size: 10 })]}>{props.maghrib}</Text></VStack>
        <Spacer />
        <VStack spacing={1} alignment="center"><Text modifiers={[font({ size: 9, weight: "bold" })]}>{useArabicRows ? "العشاء" : "Isha"}</Text><Text modifiers={[font({ size: 10 })]}>{props.isha}</Text></VStack>
      </HStack> : null}
      {props.showLocation !== false ? <Text modifiers={[font({ size: 9 })]}>{locationLabel}</Text> : null}
    </VStack>
  );
};

export default createWidget<HassounPrayerWidgetProps>("HassounPrayerWidget", HassounPrayerWidgetView);
