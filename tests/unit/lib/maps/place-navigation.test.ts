import { describe, expect, it } from "vitest";

import {
  filterPlacesByTitle,
  formatPlaceNumber,
  getAdjacentPlaceId,
} from "@/lib/maps/place-navigation";

describe("getAdjacentPlaceId", () => {
  const ids = ["a", "b", "c"];

  it("moves forward and backward", () => {
    expect(getAdjacentPlaceId(ids, "b", 1)).toBe("c");
    expect(getAdjacentPlaceId(ids, "b", -1)).toBe("a");
  });

  it("wraps around at both ends", () => {
    expect(getAdjacentPlaceId(ids, "c", 1)).toBe("a");
    expect(getAdjacentPlaceId(ids, "a", -1)).toBe("c");
  });

  it("starts from the first place when the current one is unknown", () => {
    expect(getAdjacentPlaceId(ids, "missing", 1)).toBe("b");
  });

  it("returns null without places", () => {
    expect(getAdjacentPlaceId([], "a", 1)).toBeNull();
  });
});

describe("formatPlaceNumber", () => {
  it("pads to at least two digits", () => {
    expect(formatPlaceNumber(3, 8)).toBe("03");
  });

  it("pads to the width of the total", () => {
    expect(formatPlaceNumber(7, 101)).toBe("007");
  });
});

describe("filterPlacesByTitle", () => {
  const places = [{ title: "Città Aperta" }, { title: "Orto Le Radici" }];

  it("keeps every place for an empty query", () => {
    expect(filterPlacesByTitle(places, "  ")).toEqual(places);
  });

  it("matches ignoring case and accents", () => {
    expect(filterPlacesByTitle(places, "CITTA")).toEqual([{ title: "Città Aperta" }]);
  });

  it("returns no places when nothing matches", () => {
    expect(filterPlacesByTitle(places, "biblioteca")).toEqual([]);
  });
});
