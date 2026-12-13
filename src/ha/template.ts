import { useEffect, useState } from "preact/hooks";
import { connection, status } from "./store";

/** Text with Home Assistant template code in it ({{ … }} or {% … %}). */
export function isTemplate(text: string): boolean {
  return /\{\{|\{%/.test(text);
}

interface RenderEvent { result?: unknown; error?: string; level?: string }

/**
 * The text as HA renders it, updated whenever what it reads changes; plain text as is.
 * Until the first answer (or without a connection) the template's own text shows.
 */
export function useTemplate(text: string): string {
  const [out, setOut] = useState<string | null>(null);
  const ready = status.value === "ready";
  const tpl = isTemplate(text);
  useEffect(() => {
    setOut(null);
    const c = connection();
    if (!tpl || !ready || !c) return;
    return c.subscribe<RenderEvent>({ type: "render_template", template: text, report_errors: true }, ev => {
      if (ev.result !== undefined) setOut(typeof ev.result === "string" ? ev.result : JSON.stringify(ev.result));
      else if (ev.error && ev.level !== "WARNING") setOut(`⚠ ${ev.error}`);
    });
  }, [text, tpl, ready]);
  return tpl && out !== null ? out : text;
}
