import { useEffect, useState } from "preact/hooks";
import type { HassEntity } from "../ha/entities";
import { connection, status } from "../ha/store";
import { lang, t, type MsgKey } from "../i18n";
import { formatNumber, stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";
import { WxIcon } from "./wxicons";

interface Forecast {
  datetime: string;
  condition?: string;
  temperature?: number;
  templow?: number;
  precipitation?: number;
}

const REFRESH_MS = 30 * 60 * 1000;

/** Forecast of one weather entity via weather.get_forecasts; refetched every 30 min and when the entity changes. */
function useForecast(id: string | undefined, type: string, changed: string): Forecast[] {
  const [list, setList] = useState<{ key: string; items: Forecast[] }>({ key: "", items: [] });
  const [tick, setTick] = useState(0);
  const key = `${id}|${type}`;
  const online = status.value === "ready";
  useEffect(() => {
    const timer = setInterval(() => setTick(n => n + 1), REFRESH_MS);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const conn = connection();
    if (!id || type === "none" || !conn || !online) return;
    let live = true;
    conn
      .call<{ response: Record<string, { forecast?: Forecast[] }> }>({
        type: "call_service",
        domain: "weather",
        service: "get_forecasts",
        service_data: { type },
        target: { entity_id: id },
        return_response: true,
      })
      .then(
        r => live && setList({ key, items: r?.response?.[id]?.forecast ?? [] }),
        () => live && setList({ key, items: [] }),
      );
    return () => {
      live = false;
    };
  }, [key, changed, online, tick]);
  return list.key === key ? list.items : [];
}

export function conditionLabel(c: string | undefined): string {
  const k = `wx.${c}` as MsgKey;
  const s = t(k);
  return s === k ? (c ?? "") : s;
}

function temp(v: number | undefined): string {
  return v === undefined || !Number.isFinite(v) ? "–" : `${formatNumber(v, 0)}°`;
}

function Item({ f, hourly }: { f: Forecast; hourly: boolean }) {
  const d = new Date(f.datetime);
  const when = hourly ? new Intl.DateTimeFormat(lang.value, { hour: "2-digit", minute: "2-digit" }).format(d) : new Intl.DateTimeFormat(lang.value, { weekday: "short" }).format(d);
  return (
    <div class="wx-item">
      <span class="wx-when">{when}</span>
      <WxIcon condition={f.condition ?? ""} />
      <span class="wx-hi">{temp(f.temperature)}</span>
      {!hourly && f.templow !== undefined && <span class="wx-lo">{temp(f.templow)}</span>}
    </div>
  );
}

/** Current conditions of a weather entity, with an hourly or daily forecast row. */
function WeatherTile({ tile, ent, ctx }: TileProps) {
  const type = tile.options.forecast === "hourly" || tile.options.forecast === "none" ? (tile.options.forecast as string) : "daily";
  const count = typeof tile.options.count === "number" ? Math.min(8, Math.max(2, Math.round(tile.options.count))) : 5;
  const items = useForecast(tile.entity, type, String(ent?.last_updated ?? ""));
  const a = (ent?.attributes ?? {}) as HassEntity["attributes"];
  const unit = String(a.temperature_unit ?? "°");
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  // Hourly entries expire with their hour; daily ones name a day and stay until it ends.
  const upcoming = items
    .filter(f => {
      const d = new Date(f.datetime);
      return type === "hourly" ? d.getTime() > now.getTime() - 3600e3 : new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() >= today;
    })
    .slice(0, count);
  const t0 = typeof a.temperature === "number" ? a.temperature : undefined;
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class={`tile--weather wx-cond-${ent?.state ?? "unknown"}`}>
      <div class="wx-now">
        <WxIcon condition={ent?.state ?? ""} class="wx-big" />
        <div class="wx-main">
          <div class="wx-temp">
            {t0 !== undefined ? formatNumber(t0, 1) : "–"}
            <span class="tile-unit">{unit}</span>
          </div>
          <div class="wx-cond">{ent && ent.state in WX_KEYS ? conditionLabel(ent.state) : stateLabel(ent)}</div>
        </div>
        <div class="wx-extra">
          {typeof a.humidity === "number" && <span>{t("wx.humidity")} {formatNumber(a.humidity, 0)}%</span>}
          {typeof a.wind_speed === "number" && (
            <span>
              {t("wx.wind")} {formatNumber(a.wind_speed, 0)} {String(a.wind_speed_unit ?? "")}
            </span>
          )}
        </div>
      </div>
      {upcoming.length > 0 && (
        <div class="wx-forecast">
          {upcoming.map(f => (
            <Item key={f.datetime} f={f} hourly={type === "hourly"} />
          ))}
        </div>
      )}
    </TileFrame>
  );
}

const WX_KEYS: Record<string, true> = Object.fromEntries(
  ["sunny", "clear-night", "partlycloudy", "cloudy", "fog", "rainy", "pouring", "snowy", "snowy-rainy", "hail", "lightning", "lightning-rainy", "windy", "windy-variant", "exceptional"].map(k => [k, true]),
);

export const weatherTile: TileType = {
  type: "weather",
  label: "tile.type.weather",
  description: "tile.desc.weather",
  domains: ["weather"],
  defaultSize: { w: 4, h: 3 },
  services: [],
  options: [
    {
      key: "forecast",
      label: "editor.opt.forecast",
      kind: "choice",
      default: "daily",
      choices: [
        { value: "daily", label: "editor.opt.forecast_daily" },
        { value: "hourly", label: "editor.opt.forecast_hourly" },
        { value: "none", label: "editor.opt.forecast_none" },
      ],
    },
    { key: "count", label: "editor.opt.forecast_count", kind: "number", min: 2, max: 8, step: 1, default: 5 },
  ],
  Component: WeatherTile,
};
