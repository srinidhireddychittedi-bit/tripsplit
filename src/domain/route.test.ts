import { describe, expect, it } from "vitest";
import {
  insertStop,
  moveStop,
  reconcileInsertion,
  reconcileSegments,
  removeStop,
} from "./route";

const route = ["delhi", "jaipur", "pushkar", "udaipur"];
const segments = [
  { fromStopId: "delhi", toStopId: "jaipur", mode: "train" },
  { fromStopId: "jaipur", toStopId: "pushkar", mode: "car_cab" },
  { fromStopId: "pushkar", toStopId: "udaipur", mode: "bus" },
];

describe("route changes", () => {
  it("inserting a stop replaces only the journey it interrupts", () => {
    const next = insertStop(route, "ajmer", 2);
    expect(next).toEqual(["delhi", "jaipur", "ajmer", "pushkar", "udaipur"]);
    const change = reconcileSegments(next, segments);
    expect(change.keep.map((s) => s.mode)).toEqual(["train", "bus"]);
    expect(change.remove.map((s) => s.mode)).toEqual(["car_cab"]);
    expect(change.add).toEqual([
      { fromStopId: "jaipur", toStopId: "ajmer" },
      { fromStopId: "ajmer", toStopId: "pushkar" },
    ]);
  });

  it("gives both halves of a split journey its travel mode", () => {
    const change = reconcileInsertion(insertStop(route, "ajmer", 2), segments, "ajmer");
    expect(change.add.map((s) => s.mode)).toEqual(["car_cab", "car_cab"]);
    expect(change.keep.map((s) => s.mode)).toEqual(["train", "bus"]);
  });

  it("has no mode to give a new origin or destination", () => {
    for (const index of [0, route.length]) {
      const change = reconcileInsertion(insertStop(route, "agra", index), segments, "agra");
      expect(change.add.map((s) => s.mode)).toEqual([null]);
      expect(change.keep).toEqual(segments);
    }
  });

  it("removing a stop joins its neighbours", () => {
    const change = reconcileSegments(removeStop(route, "jaipur"), segments);
    expect(change.add).toEqual([{ fromStopId: "delhi", toStopId: "pushkar" }]);
    expect(change.keep.map((s) => s.mode)).toEqual(["bus"]);
  });

  it("treats a reversed pair as a new journey", () => {
    const change = reconcileSegments(moveStop(route, "pushkar", 1), segments);
    expect(change.keep).toEqual([]);
    expect(change.add).toHaveLength(3);
  });

  it("always ends with one segment per consecutive pair", () => {
    for (const stop of route) {
      for (let index = 0; index < route.length; index++) {
        const next = moveStop(route, stop, index);
        const { keep, add } = reconcileSegments(next, segments);
        const pairs = [...keep, ...add].map((s) => `${s.fromStopId}>${s.toStopId}`).sort();
        expect(pairs).toEqual(next.slice(1).map((to, i) => `${next[i]}>${to}`).sort());
      }
    }
  });

  it("protects the route from invalid edits", () => {
    expect(() => removeStop(["a", "b"], "a")).toThrow();
    expect(() => removeStop(route, "goa")).toThrow();
    expect(() => insertStop(route, "delhi", 1)).toThrow();
    expect(() => insertStop(route, "goa", 9)).toThrow();
    expect(() => moveStop(route, "delhi", 4)).toThrow();
  });
});
