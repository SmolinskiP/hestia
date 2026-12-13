import { describe, expect, it } from "vitest";
import { listOrder } from "../src/tiles/list";

describe("list order", () => {
  const rows = [{ v: 30 }, { v: NaN }, { v: 5 }, { v: 12 }];
  it("keeps the picked order without sorting", () => {
    expect(listOrder(rows, "none").map(r => r.v)).toEqual([30, NaN, 5, 12]);
  });
  it("sorts by value with non-numbers last", () => {
    expect(listOrder(rows, "asc").map(r => r.v)).toEqual([5, 12, 30, NaN]);
    expect(listOrder(rows, "desc").map(r => r.v)).toEqual([30, 12, 5, NaN]);
  });
});
