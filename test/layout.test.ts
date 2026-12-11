import { describe, expect, it } from "vitest";
import { balancedTracks } from "../src/ui/layout";

describe("balancedTracks", () => {
  it("spreads equal sections over even rows", () => {
    expect(balancedTracks(Array(8).fill(1), 5)).toBe(4);
    expect(balancedTracks(Array(7).fill(1), 4)).toBe(4);
  });
  it("keeps all columns when one row is enough", () => {
    expect(balancedTracks([1, 1, 1], 5)).toBe(5);
    expect(balancedTracks(Array(9).fill(1), 10)).toBe(10);
  });
  it("never adds a row for mixed spans", () => {
    expect(balancedTracks([2, 3, 2], 5)).toBe(5);
  });
  it("keeps a span that fits", () => {
    expect(balancedTracks([4, 1, 1], 5)).toBe(4);
  });
});
