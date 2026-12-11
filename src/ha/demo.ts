import { DEFAULT_SETTINGS, type Config } from "../config/model";
import type { ConnStatus, Connection, Unsubscribe } from "./connection";
import { domainOf, type HassEntity } from "./entities";

type Seed = [id: string, state: string, attrs: Record<string, unknown>, area: string];

/** A made-up flat for the demo vacuum's map. */
const MAP_SVG = (() => {
  const rooms: [string, string][] = [
    ["M40 40h120v100H40z", "#8f6bb3"],
    ["M40 140h120v110H40z", "#3fa58f"],
    ["M160 70h70v110h-70z", "#d4b54a"],
    ["M190 20h40v50h-40z", "#d4b54a"],
    ["M230 90h130v60H230z", "#47b0a0"],
    ["M230 150h130v100H230z", "#4c87b8"],
    ["M160 180h70v50h-70z", "#4c87b8"],
  ];
  const walls = rooms.map(([d, c]) => `<path d="${d}" fill="${c}" stroke="#20201c" stroke-width="3"/>`).join("");
  const trail = `<path d="M262 200c30-20 60 10 70-25s-50-10-60-35 50-20 80-15" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".75"/>`;
  const robot = `<circle cx="262" cy="200" r="11" fill="#f3f3f3" stroke="#20201c" stroke-width="3"/><circle cx="262" cy="200" r="4" fill="#20201c"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 270">${walls}${trail}${robot}</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
})();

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
  ["weather.home", "partlycloudy", { friendly_name: "Home", temperature: 6.4, temperature_unit: "°C", humidity: 78, wind_speed: 14, wind_speed_unit: "km/h", cloud_coverage: 45, supported_features: 3 }, "living"],
  ["sun.sun", "above_horizon", { friendly_name: "Sun", elevation: 18, azimuth: 160 }, "living"],
  ["calendar.home", "off", { friendly_name: "Home", supported_features: 3 }, "office"],
  ["calendar.birthdays", "off", { friendly_name: "Birthdays", supported_features: 3 }, "office"],
  ["vacuum.robot", "docked", { friendly_name: "Robot", battery_level: 100, fan_speed: "max", status: "Charging", cleaned_area: 32, cleaning_time: 41 }, "living"],
  ["sensor.robot_main_brush", "127", { friendly_name: "Main brush", unit_of_measurement: "h" }, "living"],
  ["sensor.robot_side_brush", "27", { friendly_name: "Side brush", unit_of_measurement: "h" }, "living"],
  ["sensor.robot_filter", "0", { friendly_name: "Filter", unit_of_measurement: "h" }, "living"],
  ["image.robot_map", "2026-12-10T18:55:00+00:00", { friendly_name: "Map", entity_picture: MAP_SVG }, "living"],
  ["cover.living_blind", "open", { friendly_name: "Blind", current_position: 60, device_class: "shade", supported_features: 15 }, "living"],
  ["cover.bedroom_blind", "closed", { friendly_name: "Bedroom blind", current_position: 0, device_class: "shade", supported_features: 15 }, "living"],
  ["media_player.kitchen_speaker", "playing", { friendly_name: "Kitchen speaker", media_title: "Weightless Signal", media_artist: "Demo Artist", media_album_name: "Preview", volume_level: 0.35, is_volume_muted: false, source: "Radio", source_list: ["Radio", "Spotify", "AUX"], supported_features: 152509 | 2048 }, "kitchen"],
  ["input_select.house_mode", "Home", { friendly_name: "House mode", options: ["Home", "Away", "Night", "Cleaning"] }, "living"],
  ["input_number.alarm_volume", "40", { friendly_name: "Alarm volume", min: 0, max: 100, step: 5, unit_of_measurement: "%" }, "office"],
  ["todo.shopping", "3", { friendly_name: "Shopping list", supported_features: 15 }, "kitchen"],
  ["sensor.savings_broker", "3388", { friendly_name: "Broker", unit_of_measurement: "PLN" }, "office"],
  ["sensor.savings_pension", "4048", { friendly_name: "Pension", unit_of_measurement: "PLN" }, "office"],
  ["sensor.savings_crypto", "1520", { friendly_name: "Crypto", unit_of_measurement: "PLN" }, "office"],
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
  private todo = [
    { uid: "1", summary: "Milk", status: "needs_action" },
    { uid: "2", summary: "Coffee beans", status: "needs_action" },
    { uid: "3", summary: "Bread", status: "needs_action" },
    { uid: "4", summary: "Batteries (AA)", status: "completed" },
  ];
  private todoSubs = new Set<(e: { items: unknown[] }) => void>();

  constructor(private readonly language: string) {
    const now = Date.now() / 1000;
    for (const [id, state, attributes] of SEEDS) {
      this.states.set(id, { entity_id: id, state, attributes, last_changed: now - 3600, last_updated: now - 60 });
    }
    // Any sky can be previewed: #wx=rainy, #sun=-10 (elevation), #wind=60 in the address.
    const q = new URLSearchParams(typeof location !== "undefined" ? location.hash.slice(1) : "");
    const w = this.states.get("weather.home")!;
    if (q.get("wx")) w.state = q.get("wx")!;
    if (q.get("wind")) w.attributes = { ...w.attributes, wind_speed: Number(q.get("wind")) };
    if (q.get("sun")) {
      const sun = this.states.get("sun.sun")!;
      const el = Number(q.get("sun"));
      sun.state = el > 0 ? "above_horizon" : "below_horizon";
      sun.attributes = { ...sun.attributes, elevation: el, azimuth: el > 0 ? 200 : 300 };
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
    if (msg.type === "todo/item/subscribe") {
      const cb = onEvent as (e: { items: unknown[] }) => void;
      this.todoSubs.add(cb);
      queueMicrotask(() => cb({ items: this.todo }));
      return () => this.todoSubs.delete(cb);
    }
    if (msg.type === "logbook/event_stream") {
      const ids = (msg.entity_ids as string[] | undefined) ?? [];
      const now = Date.now() / 1000;
      const events = ids.flatMap((id, i) => {
        const e = this.states.get(id);
        if (!e) return [];
        const alt = e.state === "on" ? "off" : e.state === "off" ? "on" : e.state;
        return [0, 1, 2].map(k => ({ entity_id: id, state: k % 2 ? alt : e.state, when: now - (i * 900 + k * 2700 + 300) }));
      });
      queueMicrotask(() => (onEvent as (e: unknown) => void)({ events }));
      return () => {};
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
        if (msg.domain === "calendar" && msg.service === "get_events") return { response: this.events((msg.target as { entity_id: string[] }).entity_id) } as T;
        if (msg.domain === "weather" && msg.service === "get_forecasts") return { response: { "weather.home": { forecast: this.forecast((msg.service_data as { type: string }).type) } } } as T;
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
    if (domain === "vacuum") {
      const next: Record<string, [string, string]> = {
        start: ["cleaning", "Cleaning"],
        pause: ["paused", "Paused"],
        stop: ["idle", "Idle"],
        return_to_base: ["returning", "Returning home"],
        locate: [e.state, "Here I am"],
      };
      const [state, status] = next[service] ?? [e.state, String(e.attributes.status)];
      setTimeout(() => this.set(id, state, { status }), 60);
      if (service === "return_to_base") setTimeout(() => this.set(id, "docked", { status: "Charging" }), 4000);
      return;
    }
    if (domain === "cover") {
      const pos = typeof data.position === "number" ? data.position : service === "open_cover" ? 100 : service === "close_cover" ? 0 : Number(e.attributes.current_position ?? 0);
      setTimeout(() => this.set(id, pos > 0 ? "open" : "closed", { current_position: pos }), 60);
      return;
    }
    if (domain === "media_player") {
      const a: Record<string, unknown> = {};
      let state = e.state;
      if (service === "media_play_pause") state = e.state === "playing" ? "paused" : "playing";
      if (service === "turn_off") state = "off";
      if (service === "turn_on") state = "idle";
      if (typeof data.volume_level === "number") a.volume_level = data.volume_level;
      if (typeof data.is_volume_muted === "boolean") a.is_volume_muted = data.is_volume_muted;
      if (typeof data.source === "string") a.source = data.source;
      if (service === "media_next_track" || service === "media_previous_track") a.media_title = service === "media_next_track" ? "Next Signal" : "Weightless Signal";
      setTimeout(() => this.set(id, state, a), 60);
      return;
    }
    if (service === "select_option" && typeof data.option === "string") return void setTimeout(() => this.set(id, data.option as string), 60);
    if (service === "set_value" && typeof data.value === "number") return void setTimeout(() => this.set(id, String(data.value)), 60);
    if (domain === "todo") {
      if (service === "update_item") this.todo = this.todo.map(i => (i.uid === data.item ? { ...i, status: String(data.status) } : i));
      if (service === "add_item") this.todo = [...this.todo, { uid: String(Date.now()), summary: String(data.item), status: "needs_action" }];
      if (service === "remove_completed_items") this.todo = this.todo.filter(i => i.status !== "completed");
      for (const cb of this.todoSubs) cb({ items: this.todo });
      return void this.set(id, String(this.todo.filter(i => i.status === "needs_action").length));
    }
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
      if (!e.entity_id.startsWith("sensor.") || e.entity_id.startsWith("sensor.robot_")) continue;
      const v = parseFloat(e.state);
      const step = e.attributes.device_class === "power" ? 25 : e.attributes.device_class === "co2" ? 15 : 0.1;
      if (Math.random() < 0.35) this.set(e.entity_id, (v + (Math.random() - 0.5) * 2 * step).toFixed(step < 1 ? 1 : 0));
    }
  }

  private forecast(type: string) {
    const conds = ["partlycloudy", "rainy", "cloudy", "snowy", "sunny", "sunny", "partlycloudy", "fog"];
    const hourly = type === "hourly";
    const start = new Date();
    start.setMinutes(0, 0, 0);
    if (!hourly) start.setHours(12);
    return Array.from({ length: 8 }, (_, i) => {
      const d = new Date(start);
      if (hourly) d.setHours(d.getHours() + i + 1);
      else d.setDate(d.getDate() + i);
      const base = 6 + Math.sin(i / 1.6) * 3;
      return { datetime: d.toISOString(), condition: conds[i % conds.length], temperature: Math.round(base * 10) / 10, ...(hourly ? {} : { templow: Math.round((base - 5) * 10) / 10 }), precipitation: i % 3 === 1 ? 1.2 : 0 };
    });
  }

  /** A few events around today, so the calendar tile has something to show. */
  private events(ids: string[]) {
    const pl = this.language.startsWith("pl");
    const day = (n: number) => {
      const d = new Date();
      d.setDate(d.getDate() + n);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };
    const at = (n: number, h: number, m = 0) => {
      const d = new Date();
      d.setDate(d.getDate() + n);
      d.setHours(h, m, 0, 0);
      return d.toISOString();
    };
    const all: Record<string, { start: string; end: string; summary: string }[]> = {
      "calendar.home": [
        { start: at(0, 18), end: at(0, 19, 30), summary: pl ? "Trening" : "Workout" },
        { start: at(0, 20, 30), end: at(0, 21), summary: pl ? "Rozmowa z rodzicami" : "Call with parents" },
        { start: at(1, 9), end: at(1, 10), summary: pl ? "Serwis kotła" : "Boiler service" },
        { start: day(2), end: day(3), summary: pl ? "Wywóz śmieci" : "Bin collection" },
        { start: at(3, 17), end: at(3, 18), summary: pl ? "Dentysta" : "Dentist" },
        { start: at(6, 12), end: at(6, 15), summary: pl ? "Obiad u babci" : "Lunch at grandma's" },
        { start: day(9), end: day(12), summary: pl ? "Wyjazd w góry" : "Mountain trip" },
      ],
      "calendar.birthdays": [
        { start: day(4), end: day(5), summary: pl ? "Urodziny Ani" : "Anna's birthday" },
        { start: day(15), end: day(16), summary: pl ? "Urodziny Tomka" : "Tom's birthday" },
      ],
    };
    return Object.fromEntries(ids.map(id => [id, { events: all[id] ?? [] }]));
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
              {
                id: "more",
                title: pl ? "Więcej" : "More",
                span: 1,
                tiles: [
                  { id: "now-playing", type: "we_media", size: { w: 4, h: 3 }, options: {} },
                  link("to-climate", "view:climate"),
                  link("to-robot", "view:robot"),
                ],
              },
              {
                id: "plan",
                title: pl ? "Plan" : "Agenda",
                span: 1,
                tiles: [
                  { id: "weather", type: "weather", entity: "weather.home", size: { w: 4, h: 3 }, options: {} },
                  { id: "agenda", type: "calendar", entity: "calendar.home", size: { w: 4, h: 4 }, options: { entities: ["calendar.birthdays"], days: 7 } },
                  { id: "month", type: "calendar", entity: "calendar.home", size: { w: 4, h: 6 }, options: { entities: ["calendar.birthdays"], mode: "month" } },
                ],
              },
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
              {
                id: "trend",
                title: pl ? "Temperatura" : "Temperature",
                span: 1,
                tiles: [
                  { id: "temp-chart", type: "chart", entity: "sensor.living_temperature", size: { w: 4, h: 3 }, options: { entities: ["sensor.kitchen_temperature"] } },
                  link("to-home", "view:home"),
                ],
              },
            ],
          },
          {
            id: "robot",
            name: "Robot",
            sections: [
              {
                id: "map",
                title: pl ? "Mapa" : "Map",
                span: 2,
                tiles: [
                  { id: "map-img", type: "image", entity: "image.robot_map", size: { w: 4, h: 6 }, options: {} },
                  { id: "map-hint", type: "text", size: { w: 4, h: 1 }, options: { style: "note", text: pl ? "Wybierz akcję po prawej // przytrzymaj mapę, żeby ją powiększyć" : "Pick an action on the right // hold the map to enlarge it" } },
                ],
              },
              {
                id: "robot-status",
                title: "Status",
                span: 1,
                tiles: [
                  { id: "robot-rows", type: "rows", entity: "vacuum.robot", size: { w: 4, h: 3 }, options: { attrs: ["status", "battery_level", "fan_speed", "cleaned_area"] } },
                  { id: "robot-battery", type: "gauge", entity: "vacuum.robot", size: { w: 2, h: 2 }, options: { attr: "battery_level", style: "ring", unit: "auto", name: pl ? "Bateria" : "Battery" } },
                  { id: "robot-area", type: "gauge", entity: "vacuum.robot", size: { w: 2, h: 2 }, options: { attr: "cleaned_area", style: "ring", max: 60, unit: "auto", name: pl ? "Powierzchnia" : "Area" } },
                  { id: "wear-main", type: "gauge", entity: "sensor.robot_main_brush", size: { w: 4, h: 1 }, options: { max: 300, warn: 10 } },
                  { id: "wear-side", type: "gauge", entity: "sensor.robot_side_brush", size: { w: 4, h: 1 }, options: { max: 200, warn: 10 } },
                  { id: "wear-filter", type: "gauge", entity: "sensor.robot_filter", size: { w: 4, h: 1 }, options: { max: 150, warn: 10, name: pl ? "Filtr – wymień" : "Filter – replace" } },
                  ...["start", "pause", "return_to_base", "locate"].map(action => ({ id: `robot-${action}`, type: "button", entity: "vacuum.robot", size: { w: 2, h: 1 }, options: { action } })),
                  link("robot-home", "view:home"),
                ],
              },
            ],
          },
          {
            id: "devices",
            name: pl ? "Urządzenia" : "Devices",
            sections: [
              {
                id: "dev-controls",
                title: pl ? "Sterowanie" : "Controls",
                span: 1,
                tiles: [
                  { id: "blind", type: "cover", entity: "cover.living_blind", size: { w: 4, h: 1 }, options: {} },
                  { id: "blind2", type: "cover", entity: "cover.bedroom_blind", size: { w: 4, h: 1 }, options: {} },
                  { id: "mode", type: "select", entity: "input_select.house_mode", size: { w: 4, h: 2 }, options: {} },
                  { id: "alarm", type: "number", entity: "input_number.alarm_volume", size: { w: 4, h: 1 }, options: {} },
                ],
              },
              {
                id: "dev-media",
                title: pl ? "Muzyka i lista" : "Music and list",
                span: 1,
                tiles: [
                  { id: "speaker", type: "media_player", entity: "media_player.kitchen_speaker", size: { w: 4, h: 2 }, options: {} },
                  { id: "shopping", type: "todo", entity: "todo.shopping", size: { w: 4, h: 3 }, options: {} },
                ],
              },
              {
                id: "dev-log",
                title: pl ? "Zdarzenia i udziały" : "Events and shares",
                span: 1,
                tiles: [
                  { id: "log", type: "logbook", entity: "switch.tv", size: { w: 4, h: 3 }, options: { entities: ["light.living_ceiling", "cover.living_blind", "input_boolean.focus"] } },
                  { id: "savings", type: "share", entity: "sensor.savings_broker", size: { w: 4, h: 3 }, options: { entities: ["sensor.savings_pension", "sensor.savings_crypto"] } },
                ],
              },
            ],
          }
        ],
      },
    ],
  };
}
