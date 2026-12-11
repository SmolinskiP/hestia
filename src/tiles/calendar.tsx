import { useState } from "preact/hooks";
import { isEntityId } from "../config/model";
import { onDay, useEvents, type CalEvent } from "../ha/calendar";
import { lang, t } from "../i18n";
import { TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

const DAY = 86400000;

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/** "Today", "Tomorrow", else "Mon 14 Dec". */
export function dayLabel(day: Date, today: Date): string {
  const diff = Math.round((startOfDay(day).getTime() - today.getTime()) / DAY);
  if (diff === 0 || diff === 1) {
    const s = new Intl.RelativeTimeFormat(lang.value, { numeric: "auto" }).format(diff, "day");
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  const s = new Intl.DateTimeFormat(lang.value, { weekday: "short", day: "numeric", month: "short" }).format(day);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function timeLabel(e: CalEvent, day: Date): string {
  if (e.allDay) return t("calendar.all_day");
  const f = new Intl.DateTimeFormat(lang.value, { hour: "2-digit", minute: "2-digit" });
  const next = addDays(day, 1);
  const from = e.start < day ? "…" : f.format(e.start);
  const to = e.end > next ? "…" : f.format(e.end);
  return e.end.getTime() === e.start.getTime() ? from : `${from}–${to}`;
}

/** First day of the week: Sunday where English is used, Monday elsewhere. */
function weekStart(): number {
  return lang.value.startsWith("en") ? 0 : 1;
}

function EventRow({ e, day }: { e: CalEvent; day: Date }) {
  return (
    <div class={"cal-event" + (e.allDay ? " is-all-day" : "")}>
      <i class={`cal-dot series-${e.cal}`} />
      <span class="cal-time">{timeLabel(e, day)}</span>
      <span class="cal-summary">{e.summary || "—"}</span>
    </div>
  );
}

function Agenda({ events, today, days }: { events: CalEvent[]; today: Date; days: number }) {
  const now = new Date();
  const groups: { day: Date; list: CalEvent[] }[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i);
    const list = events.filter(e => onDay(e, day) && (i > 0 || e.allDay || e.end > now));
    if (list.length) groups.push({ day, list });
  }
  if (!groups.length) return <div class="cal-empty">{t("calendar.empty")}</div>;
  return (
    <div class="cal-agenda">
      {groups.map(g => (
        <div class="cal-day" key={g.day.getTime()}>
          <div class="cal-day-head">{dayLabel(g.day, today)}</div>
          {g.list.map((e, i) => (
            <EventRow key={i} e={e} day={g.day} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Browsing the calendar changes nothing in HA, so it works in view-only mode; it never reaches the tile (details). */
const own = { onPointerDown: (e: Event) => e.stopPropagation() };

function Month({ events, today, month, pick, picked, onShift }: { events: CalEvent[]; today: Date; month: Date; pick(d: Date): void; picked: Date; onShift(n: number): void }) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const lead = (first.getDay() - weekStart() + 7) % 7;
  const start = addDays(first, -lead);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const weeks = cells[35].getMonth() === month.getMonth() ? 6 : 5;
  const names = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(lang.value, { weekday: "narrow" }).format(addDays(start, i)));
  const title = new Intl.DateTimeFormat(lang.value, { month: "long", year: "numeric" }).format(first);
  const dayEvents = events.filter(e => onDay(e, picked));
  return (
    <div class="cal-month">
      <div class="cal-month-head">
        <button class="cal-nav" {...own} onClick={e => (e.stopPropagation(), onShift(-1))} aria-label="previous">‹</button>
        <span class="cal-month-title">{title}</span>
        <button class="cal-nav" {...own} onClick={e => (e.stopPropagation(), onShift(1))} aria-label="next">›</button>
      </div>
      <div class="cal-grid">
        {names.map((n, i) => (
          <span class="cal-wd" key={`w${i}`}>{n}</span>
        ))}
        {cells.slice(0, weeks * 7).map(d => {
          const cals = [...new Set(events.filter(e => onDay(e, d)).map(e => e.cal))].slice(0, 3);
          const cls =
            "cal-cell" +
            (d.getMonth() !== month.getMonth() ? " is-out" : "") +
            (d.getTime() === today.getTime() ? " is-today" : "") +
            (d.getTime() === picked.getTime() ? " is-picked" : "");
          return (
            <button class={cls} key={d.getTime()} {...own} onClick={e => (e.stopPropagation(), pick(d))}>
              <span class="cal-num">{d.getDate()}</span>
              <span class="cal-marks">
                {cals.map(c => (
                  <i key={c} class={`cal-dot series-${c}`} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div class="cal-picked" {...own} onClick={e => e.stopPropagation()}>
        <div class="cal-day-head">{dayLabel(picked, today)}</div>
        {dayEvents.length ? dayEvents.map((e, i) => <EventRow key={i} e={e} day={picked} />) : <div class="cal-empty">{t("calendar.empty_day")}</div>}
      </div>
    </div>
  );
}

function calendarIds(tile: TileProps["tile"]): string[] {
  const extra = Array.isArray(tile.options.entities) ? (tile.options.entities as unknown[]).filter(isEntityId) : [];
  return [...new Set([tile.entity, ...extra].filter((x): x is string => !!x && x.startsWith("calendar.")))].slice(0, 4);
}

/** Upcoming events of up to four calendars, as a list by day or as a month grid. */
function CalendarTile({ tile, ent, ctx }: TileProps) {
  const ids = calendarIds(tile);
  const mode = tile.options.mode === "month" ? "month" : "agenda";
  const days = typeof tile.options.days === "number" ? Math.min(31, Math.max(1, Math.round(tile.options.days))) : 7;
  const today = startOfDay(new Date());
  // The month browsed to, kept as a date so it stays put when the real month changes; null follows today.
  const [browse, setBrowse] = useState<Date | null>(null);
  const [picked, setPicked] = useState<Date | null>(null);
  const month = browse ?? new Date(today.getFullYear(), today.getMonth(), 1);
  const from = mode === "month" ? addDays(month, -7) : today;
  const to = mode === "month" ? new Date(month.getFullYear(), month.getMonth() + 1, 8) : addDays(today, days);
  const { events, failed } = useEvents(ids, from, to);
  const sel = picked ?? (month.getMonth() === today.getMonth() && month.getFullYear() === today.getFullYear() ? today : month);
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class={`tile--calendar is-${mode}`}>
      {failed && <div class="cal-empty">{t("calendar.failed")}</div>}
      {!failed &&
        (mode === "month" ? (
          <Month
            events={events}
            today={today}
            month={month}
            picked={sel}
            pick={setPicked}
            onShift={n => {
              const next = new Date(month.getFullYear(), month.getMonth() + n, 1);
              setBrowse(next.getMonth() === today.getMonth() && next.getFullYear() === today.getFullYear() ? null : next);
              setPicked(null);
            }}
          />
        ) : (
          <div class="cal-scroll" {...own} onClick={e => e.stopPropagation()}>
            <Agenda events={events} today={today} days={days} />
          </div>
        ))}
    </TileFrame>
  );
}

export const calendarTile: TileType = {
  type: "calendar",
  label: "tile.type.calendar",
  description: "tile.desc.calendar",
  domains: ["calendar"],
  defaultSize: { w: 4, h: 4 },
  services: [],
  options: [
    { key: "entities", label: "editor.opt.more_calendars", kind: "entities", count: 3 },
    {
      key: "mode",
      label: "editor.opt.calendar_mode",
      kind: "choice",
      default: "agenda",
      choices: [
        { value: "agenda", label: "editor.opt.calendar_agenda" },
        { value: "month", label: "editor.opt.calendar_month" },
      ],
    },
    { key: "days", label: "editor.opt.calendar_days", kind: "number", min: 1, max: 31, step: 1, default: 7 },
  ],
  Component: CalendarTile,
};
