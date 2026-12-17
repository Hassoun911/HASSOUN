import { Alert, Linking } from "react-native";
import type { MosqueRow } from "./NearbyMosquesPage";

export function directionsUrl(mosque: Pick<MosqueRow, "latitude" | "longitude">) {
  return `https://www.google.com/maps/dir/?api=1&destination=${mosque.latitude}%2C${mosque.longitude}&travelmode=driving`;
}

export async function openMosqueDirections(mosque: Pick<MosqueRow, "latitude" | "longitude">, locale: "en" | "ar") {
  try {
    await Linking.openURL(directionsUrl(mosque));
  } catch {
    Alert.alert(locale === "ar" ? "تعذّر فتح الخرائط" : "Couldn't open Maps");
  }
}

