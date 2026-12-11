import { settings } from "../editor/state";

/** Hours and minutes in the clock format of the settings (12 h, 24 h or the language's own). */
export function hm(): Intl.DateTimeFormatOptions {
  const c = settings.value.clock;
  if (c === "12") return { hour: "numeric", minute: "2-digit", hour12: true };
  if (c === "24") return { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
  return { hour: "2-digit", minute: "2-digit" };
}
