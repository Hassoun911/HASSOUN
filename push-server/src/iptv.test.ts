import { describe, it, expect } from "vitest";
import { handleIptv, location, assets, downloads, assetMetadata } from "./iptv";
const cf = {city:"Windsor",region:"Ontario",country:"CA",timezone:"America/Toronto",latitude:"42.3149",longitude:"-83.0364"};
describe("IPTV API", () => {
  it("returns rounded coordinates without IP or shared caching", async () => {
    const response = location({...cf,ip:"192.0.2.1"});
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ok:true,city:"Windsor",region:"Ontario",country:"CA",timezone:"America/Toronto",latitude:42.31,longitude:-83.04,source:"network-approximate"});
  });
  it.each([undefined,{}, {...cf,latitude:" "},{...cf,longitude:"181"},{...cf,timezone:"Invalid/Zone"},{...cf,country:"XX"},{...cf,city:""}])("fails closed for invalid metadata", async (input) => {
    const response = location(input);
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ok:false,fallback:"manual"});
  });
  it("accepts zero and numeric coordinates", async () => {
    expect(await location({...cf,latitude:0,longitude:"0"}).json()).toMatchObject({latitude:0,longitude:0});
  });
  it("ignores spoofed request headers and query parameters", () => {
    expect(handleIptv(new Request("https://example.com/iptv/location?latitude=42&longitude=-83",{headers:{"CF-IPCity":"Windsor","X-Forwarded-For":"192.0.2.1"}})).status).toBe(503);
  });
  it("provides pinned asset and official store links with prayer sequence", async () => {
    const response = handleIptv(new Request("https://example.com/iptv/config"));
    expect(await response.json()).toMatchObject({ok:true,version:1,assets,assetMetadata,downloads,playback:{fajr:["fajr"],isha:["adhan","dua"]}});
    for (const value of Object.values(assets)) expect(value).toMatch(/^https:\/\/raw\.githubusercontent\.com\/Hassoun911\/HASSOUN\/[a-f0-9]{40}\//);
  });
  it("includes integrity metadata for every asset", () => {
    expect(Object.keys(assetMetadata).sort()).toEqual(Object.keys(assets).sort());
    for (const [key, meta] of Object.entries(assetMetadata)) {
      expect(meta.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(meta.sizeBytes).toBeGreaterThan(0);
      expect(meta.mimeType).toBe(key === "logo" ? "image/png" : "audio/mpeg");
    }
  });
  it("rejects unknown routes and writes", () => {
    expect(handleIptv(new Request("https://example.com/iptv/unknown")).status).toBe(404);
    expect(handleIptv(new Request("https://example.com/iptv/config",{method:"POST"})).status).toBe(405);
  });
});
