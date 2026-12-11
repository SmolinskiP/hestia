// Documents from the web: quotes, feeds and articles the wallpaper shows.

/** How long a download may take before it counts as failed. */
const TIMEOUT_MS = 20000;

export function isWebUrl(u: string): boolean {
  return /^https?:\/\//i.test(u);
}

/** The body of a web address and where it ended up after redirects; throws on errors, other schemes and timeouts. */
export async function fetchDoc(url: string, signal?: AbortSignal): Promise<{ text: string; url: string }> {
  if (!isWebUrl(url)) throw new Error("not a web address");
  if (signal?.aborted) throw new Error("aborted");
  const ctl = new AbortController();
  const stop = () => ctl.abort();
  signal?.addEventListener("abort", stop);
  const timer = setTimeout(stop, TIMEOUT_MS);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: "no-cache" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return { text: await r.text(), url: r.url || url };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}

export async function fetchText(url: string, signal?: AbortSignal): Promise<string> {
  return (await fetchDoc(url, signal)).text;
}

export type Doc = { kind: "json"; value: unknown } | { kind: "xml"; doc: Document } | { kind: "text"; text: string };

export function parseDoc(text: string): Doc {
  const s = text.trim();
  if (s.startsWith("{") || s.startsWith("[")) {
    try {
      return { kind: "json", value: JSON.parse(s) };
    } catch {}
  }
  if (s.startsWith("<")) {
    const doc = new DOMParser().parseFromString(s, "text/xml");
    if (!doc.querySelector("parsererror")) return { kind: "xml", doc };
  }
  return { kind: "text", text: s };
}

/** A dotted path into JSON: "quote", "items.0.title". */
export function jsonPath(v: unknown, path: string): unknown {
  let cur = v;
  for (const k of path.split(".").filter(Boolean)) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[k];
  }
  return cur;
}

/** The text a field names in a document: a JSON path, an XML selector, or the whole text when empty. */
export function pickText(d: Doc, field: string): string {
  const f = field.trim();
  if (d.kind === "json") {
    const v = f ? jsonPath(d.value, f) : d.value;
    if (typeof v === "string" || typeof v === "number") return String(v);
    // No field: the document itself, as text.
    return !f && v !== undefined ? JSON.stringify(v) : "";
  }
  if (d.kind === "xml") {
    try {
      return (f ? d.doc.querySelector(f) : d.doc.documentElement)?.textContent?.trim() ?? "";
    } catch {
      return "";
    }
  }
  return d.text;
}

/** What a click shows of a JSON object: its title, then the picked field, then its other texts. */
export function fullText(d: Doc, field: string): { title: string; parts: string[] } {
  if (d.kind === "json" && d.value && typeof d.value === "object" && !Array.isArray(d.value)) {
    const o = d.value as Record<string, unknown>;
    const texts = Object.entries(o).filter((e): e is [string, string] => typeof e[1] === "string" && e[1].trim() !== "");
    const title = typeof o.title === "string" && field !== "title" ? o.title : "";
    const main = pickText(d, field);
    const rest = texts.filter(([k, v]) => k !== "title" && k !== field && v !== main).map(([, v]) => v);
    return { title, parts: [main, ...rest].filter(Boolean) };
  }
  return { title: "", parts: [pickText(d, field)].filter(Boolean) };
}

// ---------- feeds ----------

export interface FeedItem {
  title: string;
  link: string;
  /** ms since epoch; 0 when the feed gives no date. */
  when: number;
  /** HTML of the entry's content or summary. */
  html: string;
  source: string;
}

const text = (el: Element | null | undefined) => el?.textContent?.trim() ?? "";
/** The first child element with one of these (local) names; namespaced tags like content:encoded included. */
function child(el: Element, ...names: string[]): Element | undefined {
  return Array.from(el.children).find(c => names.includes(c.localName) || names.includes(c.tagName));
}

/**
 * The entries of an RSS 2.0, RSS 1.0 or Atom feed, with the feed's own name as their source; `url` is
 * where it was downloaded from (after redirects), for relative links. Throws when it is not a feed.
 */
export function parseFeed(xml: string, url: string): FeedItem[] {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const root = doc.documentElement;
  if (doc.querySelector("parsererror") || !["rss", "feed", "RDF"].includes(root?.localName ?? "")) throw new Error("not a feed");
  const channel = child(root, "channel") ?? root;
  const name = text(child(channel, "title")) || hostOf(url);
  // "Feed name - tagline" reads as just the name.
  const source = name.split(/\s+[-–|:]\s+/)[0]!.trim() || hostOf(url);
  // By local name in any namespace, so prefixed feeds (atom:entry, rss:item) count too.
  const entries = Array.from(doc.getElementsByTagNameNS("*", "item")).concat(Array.from(doc.getElementsByTagNameNS("*", "entry")));
  return entries.map(e => {
    const linkEl = Array.from(e.children).filter(c => c.localName === "link");
    const atomLink = linkEl.find(l => (l.getAttribute("rel") ?? "alternate") === "alternate" && l.getAttribute("href"));
    const link = atomLink?.getAttribute("href") ?? text(linkEl[0]);
    const date = text(child(e, "pubDate", "published", "updated", "dc:date", "date"));
    const when = Date.parse(date);
    const html = text(child(e, "content:encoded", "encoded")) || text(child(e, "content")) || text(child(e, "description", "summary"));
    return { title: decode(text(child(e, "title"))), link: absolute(link, url), when: Number.isFinite(when) ? when : 0, html, source };
  });
}

/** Feeds often escape titles twice ("&amp;#8211;"): the entities left after XML parsing, decoded. */
function decode(s: string): string {
  return s.includes("&") ? (new DOMParser().parseFromString(s, "text/html").documentElement.textContent ?? s) : s;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function absolute(href: string, base: string): string {
  try {
    return new URL(href, base).href;
  } catch {
    return href;
  }
}

// ---------- articles ----------

const KEEP = new Set(["p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "pre", "code", "img", "figure", "figcaption", "hr", "table", "thead", "tbody", "tr", "td", "th", "a"]);
const DROP = new Set(["script", "style", "iframe", "object", "embed", "noscript", "form", "button", "input", "select", "textarea", "svg", "nav", "aside", "footer", "header", "template", "video", "audio"]);

/**
 * HTML reduced to plain article markup: allowed tags with no attributes but an image's https address
 * (and a link's, kept only as data for the reader), everything else unwrapped to its text.
 */
export function sanitize(html: string, base: string): string {
  const src = new DOMParser().parseFromString(html, "text/html");
  const out = document.createElement("div");
  const walk = (from: Node, to: Node) => {
    for (const n of Array.from(from.childNodes)) {
      if (n.nodeType === Node.TEXT_NODE) {
        to.appendChild(document.createTextNode(n.textContent ?? ""));
        continue;
      }
      if (!(n instanceof Element)) continue;
      const tag = n.localName;
      if (DROP.has(tag)) continue;
      if (!KEEP.has(tag)) {
        walk(n, to);
        continue;
      }
      const el = document.createElement(tag);
      if (tag === "img") {
        const u = absolute(n.getAttribute("src") ?? n.getAttribute("data-src") ?? "", base);
        if (!/^https:\/\//i.test(u)) continue;
        el.setAttribute("src", u);
        el.setAttribute("alt", n.getAttribute("alt") ?? "");
        el.setAttribute("loading", "lazy");
        el.setAttribute("referrerpolicy", "no-referrer");
      }
      if (tag === "a") {
        const u = absolute(n.getAttribute("href") ?? "", base);
        if (/^https?:\/\//i.test(u)) el.setAttribute("data-href", u);
      }
      walk(n, el);
      to.appendChild(el);
    }
  };
  walk(src.body, out);
  return out.innerHTML;
}

const ARTICLE = ["[itemprop=articleBody]", ".entry-content", ".post-content", ".article-content", ".article-body", ".post-body", ".content-body", "article", "main"];
const NOISE = "script, style, nav, aside, form, footer, .share, .sharing, .social, .related, .comments, #comments, .post-meta, .author-box, .advert, .ads";

/**
 * The main text of an article page as sanitized HTML, or "" when none stands out: a known article
 * container with real text in it, else the element whose own paragraphs hold the most text.
 */
export function extractArticle(pageHtml: string, url: string): string {
  const doc = new DOMParser().parseFromString(pageHtml, "text/html");
  doc.querySelectorAll(NOISE).forEach(n => n.remove());
  const containers = ARTICLE.flatMap(sel => Array.from(doc.querySelectorAll(sel)));
  // Marked as an article by something more specific than being the page's <main>.
  const marked = (el: Element) => ARTICLE.some(sel => sel !== "main" && el.matches(sel));
  let best: Element | undefined = containers.find(el => paragraphText(el) > 600);
  if (!best) {
    let top = 0;
    for (const el of Array.from(doc.body?.querySelectorAll("*") ?? [])) {
      const n = paragraphText(el);
      if (n > top) {
        top = n;
        best = el;
      }
    }
    // A short article: no text block stands out, but the page marks its article (a bare <main> may hold
    // just a notice such as "enable JavaScript", so it does not count here).
    if (top < 300) best = containers.find(el => marked(el) && (el.textContent ?? "").trim().length > 0);
  }
  return best ? sanitize(best.innerHTML, url) : "";
}

const BLOCKS = new Set(["p", "h2", "h3", "h4", "ul", "ol", "pre", "blockquote", "figure", "table"]);
/** Text in an element's own paragraphs and blocks (not its descendants' containers). */
function paragraphText(el: Element): number {
  let n = 0;
  for (const c of Array.from(el.children)) if (BLOCKS.has(c.localName)) n += (c.textContent ?? "").trim().length;
  return n;
}
