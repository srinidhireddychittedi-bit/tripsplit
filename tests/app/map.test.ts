import { afterEach, describe, expect, it, vi } from "vitest";
import { routeCenter, routeZoom, seeded, type LonLat } from "@/features/map/geometry";
import { searchPlaces } from "@/features/map/lookup";
import { parsePlaces, preciseName } from "@/features/map/places";

const match = (state: string, lat: string, lon: string, name = "Udaipur") => ({
  name,
  display_name: `${name}, ${state}, India`,
  lat,
  lon,
  address: { state, country: "India" },
});

vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));

describe("reading place matches", () => {
  it("keeps one match per region, best first, and drops broken ones", () => {
    const places = parsePlaces([
      match("Rajasthan", "24.57", "73.68"),
      match("Rajasthan", "24.45", "73.40"),
      match("Tripura", "23.54", "91.49"),
      match("Nowhere", "not a number", "0"),
      "junk",
    ]);
    expect(places.map((p) => p.region)).toEqual(["Rajasthan, India", "Tripura, India"]);
    expect(places[0].lat).toBe(24.57);
    expect(preciseName(places[1])).toBe("Udaipur, Tripura");
  });

  it("returns nothing for an unexpected reply", () => {
    expect(parsePlaces({ error: "blocked" })).toEqual([]);
  });

  it("does not repeat a state as its own region", () => {
    expect(parsePlaces([match("Goa", "15.3", "74.08", "Goa")])[0].region).toBe("India");
  });
});

describe("asking the lookup service", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends only the name, caches answers and retries failures", async () => {
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(new Response(JSON.stringify([match("Rajasthan", "24.5", "73.6")])));
    vi.stubGlobal("fetch", fetch);

    expect(await searchPlaces("Udaipur")).toBeNull();
    expect((await searchPlaces("Udaipur"))?.[0].name).toBe("Udaipur");
    await searchPlaces("  udaipur ");
    expect(fetch).toHaveBeenCalledTimes(2);
    const url = new URL(fetch.mock.calls[1][0]);
    expect(url.searchParams.get("q")).toBe("udaipur");
  }, 10_000);
});

describe("framing the route", () => {
  const delhi: LonLat = [77.22, 28.63];
  const udaipur: LonLat = [73.69, 24.58];

  it("centres between the stops, also across the date line", () => {
    const [lon, lat] = routeCenter([delhi, udaipur]);
    expect(lon).toBeCloseTo(75.4, 0);
    expect(lat).toBeCloseTo(26.6, 0);
    expect(Math.abs(routeCenter([[179, 0], [-179, 0]])[0])).toBeCloseTo(180);
  });

  it("zooms in for a short trip and not for a world tour", () => {
    expect(routeZoom([delhi, udaipur], routeCenter([delhi, udaipur]))).toBeGreaterThan(7);
    const far: LonLat[] = [delhi, [-74, 40.7]];
    expect(routeZoom(far, routeCenter(far))).toBe(1);
  });
});

it("scatters scenery the same way for the same trip", () => {
  const first = seeded("Delhi|Udaipur");
  const again = seeded("Delhi|Udaipur");
  const values = [first(), first(), first()];
  expect([again(), again(), again()]).toEqual(values);
  expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
  expect(seeded("Goa")()).not.toBe(values[0]);
});
