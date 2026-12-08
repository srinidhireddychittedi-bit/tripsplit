import { afterEach, describe, expect, it, vi } from "vitest";
import { parseSuggestions, suggestPlaces } from "./suggest";

// Shaped like LocationIQ's documented autocomplete reply.
const hyd = [
  { lat: "17.3606", lon: "78.4741", class: "place", display_place: "Hyderabad", display_name: "Hyderabad, Telangana, India", address: { name: "Hyderabad", state: "Telangana", country: "India" } },
  { lat: "25.396", lon: "68.3578", class: "place", display_place: "Hyderabad", display_name: "Hyderabad, Sindh, Pakistan", address: { name: "Hyderabad", state: "Sindh", country: "Pakistan" } },
  { lat: "28.69", lon: "77.15", class: "place", display_place: "Hyder Nagar", display_name: "Hyder Nagar, Delhi, India", address: { name: "Hyder Nagar", city: "Delhi", state: "Delhi", country: "India" } },
  { lat: "17.44", lon: "78.38", class: "shop", display_place: "Hyd Mart", display_name: "Hyd Mart, Hyderabad", address: {} },
  { lat: "17.3606", lon: "78.4741", class: "place", display_place: "Hyderabad", display_name: "Hyderabad, Telangana, India", address: { name: "Hyderabad", state: "Telangana", country: "India" } },
];

describe("parseSuggestions", () => {
  it("keeps places with city, state and country, drops shops and repeats", () => {
    expect(parseSuggestions(hyd)).toEqual([
      { name: "Hyderabad", region: "Telangana, India", lat: 17.3606, lon: 78.4741 },
      { name: "Hyderabad", region: "Sindh, Pakistan", lat: 25.396, lon: 68.3578 },
      { name: "Hyder Nagar", region: "Delhi, India", lat: 28.69, lon: 77.15 },
    ]);
  });
  it("ignores malformed replies", () => {
    expect(parseSuggestions({ error: "x" })).toEqual([]);
    expect(parseSuggestions([{ lat: "999", lon: "0", display_name: "x" }])).toEqual([]);
  });
});

describe("suggestPlaces", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("is off without a key and never calls out", async () => {
    vi.stubEnv("LOCATIONIQ_API_KEY", "");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await suggestPlaces("Hyd")).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends only the text, caches the answer and treats 404 as no matches", async () => {
    vi.stubEnv("LOCATIONIQ_API_KEY", "test-key");
    const fetch = vi.fn(async (url: string) =>
      url.includes("q=zzqx") ? new Response("[]", { status: 404 }) : Response.json(hyd),
    );
    vi.stubGlobal("fetch", fetch);
    expect((await suggestPlaces("Hydx"))?.[0].name).toBe("Hyderabad");
    await suggestPlaces("HYDX ");
    expect(fetch).toHaveBeenCalledTimes(1);
    const url = new URL(fetch.mock.calls[0][0]);
    expect([...url.searchParams.keys()].sort()).toEqual(["accept-language", "dedupe", "key", "limit", "q"]);
    expect(await suggestPlaces("zzqx")).toEqual([]);
  });

  it("returns null when the service fails, so the field falls back", async () => {
    vi.stubEnv("LOCATIONIQ_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 429 })));
    expect(await suggestPlaces("Delhix")).toBeNull();
  });
});
