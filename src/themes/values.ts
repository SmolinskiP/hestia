// Option values of the theme on screen. Kept apart from the theme registry so theme modules can read
// them without importing the registry (which imports them back).
import { signal } from "@preact/signals";

export type ThemeValues = Record<string, string | number | boolean>;

/** Kept current by main.tsx; ambient effects read it each frame. */
export const activeValues = signal<ThemeValues>({});
