import { describe, expect, it } from "vitest";
import { parsePlaces, preciseName } from "./places";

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
