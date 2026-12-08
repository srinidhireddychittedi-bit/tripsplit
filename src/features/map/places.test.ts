import { describe, expect, it } from "vitest";
import { parsePlaces, placeFor, preciseName } from "./places";

// Shaped like Nominatim's jsonv2 replies.
const aurangabad = [
  {
    name: "Chhatrapati Sambhajinagar",
    display_name: "Chhatrapati Sambhajinagar, Maharashtra, India",
    lat: "19.8772",
    lon: "75.3390",
    address: { state: "Maharashtra", country: "India" },
  },
  {
    name: "Aurangabad",
    display_name: "Aurangabad, Bihar, India",
    lat: "24.7520",
    lon: "84.3744",
    address: { state: "Bihar", country: "India" },
  },
  {
    name: "Aurangabad",
    display_name: "Aurangabad, Bihar, India",
    lat: "24.7000",
    lon: "84.3500",
    address: { state: "Bihar", country: "India" },
  },
];

describe("parsePlaces", () => {
  it("keeps every region of an ambiguous name, one match each", () => {
    const places = parsePlaces(aurangabad);
    expect(places.map((p) => p.region)).toEqual([
      "Maharashtra, India",
      "Bihar, India",
    ]);
    expect(places[1]).toMatchObject({
      name: "Aurangabad",
      lat: 24.752,
      lon: 84.3744,
    });
  });

  it("returns nothing for an unknown place or an unexpected reply", () => {
    expect(parsePlaces([])).toEqual([]);
    expect(parsePlaces({ error: "Unable to geocode" })).toEqual([]);
    expect(parsePlaces(null)).toEqual([]);
  });

  it("drops results with impossible coordinates instead of guessing", () => {
    const bad = [
      { ...aurangabad[0], lat: "123" },
      { ...aurangabad[1], lon: "not a number" },
    ];
    expect(parsePlaces(bad)).toEqual([]);
  });

  it("does not repeat a state that is the place itself", () => {
    const [delhi] = parsePlaces([
      {
        name: "Delhi",
        display_name: "Delhi, India",
        lat: "28.61",
        lon: "77.21",
        address: { state: "Delhi", country: "India" },
      },
    ]);
    expect(delhi.region).toBe("India");
  });
});

describe("preciseName", () => {
  it("names the place with its first region so a new lookup finds the same one", () => {
    const [, bihar] = parsePlaces(aurangabad);
    expect(preciseName(bihar)).toBe("Aurangabad, Bihar");
  });
});

describe("placeFor", () => {
  const found = parsePlaces(aurangabad);

  it("maps a stop only when the match carries its name", () => {
    expect(placeFor("Aurangabad", found)?.region).toBe("Bihar, India");
    expect(placeFor("  aurangabad ", found)?.region).toBe("Bihar, India");
  });

  it("uses the region typed after a comma to tell places apart", () => {
    expect(placeFor("Aurangabad, Bihar", found)?.lat).toBe(24.752);
    expect(
      placeFor("Chhatrapati Sambhajinagar, Maharashtra", found)?.region,
    ).toBe("Maharashtra, India");
    expect(placeFor("Aurangabad, Kerala", found)).toBeNull();
  });

  it("treats a name the lookup only half-matched as a custom place", () => {
    const cafe = parsePlaces([
      {
        name: "Auntie's House Tea Rooms",
        display_name: "Auntie's House Tea Rooms, Cornwall, United Kingdom",
        lat: "50.2",
        lon: "-5.1",
        category: "tourism",
        address: { state: "England", country: "United Kingdom" },
      },
    ]);
    expect(placeFor("Auntie's House", cafe)).toBeNull();
  });

  it("is a custom place when nothing was found or the lookup failed", () => {
    expect(placeFor("Auntie's House", [])).toBeNull();
    expect(placeFor("Auntie's House", null)).toBeNull();
  });

  it("matches names with accents or punctuation written differently", () => {
    const [bogota] = parsePlaces([
      {
        name: "Bogotá",
        display_name: "Bogotá, Colombia",
        lat: "4.71",
        lon: "-74.07",
        address: { country: "Colombia" },
      },
    ]);
    expect(placeFor("Bogota", [bogota])?.name).toBe("Bogotá");
  });
});

describe("parsePlaces and things that are not places", () => {
  it("skips shops, restaurants and houses that share a name", () => {
    const places = parsePlaces([
      {
        name: "Auntie's House",
        display_name: "Auntie's House, Leeds, United Kingdom",
        lat: "53.8",
        lon: "-1.5",
        category: "amenity",
        address: { country: "United Kingdom" },
      },
      {
        name: "Auntie's House",
        display_name: "Auntie's House, Ohio, United States",
        lat: "40.4",
        lon: "-82.9",
        category: "building",
        address: { state: "Ohio", country: "United States" },
      },
    ]);
    expect(places).toEqual([]);
  });

  it("keeps towns, landmarks and stations", () => {
    const town = {
      name: "Pushkar",
      display_name: "Pushkar, Rajasthan, India",
      lat: "26.49",
      lon: "74.55",
      category: "place",
      address: { state: "Rajasthan", country: "India" },
    };
    const station = {
      ...town,
      name: "Jaipur Junction",
      display_name: "Jaipur Junction, Rajasthan, India",
      lat: "26.92",
      lon: "75.79",
      category: "railway",
    };
    const fort = {
      ...town,
      name: "Amber Fort",
      display_name: "Amber Fort, Rajasthan, India",
      lat: "26.98",
      lon: "75.85",
      category: "historic",
    };
    for (const item of [town, station, fort]) {
      expect(parsePlaces([item]).map((p) => p.name)).toEqual([item.name]);
    }
  });
});
