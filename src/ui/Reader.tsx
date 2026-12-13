import { signal } from "@preact/signals";
import { play } from "../sound";
import { t } from "../i18n";

export interface Reading {
  title: string;
  meta?: string;
  /** Plain paragraphs (a quote and its commentary). */
  parts?: string[];
  /** Sanitized article HTML. */
  html?: string;
  loading?: boolean;
}

/** The text window: a quote, or an article from a feed. */
export const reading = signal<Reading | null>(null);

/** Opens the window with `r`; returns it, so a later update can check the window still shows it. */
export function openReading(r: Reading): Reading {
  if (!reading.value) play("open");
  reading.value = r;
  return r;
}

export function ReaderWindow() {
  const r = reading.value;
  if (!r) return null;
  const close = () => {
    play("close");
    reading.value = null;
  };
  return (
    <div class="details-scrim reader-scrim" onPointerDown={e => e.target === e.currentTarget && close()}>
      <div class="details details--reader">
        <div class="details-head">
          <span class="sq" />
          <span class="details-title">{r.title}</span>
          {r.meta && <span class="details-state">{r.meta}</span>}
          <button class="details-close" onClick={close} aria-label={t("details.close")} />
        </div>
        <div class="details-body reader-body">
          {r.parts?.map((p, i) => (
            <p key={i} class={i === 0 ? "reader-lead" : undefined}>
              {p}
            </p>
          ))}
          {r.html && <div class="reader-html" dangerouslySetInnerHTML={{ __html: r.html }} />}
          {r.loading && <p class="details-note">…</p>}
        </div>
      </div>
    </div>
  );
}
