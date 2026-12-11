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
const { gaugeFraction, gaugeUnit } = await import("../src/tiles/gauge");
const { numericState } = await import("../src/tiles/common");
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
    expect(d).toBe("M0.0,30.0L50.0,30.0L50.0,0.0L100.0,0.0");
    expect(sparklinePath([], now)).toBe("");
    expect(sparklinePath([[now - 10, 1]], now)).toMatch(/^M[\d.]+,[\d.]+L100\.0,/);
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

  it("shows seconds as hours unless asked for the raw unit", () => {
    expect(gaugeUnit("s", "auto")).toEqual({ factor: 1 / 3600, unit: "h" });
    expect(gaugeUnit("s", "raw")).toEqual({ factor: 1, unit: "s" });
    expect(gaugeUnit("%", "auto")).toEqual({ factor: 1, unit: "%" });
    expect(gaugeUnit("s", undefined)).toEqual({ factor: 1, unit: "s" });
  });

  it("does not read dates as numbers", () => {
    expect(numericState("2026-12-10T17:55:33+00:00")).toBeNaN();
    expect(numericState("21.4")).toBe(21.4);
    expect(numericState("")).toBeNaN();
  });
});

describe("board entities", () => {
  it("includes chart series besides the tile's own entity", () => {
    const c = normalizeConfig({ boards: [{ views: [{ sections: [{ tiles: [{ type: "chart", entity: "sensor.a", options: { entities: ["sensor.b", "bad id", 4] } }] }] }] }] });
    expect(boardEntities(c.boards[0])).toEqual(["sensor.a", "sensor.b"]);
  });
});

describe("button feature gating", async () => {
  const { buttonServices } = await import("../src/tiles/button");
  const ent = (id: string, attributes: Record<string, unknown>) => ({ entity_id: id, state: "x", attributes, last_changed: 0, last_updated: 0 });
  it("drops services the entity does not support and refuses gates", () => {
    expect(buttonServices(ent("media_player.tv", { supported_features: 16385 }), ["media_play_pause", "media_next_track"])).toEqual(["media_play_pause"]);
    expect(buttonServices(ent("media_player.tv", { supported_features: 1 }), ["media_play_pause"])).toEqual([]);
    expect(buttonServices(ent("media_player.cast", { supported_features: 4 }), ["volume_up", "volume_down"])).toEqual(["volume_up", "volume_down"]);
    expect(buttonServices(ent("cover.gate", { device_class: "gate", supported_features: 3 }), ["open_cover", "close_cover"])).toEqual([]);
    expect(buttonServices(ent("cover.blind", { device_class: "blind", supported_features: 3 }), ["open_cover", "stop_cover"])).toEqual(["open_cover"]);
  });
});

describe("chart area", async () => {
  const { areaPath, range } = await import("../src/ha/history");
  it("closes each segment on its own and reports no bounds without numbers", () => {
    expect(areaPath("M0,10L5,10M8,4L10,4", 20)).toBe("M0,10L5,10L5,20L0,20ZM8,4L10,4L10,20L8,20Z");
    expect(range([[1, NaN]]).every(Number.isFinite)).toBe(false);
  });
});

describe("calendar", async () => {
  const { parseWhen, toEvents, onDay } = await import("../src/ha/calendar");
  it("reads all-day dates as local days and sorts all-day first", () => {
    expect(parseWhen("2026-12-11")).toEqual({ date: new Date(2026, 11, 11), allDay: true });
    const ev = toEvents(["calendar.a"], { "calendar.a": { events: [
      { start: "2026-12-11T18:00:00+01:00", end: "2026-12-11T19:00:00+01:00", summary: "B" },
      { start: "2026-12-11", end: "2026-12-12", summary: "A" },
      { start: "bad", end: "bad", summary: "X" },
    ] } });
    expect(ev.map(e => e.summary)).toEqual(["A", "B"]);
  });
  it("places events on the days they cover, with an exclusive end", () => {
    const [allDay] = toEvents(["c"], { c: { events: [{ start: "2026-12-11", end: "2026-12-13" }] } });
    expect(onDay(allDay, new Date(2026, 11, 11))).toBe(true);
    expect(onDay(allDay, new Date(2026, 11, 12))).toBe(true);
    expect(onDay(allDay, new Date(2026, 11, 13))).toBe(false);
  });
});
