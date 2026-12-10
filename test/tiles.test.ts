import { describe, expect, it, vi } from "vitest";

const calls: unknown[][] = [];
vi.mock("../src/ha/store", () => ({
  callService: (...a: unknown[]) => {
    calls.push(a);
    return Promise.resolve();
  },
  entityRegistry: { value: [] },
  haStrings: { value: {} },
  connection: () => null,
  status: { value: "idle" },
  entity: () => ({ value: undefined }),
  haBase: { value: "http://ha.local:8123" },
  haUrl: (p: string) => (p.startsWith("data:") ? p : "http://ha.local:8123" + p),
}));

const { tileCtx } = await import("../src/tiles/registry");
const { sparklinePath } = await import("../src/tiles/sensor");
const { gaugeFraction } = await import("../src/tiles/gauge");
const { boardEntities, normalizeConfig } = await import("../src/config/model");

const tile = (type: string, entity: string) => ({ id: "x", type, entity, size: { w: 2, h: 1 }, options: {} });

describe("tile action allowlist", () => {
  it("allows declared services on the tile's own domain", async () => {
    await tileCtx(tile("light", "light.desk"), false).act("turn_on", { brightness_pct: 40 });
    expect(calls.at(-1)).toEqual(["light", "turn_on", "light.desk", { brightness_pct: 40 }]);
  });

  it("blocks other services, other domains and view-only mode", async () => {
    await expect(tileCtx(tile("light", "light.desk"), false).act("delete")).rejects.toThrow("not allowed");
    await expect(tileCtx(tile("light", "lock.front"), false).act("toggle")).rejects.toThrow("not allowed");
    await expect(tileCtx(tile("sensor", "sensor.t"), false).act("toggle")).rejects.toThrow("not allowed");
    await expect(tileCtx(tile("switch", "switch.a"), true).act("toggle")).rejects.toThrow("read-only");
  });
});

describe("sparklinePath", () => {
  it("scales points into the box and extends to now", () => {
    const now = 86400;
    const d = sparklinePath([[0, 10], [43200, 20]], now);
    expect(d).toBe("M0.0,30.0L50.0,0.0L100.0,0.0");
    expect(sparklinePath([[0, 1]], now)).toBe("");
  });
});

describe("button actions", () => {
  it("allows only the services listed for the entity's domain", async () => {
    await tileCtx(tile("button", "vacuum.robot"), false).act("return_to_base");
    expect(calls.at(-1)).toEqual(["vacuum", "return_to_base", "vacuum.robot", undefined]);
    await expect(tileCtx(tile("button", "vacuum.robot"), false).act("press")).rejects.toThrow("not allowed");
    await expect(tileCtx(tile("button", "lock.front"), false).act("unlock")).rejects.toThrow("not allowed");
    await expect(tileCtx(tile("button", "alarm_control_panel.home"), false).act("alarm_disarm")).rejects.toThrow("not allowed");
  });
});

describe("gauge", () => {
  it("fills between min and max and clamps", () => {
    expect(gaugeFraction(150, 0, 300)).toBe(0.5);
    expect(gaugeFraction(-5, 0, 100)).toBe(0);
    expect(gaugeFraction(500, 0, 100)).toBe(1);
    expect(gaugeFraction(NaN, 0, 100)).toBe(0);
    expect(gaugeFraction(5, 10, 10)).toBe(0);
  });
});

describe("board entities", () => {
  it("includes chart series besides the tile's own entity", () => {
    const c = normalizeConfig({ boards: [{ views: [{ sections: [{ tiles: [{ type: "chart", entity: "sensor.a", options: { entities: ["sensor.b", "bad id", 4] } }] }] }] }] });
    expect(boardEntities(c.boards[0])).toEqual(["sensor.a", "sensor.b"]);
  });
});
