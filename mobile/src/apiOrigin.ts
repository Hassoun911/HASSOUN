import Constants from "expo-constants";
import { resolveApiOrigin } from "./apiOriginConfig";

export function hassounApiUrl(): string {
  return resolveApiOrigin(Constants.expoConfig?.extra?.pushApiUrl);
}
