import { describe, expect, it } from "vitest";
import { normalizePopup } from "../src/config/model";
import { popupFires } from "../src/ui/popupTrigger";

const NOW = 1_800_000_000;
const st = (entity_id: string, state: string, at = NOW, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes, last_changed: at, last_updated: at });

describe("popup trigger", () => {
  const bell = normalizePopup({ entity: "binary_sensor.bell" })!;
  it("fires when the entity turns to the state", () => {
    expect(popupFires(st("binary_sensor.bell", "off"), st("binary_sensor.bell", "on"), bell, NOW)).toBe(true);
    expect(popupFires(st("binary_sensor.bell", "on"), st("binary_sensor.bell", "off"), bell, NOW)).toBe(false);
  });
  it("stays quiet on the first state, a late report and unavailable", () => {
    expect(popupFires(undefined, st("binary_sensor.bell", "on"), bell, NOW)).toBe(false);
    expect(popupFires(st("binary_sensor.bell", "off"), st("binary_sensor.bell", "on", NOW - 600), bell, NOW)).toBe(false);
    expect(popupFires(st("binary_sensor.bell", "off"), st("binary_sensor.bell", "unavailable"), bell, NOW)).toBe(false);
  });
  it("fires on each new event, filtered by type", () => {
    const any = normalizePopup({ entity: "event.door" })!;
    const press = normalizePopup({ entity: "event.door", to: "single_press" })!;
    const before = st("event.door", "2026-12-12T10:00:00.000+00:00");
    const next = st("event.door", new Date(NOW * 1000).toISOString(), NOW, { event_type: "multi_press" });
    expect(any.to).toBe("");
    expect(popupFires(before, next, any, NOW)).toBe(true);
    expect(popupFires(before, next, press, NOW)).toBe(false);
  });
  it("ignores an old event shown again after unavailable", () => {
    const any = normalizePopup({ entity: "event.door" })!;
    const gone = st("event.door", "unavailable", NOW - 30);
    const back = st("event.door", new Date((NOW - 3 * 3600) * 1000).toISOString(), NOW);
    expect(popupFires(gone, back, any, NOW)).toBe(false);
  });
  it("does not ring again for the same event restored after unavailable", () => {
    const any = normalizePopup({ entity: "event.door" })!;
    const at = new Date((NOW - 30) * 1000).toISOString();
    expect(popupFires(st("event.door", "unavailable", NOW - 5), st("event.door", at, NOW), any, NOW, at)).toBe(false);
    expect(popupFires(st("event.door", "unavailable", NOW - 5), st("event.door", at, NOW), any, NOW)).toBe(true);
  });
  it("fires on each run of a script, even when it was never seen running", () => {
    const run = normalizePopup({ entity: "script.bell" })!;
    const before = st("script.bell", "off", NOW - 3600, { last_triggered: "2026-12-01T10:00:00+00:00" });
    const after = st("script.bell", "off", NOW - 3600, { last_triggered: new Date(NOW * 1000).toISOString() });
    expect(popupFires(before, after, run, NOW)).toBe(true);
    expect(popupFires(after, after, run, NOW)).toBe(false);
    expect(popupFires(before, after, run, NOW + 600)).toBe(false);
  });
  it("drops a popup without a valid entity", () => {
    expect(normalizePopup({ entity: "nope" })).toBeUndefined();
  });
});

import { applyNotifications } from "../src/ha/store";
import { isTemplate } from "../src/ha/template";
import { plainText } from "../src/ui/Notifications";

describe("notifications", () => {
  const n = (id: string, at: string) => ({ notification_id: id, message: id, created_at: at });
  it("takes a snapshot, adds newest first and removes", () => {
    let list = applyNotifications([], { type: "current", notifications: { a: n("a", "2026-12-01") } });
    list = applyNotifications(list, { type: "added", notifications: { b: n("b", "2026-12-02") } });
    expect(list.map(x => x.notification_id)).toEqual(["b", "a"]);
    list = applyNotifications(list, { type: "removed", notifications: { a: n("a", "") } });
    expect(list.map(x => x.notification_id)).toEqual(["b"]);
    expect(applyNotifications(list, { type: "current", notifications: {} })).toEqual([]);
  });
  it("reads markdown as plain text", () => {
    expect(plainText("**New** [device](/config/x) found")).toBe("New device found");
  });
  it("keeps underscores that are not emphasis", () => {
    expect(plainText("Check sensor.front_door and `binary_sensor.back_door`")).toBe("Check sensor.front_door and binary_sensor.back_door");
    expect(plainText("_new_ and __bold__ and *it*")).toBe("new and bold and it");
  });
});

describe("templates", () => {
  it("knows template code from plain text", () => {
    expect(isTemplate("{{ states('sun.sun') }}")).toBe(true);
    expect(isTemplate("{% if x %}a{% endif %}")).toBe(true);
    expect(isTemplate("plain {text}")).toBe(false);
  });
});
