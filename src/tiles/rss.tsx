import { useEffect, useState } from "preact/hooks";
import { lang, t } from "../i18n";
import { extractArticle, fetchDoc, isWebUrl, parseFeed, sanitize, type FeedItem } from "../net/web";
import { openReading, reading, useEdgeScroll } from "../ui/Reader";
import { useRef } from "preact/hooks";
import { hm } from "../ui/time";
import { TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

export const DEFAULT_FEEDS = "https://cert.pl/rss.xml https://sekurak.pl/feed/ https://feeds.feedburner.com/niebezpiecznik/";

/** Feed addresses from the option: separated by spaces, commas or new lines. */
export function feedUrls(v: unknown): string[] {
  const s = typeof v === "string" && v.trim() ? v : DEFAULT_FEEDS;
  return [...new Set(s.split(/[\s,]+/).filter(u => /^https?:\/\//i.test(u)))].slice(0, 8);
}

/**
 * Every feed's entries, newest first, downloaded again every `minutes`. Each feed shows as soon as it
 * arrives; one that fails or stalls (downloads time out) is left out, and a round starts only when the
 * previous one has ended.
 */
function useFeeds(urls: string[], minutes: number): { items: FeedItem[]; failed: number } | null {
  const key = urls.join(" ");
  const [data, setData] = useState<{ key: string; items: FeedItem[]; failed: number } | null>(null);
  useEffect(() => {
    if (!urls.length) {
      setData({ key, items: [], failed: 0 });
      return;
    }
    const ctl = new AbortController();
    const got: (FeedItem[] | null | undefined)[] = urls.map(() => undefined);
    const publish = () => {
      if (ctl.signal.aborted) return;
      const done = got.filter(x => x !== undefined);
      if (!done.length) return;
      setData({ key, items: done.flatMap(x => x ?? []).sort((a, b) => b.when - a.when), failed: done.filter(x => x === null).length });
    };
    let busy = false;
    const load = async () => {
      if (busy) return;
      busy = true;
      await Promise.all(
        urls.map((u, i) =>
          fetchDoc(u, ctl.signal)
            .then(d => parseFeed(d.text, d.url))
            .catch(e => {
              if (!ctl.signal.aborted) console.warn("feed", u, e?.message ?? e);
              return null;
            })
            .then(items => {
              got[i] = items;
              publish();
            }),
        ),
      );
      busy = false;
    };
    load();
    const id = setInterval(load, minutes * 60000);
    return () => {
      ctl.abort();
      clearInterval(id);
    };
  }, [key, minutes]);
  return data && data.key === key ? data : null;
}

function when(ms: number): string {
  if (!ms) return "";
  const d = new Date(ms);
  const today = new Date().toDateString() === d.toDateString();
  return new Intl.DateTimeFormat(lang.value, today ? hm() : { day: "numeric", month: "short" }).format(d);
}

/** The whole article: the page's main text, or what the feed itself carries when the page gives none. */
async function read(item: FeedItem) {
  const meta = [item.source, when(item.when)].filter(Boolean).join(" · ");
  const fallback = sanitize(item.html, item.link);
  // Only web pages are fetched; a feed can name any address.
  if (!isWebUrl(item.link)) return openReading({ title: item.title, meta, html: fallback });
  const open = openReading({ title: item.title, meta, html: fallback, loading: true });
  let html = "";
  try {
    const page = await fetchDoc(item.link);
    html = extractArticle(page.text, page.url);
  } catch (e) {
    console.warn("article", item.link, (e as Error)?.message ?? e);
  }
  // Only into the window this click opened, if it is still open.
  if (reading.value === open) reading.value = { title: item.title, meta, html: html || fallback };
}

/** News from RSS/Atom feeds; a click opens the article. */
function RssTile({ tile, ent, ctx }: TileProps) {
  const o = tile.options;
  const num = (v: unknown, min: number, max: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : d);
  const count = num(o.count, 2, 30, 8);
  const data = useFeeds(feedUrls(o.feeds), num(o.refresh, 5, 240, 30));
  // Entries that don't fit scroll into view with the pointer at the list's edges.
  const list = useRef<HTMLDivElement>(null);
  useEdgeScroll(list, data?.items.length ?? 0);
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class="tile--rss">
      {!data ? (
        <div class="cal-empty">…</div>
      ) : data.items.length === 0 ? (
        <div class="cal-empty">{t(data.failed ? "rss.failed" : "rss.empty")}</div>
      ) : (
        <div class="rss-list" ref={list}>
          {data.items.slice(0, count).map(it => (
            <button
              key={it.link + it.when}
              class="rss-item"
              onClick={e => {
                e.stopPropagation();
                void read(it);
              }}
            >
              <span class="rss-meta">
                <b>{it.source}</b> {when(it.when)}
              </span>
              <span class="rss-title">{it.title}</span>
            </button>
          ))}
        </div>
      )}
    </TileFrame>
  );
}

export const rssTile: TileType = {
  type: "rss",
  label: "tile.type.rss",
  description: "tile.desc.rss",
  domains: [],
  needsEntity: false,
  defaultSize: { w: 4, h: 4 },
  newOptions: { feeds: DEFAULT_FEEDS },
  options: [
    { key: "feeds", label: "editor.opt.feeds", kind: "text" },
    { key: "count", label: "editor.opt.count", kind: "number", min: 2, max: 30, step: 1, default: 8 },
    { key: "refresh", label: "editor.opt.refresh_min", kind: "number", min: 5, max: 240, step: 5, default: 30 },
  ],
  services: [],
  Component: RssTile,
};
