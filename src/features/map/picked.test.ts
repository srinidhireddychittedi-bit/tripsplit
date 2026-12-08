import { describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));

describe("rememberPicked", () => {
  it("remembers only a place this server returned, never a made-up one", async () => {
    const { markServed, searchPlaces } = await import("./lookup");
    const { rememberPicked } = await import("./picked");
    const real = { name: "Jaipur", region: "Rajasthan, India", lat: 26.9155, lon: 75.819 };
    const fake = { ...real, lat: 0, lon: 0 };
    const fetch = vi.fn(async () => Response.json([]));
    vi.stubGlobal("fetch", fetch);

    const form = (place: object) => {
      const f = new FormData();
      f.set("name:place", JSON.stringify(place));
      return f;
    };
    rememberPicked(form(fake), "name", "Jaipur, Rajasthan");
    markServed([real]);
    rememberPicked(form(real), "name", "Jaipur, Rajasthan");
    expect(await searchPlaces("Jaipur, Rajasthan")).toEqual([real]);
    expect(fetch).not.toHaveBeenCalled();

    rememberPicked(form(fake), "name", "Fake Town");
    rememberPicked(new FormData(), "name", "Fake Town");
    await searchPlaces("Fake Town");
    expect(fetch).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
