import { describe, expect, it } from "vitest";
import { boardEntities, normalizeConfig, pickBoard, DEFAULT_SETTINGS } from "../src/config/model";

describe("normalizeConfig", () => {
  it("fills defaults and clamps values", () => {
    const c = normalizeConfig({
      boards: [{ name: "Desk", columns: 99, views: [{ sections: [{ tiles: [{ type: "light", entity: "light.a", size: { w: 9, h: 0 } }, {}] }] }] }],
      junk: true,
    });
    expect(c.version).toBe(1);
    const b = c.boards[0];
    expect(b.columns).toBe(8);
    expect(b.tileColumns).toBe(4);
    const [t1, t2] = b.views[0].sections[0].tiles;
    expect(t1).toMatchObject({ type: "light", entity: "light.a", size: { w: 8, h: 1 }, options: {} });
    expect(t2).toMatchObject({ type: "entity", size: { w: 2, h: 1 } });
    expect(t1.id).toMatch(/\w+/);
    expect("junk" in c).toBe(false);
  });

  it("derives stable ids and rejects malformed entity ids", () => {
    const input = { boards: [{ views: [{ sections: [{ tiles: [{ entity: "switch.tv,switch.gate" }, { entity: "light.ok" }] }] }] }] };
    const a = normalizeConfig(input);
    expect(a).toEqual(normalizeConfig(input));
    const [bad, ok] = a.boards[0].views[0].sections[0].tiles;
    expect(bad.entity).toBeUndefined();
    expect(ok.entity).toBe("light.ok");
    expect(ok.id).toBe("b0v0s0t1");
  });

  it("never generates an id a sibling already uses", () => {
    const c = normalizeConfig({ boards: [{ name: "A" }, { id: "b0", name: "B" }] });
    expect(c.boards.map(b => b.id)).toEqual(["b0_1", "b0"]);
    expect(pickBoard(c, "b0")!.name).toBe("B");
  });

  it("survives garbage", () => {
    expect(normalizeConfig(null)).toEqual({ version: 1, settings: DEFAULT_SETTINGS, boards: [] });
    expect(normalizeConfig({ boards: "x", settings: { theme: 3, volume: 900, variant: "dark" } })).toEqual({
      version: 1,
      settings: { ...DEFAULT_SETTINGS, volume: 100, variant: "dark" },
      boards: [],
    });
  });

  it("picks a board by name and lists its entities", () => {
    const c = normalizeConfig({
      boards: [
        { id: "a", name: "Left", views: [] },
        { id: "b", name: "Desk", views: [{ sections: [{ tiles: [{ entity: "z.b" }, { entity: "a.a" }, { entity: "z.b" }, {}] }] }] },
      ],
    });
    expect(pickBoard(c, " desk ")!.id).toBe("b");
    expect(pickBoard(c, "nope")!.id).toBe("a");
    expect(pickBoard(c, "")!.id).toBe("a");
    expect(boardEntities(pickBoard(c, "desk")!)).toEqual(["a.a", "z.b"]);
  });
});
