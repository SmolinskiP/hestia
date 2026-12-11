import { useEffect, useState } from "preact/hooks";
import { lang, t } from "../i18n";
import { extractArticle, fetchText, parseFeed, sanitize, type FeedItem } from "../net/web";
import { openReading, reading } from "../ui/Reader";
import { hm } from "../ui/time";
import { TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

export const DEFAULT_FEEDS = "https://cert.pl/rss.xml https://sekurak.pl/feed/ https://feeds.feedburner.com/niebezpiecznik/";

/** Feed addresses from the option: separated by spaces, commas or new lines. */
export function feedUrls(v: unknown): string[] {
  const s = typeof v === "string" && v.trim() ? v : DEFAULT_FEEDS;
  return [...new Set(s.split(/[\s,]+/).filter(u => /^https?:\/\//i.test(u)))].slice(0, 8);
}

/** Every feed's entries, newest first, downloaded again every `minutes`; a feed that fails is left out. */
function useFeeds(urls: string[], minutes: number): { items: FeedItem[]; failed: number } | null {
  const key = urls.join(" ");
  const [data, setData] = useState<{ key: string; items: FeedItem[]; failed: number } | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    const load = async () => {
      const got = await Promise.all(
        urls.map(u =>
          fetchText(u, ctl.signal)
            .then(x => parseFeed(x, u))
            .catch(e => {
              if (!ctl.signal.aborted) console.warn("feed", u, e?.message ?? e);
              return null;
            }),
        ),
      );
      if (ctl.signal.aborted) return;
      const items = got.flatMap(x => x ?? []).sort((a, b) => b.when - a.when);
      setData({ key, items, failed: got.filter(x => x === null).length });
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
  openReading({ title: item.title, meta, html: fallback, loading: true });
  let html = "";
  try {
    html = extractArticle(await fetchText(item.link), item.link);
  } catch (e) {
    console.warn("article", item.link, (e as Error)?.message ?? e);
  }
  // Only if this article is still the one open.
  if (reading.value?.title === item.title) reading.value = { title: item.title, meta, html: html || fallback };
}

/** News from RSS/Atom feeds; a click opens the article. */
function RssTile({ tile, ent, ctx }: TileProps) {
  const o = tile.options;
  const count = typeof o.count === "number" ? o.count : 8;
  const data = useFeeds(feedUrls(o.feeds), typeof o.refresh === "number" ? o.refresh : 30);
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class="tile--rss">
      {!data ? (
        <div class="cal-empty">…</div>
      ) : data.items.length === 0 ? (
        <div class="cal-empty">{t(data.failed ? "rss.failed" : "rss.empty")}</div>
      ) : (
        <div class="rss-list">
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
