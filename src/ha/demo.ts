import { DEFAULT_SETTINGS, type Config } from "../config/model";
import type { ConnStatus, Connection, Unsubscribe } from "./connection";
import { domainOf, type HassEntity } from "./entities";

type Seed = [id: string, state: string, attrs: Record<string, unknown>, area: string];

const SEEDS: Seed[] = [
  ["light.living_ceiling", "on", { friendly_name: "Ceiling", brightness: 180, supported_color_modes: ["brightness"] }, "living"],
  ["light.living_lamp", "off", { friendly_name: "Floor lamp", supported_color_modes: ["hs"], hs_color: [30, 53], rgb_color: [255, 180, 120], effect_list: ["Candle", "Rainbow", "Breathe"] }, "living"],
  ["switch.tv", "on", { friendly_name: "TV" }, "living"],
  ["sensor.living_temperature", "21.4", { friendly_name: "Temperature", unit_of_measurement: "°C", device_class: "temperature" }, "living"],
  ["sensor.living_humidity", "46", { friendly_name: "Humidity", unit_of_measurement: "%", device_class: "humidity" }, "living"],
  ["light.kitchen", "off", { friendly_name: "Kitchen", supported_color_modes: ["onoff"] }, "kitchen"],
  ["switch.coffee", "off", { friendly_name: "Coffee machine" }, "kitchen"],
  ["sensor.kitchen_temperature", "22.8", { friendly_name: "Temperature", unit_of_measurement: "°C", device_class: "temperature" }, "kitchen"],
  ["light.office_desk", "on", { friendly_name: "Desk lamp", brightness: 120, supported_color_modes: ["color_temp"], color_temp_kelvin: 3200, min_color_temp_kelvin: 2200, max_color_temp_kelvin: 6500 }, "office"],
  ["input_boolean.focus", "off", { friendly_name: "Focus mode" }, "office"],
  ["sensor.office_power", "312", { friendly_name: "PC power", unit_of_measurement: "W", device_class: "power" }, "office"],
  ["sensor.office_co2", "780", { friendly_name: "CO₂", unit_of_measurement: "ppm", device_class: "co2" }, "office"],
];

const AREAS: Record<string, Record<string, string>> = {
  living: { en: "Living room", pl: "Salon" },
  kitchen: { en: "Kitchen", pl: "Kuchnia" },
  office: { en: "Office", pl: "Biuro" },
};

const STRINGS: Record<string, Record<string, string>> = {
  en: { on: "On", off: "Off" },
  pl: { on: "Włączone", off: "Wyłączone" },
};

/** A pretend Home Assistant: drifting sensors, working switches. For previews and first impressions. */
export class DemoConnection implements Connection {
  haVersion = "demo";
  private states = new Map<string, HassEntity>();
  private entitySubs = new Set<{ ids: string[] | null; cb: (e: any) => void }>();
  private statusCbs = new Set<(s: ConnStatus) => void>();
  private timer: ReturnType<typeof setInterval> | undefined;
  /** Demo boards edited in the wallpaper live here until it restarts. */
  private userData: unknown;
  private userDataSubs = new Set<(e: { value: unknown }) => void>();

  constructor(private readonly language: string) {
    const now = Date.now() / 1000;
    for (const [id, state, attributes] of SEEDS) {
      this.states.set(id, { entity_id: id, state, attributes, last_changed: now - 3600, last_updated: now - 60 });
    }
  }

  start() {
    for (const cb of this.statusCbs) cb("ready");
    this.timer = setInterval(() => this.drift(), 4000);
  }

  stop() {
    clearInterval(this.timer);
  }

  onStatus(cb: (s: ConnStatus) => void): Unsubscribe {
    this.statusCbs.add(cb);
    cb("connecting");
    return () => this.statusCbs.delete(cb);
  }

  subscribe<E>(msg: Record<string, unknown>, onEvent: (e: E) => void): Unsubscribe {
    if (msg.type === "frontend/subscribe_user_data") {
      const cb = onEvent as (e: { value: unknown }) => void;
      this.userDataSubs.add(cb);
      queueMicrotask(() => cb({ value: this.userValue() }));
      return () => this.userDataSubs.delete(cb);
    }
    if (msg.type !== "subscribe_entities") return () => {};
    const sub = { ids: (msg.entity_ids as string[] | undefined) ?? null, cb: onEvent as (e: any) => void };
    this.entitySubs.add(sub);
    const a: Record<string, unknown> = {};
    for (const e of this.states.values()) {
      if (sub.ids && !sub.ids.includes(e.entity_id)) continue;
      a[e.entity_id] = { s: e.state, a: e.attributes, lc: e.last_changed, ...(e.last_updated !== e.last_changed ? { lu: e.last_updated } : {}) };
    }
    queueMicrotask(() => sub.cb({ a }));
    return () => this.entitySubs.delete(sub);
  }

  async call<T>(msg: Record<string, unknown>): Promise<T> {
    const lang = AREAS.living[this.language] ? this.language : "en";
    switch (msg.type) {
      case "frontend/get_user_data":
        return { value: this.userValue() } as T;
      case "frontend/set_user_data":
        this.userData = structuredClone(msg.value);
        for (const cb of this.userDataSubs) queueMicrotask(() => cb({ value: this.userData }));
        return null as T;
      case "config/area_registry/list":
        return Object.entries(AREAS).map(([area_id, n]) => ({ area_id, name: n[lang] })) as T;
      case "config/device_registry/list":
      case "config/floor_registry/list":
        return [] as T;
      case "config/entity_registry/list_for_display":
        return { entities: SEEDS.map(([ei, , , ai]) => ({ ei, ai })) } as T;
      case "frontend/get_translations": {
        const resources: Record<string, string> = {};
        for (const d of ["light", "switch", "input_boolean"])
          for (const [k, v] of Object.entries(STRINGS[lang])) resources[`component.${d}.entity_component._.state.${k}`] = v;
        return { resources } as T;
      }
      case "get_states":
        return [...this.states.values()] as T;
      case "history/history_during_period":
        return this.history(msg.entity_ids as string[]) as T;
      case "call_service":
        this.service(msg.domain as string, msg.service as string, (msg.target as { entity_id: string }).entity_id, (msg.service_data ?? {}) as Record<string, unknown>);
        return null as T;
      default:
        return null as T;
    }
  }

  private userValue() {
    if (this.userData === undefined) this.userData = demoConfig(AREAS.living[this.language] ? this.language : "en");
    return this.userData;
  }

  private emit(id: string, plus: Record<string, unknown>) {
    for (const s of this.entitySubs) if (!s.ids || s.ids.includes(id)) s.cb({ c: { [id]: { "+": plus } } });
  }

  private set(id: string, state: string, attrs: Record<string, unknown> = {}) {
    const e = this.states.get(id);
    if (!e) return;
    const now = Date.now() / 1000;
    const changed = e.state !== state;
    this.states.set(id, { ...e, state, attributes: { ...e.attributes, ...attrs }, last_updated: now, last_changed: changed ? now : e.last_changed });
    this.emit(id, { s: state, a: attrs, ...(changed ? { lc: now } : { lu: now }) });
  }

  private service(domain: string, service: string, id: string, data: Record<string, unknown>) {
    const e = this.states.get(id);
    if (!e || domainOf(id) !== domain) return;
    const on = service === "toggle" ? e.state !== "on" : service === "turn_on";
    const attrs: Record<string, unknown> = {};
    if (domain === "light") {
      if (typeof data.brightness_pct === "number") attrs.brightness = Math.round((data.brightness_pct / 100) * 255);
      if (typeof data.color_temp_kelvin === "number") attrs.color_temp_kelvin = data.color_temp_kelvin;
      if (Array.isArray(data.hs_color)) {
        const [h, sat] = data.hs_color as number[];
        attrs.hs_color = [h, sat];
        attrs.rgb_color = hsToRgb(h, sat);
      }
      if (typeof data.effect === "string") attrs.effect = data.effect;
    }
    setTimeout(() => this.set(id, on ? "on" : "off", attrs), 60);
  }

  private drift() {
    for (const e of this.states.values()) {
      if (!e.entity_id.startsWith("sensor.")) continue;
      const v = parseFloat(e.state);
      const step = e.attributes.device_class === "power" ? 25 : e.attributes.device_class === "co2" ? 15 : 0.1;
      if (Math.random() < 0.35) this.set(e.entity_id, (v + (Math.random() - 0.5) * 2 * step).toFixed(step < 1 ? 1 : 0));
    }
  }

  private history(ids: string[]) {
    const out: Record<string, { s: string; lu: number }[]> = {};
    const now = Date.now() / 1000;
    for (const id of ids) {
      const e = this.states.get(id);
      const base = e ? parseFloat(e.state) : NaN;
      if (!Number.isFinite(base)) continue;
      out[id] = Array.from({ length: 48 }, (_, i) => ({
        s: (base * (1 + 0.06 * Math.sin(i / 5 + id.length))).toFixed(1),
        lu: now - (48 - i) * 1800,
      }));
    }
    return out;
  }
}

/** HA's hs_color (hue 0-360, saturation 0-100) at full value to RGB. */
function hsToRgb(h: number, s: number): number[] {
  const sat = s / 100;
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * (1 - sat * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return [f(5), f(3), f(1)];
}

function demoConfig(lang: string): Config {
  const pl = lang === "pl";
  const tile = (type: string, entity: string) => ({ id: entity, type, entity, size: { w: 2, h: 1 }, options: {} as Record<string, unknown> });
  const link = (id: string, target: string) => ({ id, type: "nav", size: { w: 2, h: 1 }, options: { target } as Record<string, unknown> });
  const section = (area: string, tiles: ReturnType<typeof tile>[]) => ({ id: area, title: AREAS[area][lang], span: 1, tiles });
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    boards: [
      {
        id: "demo",
        name: "Demo",
        columns: 0,
        tileColumns: 4,
        views: [
          {
            id: "home",
            name: pl ? "Dom" : "Home",
            sections: [
              section("living", [tile("light", "light.living_ceiling"), tile("light", "light.living_lamp"), tile("switch", "switch.tv"), tile("sensor", "sensor.living_temperature"), tile("sensor", "sensor.living_humidity")]),
              section("kitchen", [tile("light", "light.kitchen"), tile("switch", "switch.coffee"), tile("sensor", "sensor.kitchen_temperature")]),
              section("office", [tile("light", "light.office_desk"), tile("switch", "input_boolean.focus"), tile("sensor", "sensor.office_power"), tile("sensor", "sensor.office_co2")]),
              { id: "more", title: pl ? "Więcej" : "More", span: 1, tiles: [link("to-climate", "view:climate")] },
            ],
          },
          {
            id: "climate",
            name: pl ? "Klimat" : "Climate",
            sections: [
              {
                id: "climate-all",
                title: pl ? "Czujniki" : "Sensors",
                span: 2,
                tiles: ["sensor.living_temperature", "sensor.living_humidity", "sensor.kitchen_temperature", "sensor.office_co2"].map(e => ({ ...tile("sensor", e), id: `c-${e}` })),
              },
              { id: "back", span: 1, tiles: [link("to-home", "view:home")] },
            ],
          },
        ],
      },
    ],
  };
}
