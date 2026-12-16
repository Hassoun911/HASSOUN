export const LEGACY_HASSOUN_API_ORIGIN = "https://wopt-prayer-push.wopt-windsor.workers.dev";

export function resolveConfiguredApiOrigin(value) {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && url.hostname && /^\/*$/.test(url.pathname) &&
      !url.username && !url.password && !url.href.includes("?") && !url.href.includes("#")
      ? url.origin : "";
  } catch {
    return "";
  }
}

// Next.js inlines NEXT_PUBLIC_* during the build. No runtime probing or
// fall-through on request failure: retrying writes can create duplicates.
export const configuredHassounApiOrigin = resolveConfiguredApiOrigin(process.env.NEXT_PUBLIC_PUSH_API_URL);
export const hassounApiOrigin = configuredHassounApiOrigin || LEGACY_HASSOUN_API_ORIGIN;
