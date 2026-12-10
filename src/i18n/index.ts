import { computed, signal } from "@preact/signals";
import { en, type Messages } from "./en";
import { pl } from "./pl";

export type MsgKey = keyof Messages;

const dictionaries: Record<string, Messages> = { en, pl };
export const LANGUAGES = Object.keys(dictionaries);

/** Resolved UI language ("en", "pl", ...). */
export const lang = signal("en");

export function resolveLanguage(setting: string): string {
  if (setting && setting !== "auto" && dictionaries[setting]) return setting;
  for (const l of navigator.languages ?? [navigator.language]) {
    const base = l.toLowerCase().split("-")[0];
    if (dictionaries[base]) return base;
  }
  return "en";
}

const current = computed(() => dictionaries[lang.value] ?? en);

export function t(key: MsgKey, params?: Record<string, string | number>): string {
  let s = current.value[key] ?? en[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}
