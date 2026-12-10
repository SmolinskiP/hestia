import { describe, expect, it } from "vitest";
import { applyEntitiesEvent, type HassEntity } from "../src/ha/entities";

describe("applyEntitiesEvent", () => {
  it("adds, changes and removes entities", () => {
    const map = new Map<string, HassEntity>();
    applyEntitiesEvent(map, {
      a: {
        "light.desk": { s: "off", a: { friendly_name: "Desk", brightness: null }, lc: 100 },
        "sensor.t": { s: "21.5", a: { unit_of_measurement: "°C" }, lc: 50, lu: 90 },
      },
    });
    expect(map.get("light.desk")).toMatchObject({ state: "off", last_changed: 100, last_updated: 100 });
    expect(map.get("sensor.t")).toMatchObject({ last_changed: 50, last_updated: 90 });

    const before = map.get("light.desk");
    const touched = applyEntitiesEvent(map, {
      c: { "light.desk": { "+": { s: "on", a: { brightness: 128 }, lc: 120 } } },
    });
    expect(touched).toEqual(["light.desk"]);
    const after = map.get("light.desk")!;
    expect(after).not.toBe(before);
    expect(after).toMatchObject({ state: "on", last_changed: 120, last_updated: 120 });
    expect(after.attributes).toEqual({ friendly_name: "Desk", brightness: 128 });
    expect(before!.state).toBe("off");

    applyEntitiesEvent(map, { c: { "light.desk": { "+": { a: { brightness: 200 }, lu: 130 } } } });
    expect(map.get("light.desk")).toMatchObject({ last_changed: 120, last_updated: 130 });

    applyEntitiesEvent(map, { c: { "light.desk": { "-": { a: ["brightness"] } } } });
    expect(map.get("light.desk")!.attributes).toEqual({ friendly_name: "Desk" });

    expect(applyEntitiesEvent(map, { r: ["sensor.t", "sensor.missing"] })).toEqual(["sensor.t"]);
    expect(map.has("sensor.t")).toBe(false);
  });

  it("ignores changes for unknown entities", () => {
    const map = new Map<string, HassEntity>();
    expect(applyEntitiesEvent(map, { c: { "light.x": { "+": { s: "on" } } } })).toEqual([]);
  });
});
