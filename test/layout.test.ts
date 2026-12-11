import { describe, expect, it } from "vitest";
import { masonry, tileRows } from "../src/ui/layout";

describe("tileRows", () => {
  it("packs tiles in order like CSS grid", () => {
    expect(tileRows([{ w: 3, h: 1 }, { w: 3, h: 1 }, { w: 3, h: 1 }], 6)).toBe(2);
    expect(tileRows([{ w: 6, h: 3 }, { w: 6, h: 2 }], 6)).toBe(5);
    expect(tileRows([{ w: 3, h: 2 }, { w: 3, h: 1 }, { w: 3, h: 1 }], 6)).toBe(2);
  });
});

describe("masonry", () => {
  it("drops each section into the lowest column", () => {
    const p = masonry([{ span: 1, slots: 20 }, { span: 1, slots: 8 }, { span: 1, slots: 10 }, { span: 1, slots: 4 }], 3);
    expect(p.map(x => [x.col, x.row])).toEqual([[0, 0], [1, 0], [2, 0], [1, 8]]);
  });
  it("places wide sections where their columns are lowest", () => {
    const p = masonry([{ span: 1, slots: 10 }, { span: 2, slots: 4 }, { span: 1, slots: 3 }], 3);
    expect(p.map(x => [x.col, x.row])).toEqual([[0, 0], [1, 0], [1, 4]]);
  });
});
