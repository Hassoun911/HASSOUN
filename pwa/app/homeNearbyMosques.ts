export type NearbyMosque = { id: string; latitude: number; longitude: number; name: string; distance: number; city?: string };
export type NearbyMosquesState = { status: "loading" | "location" | "error" } | { status: "ready"; rows: NearbyMosque[] };
export const nearbyMosquesEvent = "hassoun:home-nearby-mosques";
export const requestNearbyMosquesEvent = "hassoun:home-request-nearby-mosques";
let state: NearbyMosquesState = { status: "loading" };

export function publishNearbyMosques(next: NearbyMosquesState) {
  state = next;
  window.dispatchEvent(new Event(nearbyMosquesEvent));
}

export function readNearbyMosques() {
  return state;
}

export function directionsUrl(mosque: Pick<NearbyMosque, "latitude" | "longitude">) {
  const params = new URLSearchParams({ api: "1", destination: `${mosque.latitude},${mosque.longitude}`, travelmode: "driving" });
  return `https://www.google.com/maps/dir/?${params}`;
}
