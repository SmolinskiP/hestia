import { useEffect, useState } from "preact/hooks";
import { normalizeHeader, type Board } from "../config/model";
import { fetchText, fullText, parseDoc, pickText, type Doc } from "../net/web";
import { useTemplate } from "../ha/template";
import { openReading } from "./Reader";

/** A document from the web, downloaded again every `minutes`; null until the first answer, also after a failure. */
function useDoc(url: string | undefined, minutes: number): Doc | null {
  const [doc, setDoc] = useState<Doc | null>(null);
  useEffect(() => {
    setDoc(null);
    if (!url) return;
    const ctl = new AbortController();
    const load = () =>
      fetchText(url, ctl.signal)
        .then(text => setDoc(parseDoc(text)))
        .catch(e => !ctl.signal.aborted && console.warn("heading", url, e?.message ?? e));
    load();
    const t = setInterval(load, minutes * 60000);
    return () => {
      ctl.abort();
      clearInterval(t);
    };
  }, [url, minutes]);
  return doc;
}

/** The board's heading: its name, a text of its own, or a field of a document on the web (a click shows all of it). */
export function BoardHeading({ board }: { board: Board }) {
  const h = normalizeHeader(board.header);
  const doc = useDoc(h.kind === "url" ? h.url : undefined, h.refresh ?? 60);
  const field = h.field ?? "";
  const web = h.kind === "url" && doc ? pickText(doc, field) : "";
  const own = useTemplate(h.kind === "text" ? (h.text ?? "") : "");
  const text = h.kind === "text" && h.text ? own : web || board.name;
  const long = text !== board.name;
  const open = () => {
    if (h.kind === "url" && doc) {
      const full = fullText(doc, field);
      openReading({ title: full.title || board.name, parts: full.parts });
    } else if (h.kind === "text" && h.text) openReading({ title: board.name, parts: [own] });
  };
  return (
    <div class={"board-title" + (long ? " is-text" : "")} onClick={long ? open : undefined}>
      <span class="sq" />
      <span class="board-title-text">{text}</span>
    </div>
  );
}
