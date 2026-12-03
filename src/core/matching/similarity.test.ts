import { describe, expect, it } from "vitest";
import { jaroWinkler, levenshteinSimilarity } from "./similarity";

describe("jaroWinkler", () => {
  it("matches reference values", () => {
    expect(jaroWinkler("martha", "marhta")).toBeCloseTo(0.9611, 3);
    expect(jaroWinkler("dixon", "dicksonx")).toBeCloseTo(0.8133, 3);
  });
  it("handles identical and empty strings", () => {
    expect(jaroWinkler("abc", "abc")).toBe(1);
    expect(jaroWinkler("", "")).toBe(1);
    expect(jaroWinkler("abc", "")).toBe(0);
    expect(jaroWinkler("abc", "xyz")).toBe(0);
  });
  it("treats ? as a wildcard", () => {
    expect(jaroWinkler("ndi?ye", "ndiaye")).toBe(1);
  });
});

describe("levenshteinSimilarity", () => {
  it("is 1 - distance / longest length", () => {
    expect(levenshteinSimilarity("kitten", "sitting")).toBeCloseTo(1 - 3 / 7);
    expect(levenshteinSimilarity("", "")).toBe(1);
    expect(levenshteinSimilarity("abc", "")).toBe(0);
  });
  it("treats ? as a wildcard", () => {
    expect(levenshteinSimilarity("li?n221", "lion221")).toBe(1);
    expect(levenshteinSimilarity("li?n221", "lion221", false)).toBeCloseTo(6 / 7);
  });
});
