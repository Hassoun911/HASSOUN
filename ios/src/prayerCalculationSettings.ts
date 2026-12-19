import AsyncStorage from "@react-native-async-storage/async-storage";

export type PrayerCalculationPreferences = {
  method: number;
  school: 0 | 1;
  highLatitude: 1 | 2 | 3;
  offsets: {
    fajr: number;
    dhuhr: number;
    asr: number;
    maghrib: number;
    isha: number;
  };
};

export const CALCULATION_PREFS_KEY = "hassoun:ios-prayer-calculation:v1";

export const DEFAULT_CALCULATION_PREFS: PrayerCalculationPreferences = {
  method: 3,
  school: 0,
  highLatitude: 3,
  offsets: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }
};

export const METHOD_OPTIONS = [
  { id: 2, name: "ISNA", note: "North America" },
  { id: 3, name: "Muslim World League", note: "International" },
  { id: 4, name: "Umm al-Qura, Makkah", note: "Saudi Arabia" },
  { id: 5, name: "Egyptian Authority", note: "Egypt / nearby regions" },
  { id: 1, name: "University of Karachi", note: "South Asia" },
  { id: 7, name: "Tehran", note: "Institute of Geophysics" },
  { id: 0, name: "Jafari", note: "Ithna-Ashari" },
] as const;

export const PRAYER_OFFSET_LIMIT = 15;

export function normalizePrayerCalculation(value: unknown): PrayerCalculationPreferences {
  const p = typeof value === "object" && value !== null ? value as Partial<PrayerCalculationPreferences> : {};
  const result: PrayerCalculationPreferences = {
    method: METHOD_OPTIONS.some(({ id }) => id === p.method) ? p.method! : DEFAULT_CALCULATION_PREFS.method,
    school: p.school === 1 ? 1 : 0,
    highLatitude: p.highLatitude === 1 || p.highLatitude === 2 ? p.highLatitude : 3,
    offsets: { ...DEFAULT_CALCULATION_PREFS.offsets }
  };
  for (const key of Object.keys(result.offsets) as Array<keyof typeof result.offsets>) {
    const candidate = p.offsets?.[key];
    if (typeof candidate === "number" && Number.isInteger(candidate)) {
      result.offsets[key] = Math.max(-PRAYER_OFFSET_LIMIT, Math.min(PRAYER_OFFSET_LIMIT, candidate));
    }
  }
  return result;
}

export async function loadPrayerCalculationPreferences(): Promise<PrayerCalculationPreferences | null> {
  try {
    const raw = await AsyncStorage.getItem(CALCULATION_PREFS_KEY);
    return raw ? normalizePrayerCalculation(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export async function savePrayerCalculationPreferences(value: PrayerCalculationPreferences | null) {
  if (value === null) return AsyncStorage.removeItem(CALCULATION_PREFS_KEY);
  await AsyncStorage.setItem(CALCULATION_PREFS_KEY, JSON.stringify(normalizePrayerCalculation(value)));
}
