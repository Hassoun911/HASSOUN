export type NearbyMosque = { id: string; latitude: number; longitude: number; name: string; distance: number; city?: string };
export type NearbyMosquesState = { status: "loading" | "location" | "error" } | { status: "ready"; rows: NearbyMosque[]; source?: "windsor" | "live" };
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

/* Pinned Windsor locations match the published Hassoun Android directory. */
const WINDSOR_PINS = [
  {id:"al-hijra",name:"Al-Hijra Academy - Masjid And Islamic School",city:"Tecumseh, Ontario",latitude:42.22755,longitude:-82.9964},
  {id:"windsor-mosque",name:"Windsor Mosque",city:"Windsor, Ontario",latitude:42.27742,longitude:-83.03205},
  {id:"wia-centre",name:"Windsor Islamic Association Centre",city:"Windsor, Ontario",latitude:42.27438,longitude:-83.03135},
  {id:"noor-ul-islam",name:"Masjid Noor-ul-Islam",city:"Windsor, Ontario",latitude:42.32117,longitude:-83.01546},
] as const;
export function savedWindsorDirectory() { return WINDSOR_PINS; }
export function lookupDistance(lat1:number,lon1:number,lat2:number,lon2:number) {
  const r = Math.PI / 180;
  const a = Math.sin((lat2-lat1)*r/2)**2 + Math.cos(lat1*r)*Math.cos(lat2*r)*Math.sin((lon2-lon1)*r/2)**2;
  return 6371*2*Math.asin(Math.sqrt(Math.min(1,a)));
}
export function savedMosquesNear(lat:number,lon:number):NearbyMosque[] {
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lookupDistance(lat,lon,42.3149,-83.0364)>35)return [];
  return WINDSOR_PINS.map(row=>({...row,distance:lookupDistance(lat,lon,row.latitude,row.longitude)})).filter(row=>row.distance<=15).sort((a,b)=>a.distance-b.distance);
}
