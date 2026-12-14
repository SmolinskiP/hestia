import { signal } from "@preact/signals";
import { useEffect, useState } from "preact/hooks";
import { t } from "../i18n";
import { play } from "../sound";

/** Wallpaper Engine forwards no keys to wallpapers, so text is typed on this on-screen keyboard. */
interface Ask {
  label: string;
  value: string;
  resolve: (v: string | null) => void;
}
const ask = signal<Ask | null>(null);

/** Closes the keyboard as cancelled (the edit session ended). */
export function cancelAsk() {
  const a = ask.value;
  ask.value = null;
  a?.resolve(null);
}

/** Opens the keyboard; resolves with the text, or null when cancelled. */
export function askText(label: string, value = ""): Promise<string | null> {
  ask.value?.resolve(null);
  return new Promise(resolve => (ask.value = { label, value, resolve }));
}

const LETTERS = ["1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm"];
const ACCENTS = ["ąćęłńóśźż", "äöüßéèêàç", "ñõãíìúùýå", "øæœšžčřď"];
const SYMBOLS = ["1234567890", "-_.,:;/\|", "()[]{}&@#%+=", "!?'\"*~°<>"];
type Layer = "abc" | "acc" | "sym";

export function Keyboard() {
  const a = ask.value;
  const [text, setText] = useState("");
  const [shift, setShift] = useState(false);
  const [layer, setLayer] = useState<Layer>("abc");

  useEffect(() => {
    if (!a) return;
    setText(a.value);
    setShift(false);
    setLayer("abc");
  }, [a]);

  const finish = (v: string | null) => {
    if (!a) return;
    ask.value = null;
    a.resolve(v);
  };
  const type = (ch: string) => {
    play("key");
    // First letter capitalised, like a phone keyboard; shift flips it for one key.
    const upper = shift !== (text.length === 0);
    setText(text + (upper ? ch.toUpperCase() : ch));
    setShift(false);
  };
  const backspace = () => {
    play("key");
    setText(text.slice(0, -1));
  };

  // A real keyboard works too (browser preview).
  useEffect(() => {
    if (!a) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish(null);
      else if (e.key === "Enter") finish(text.trim());
      else if (e.key === "Backspace") setText(s => s.slice(0, -1));
      else if (e.key.length === 1 && !e.ctrlKey && !e.altKey) setText(s => s + e.key);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [a, text]);

  if (!a) return null;
  const rows = layer === "acc" ? ACCENTS : layer === "sym" ? SYMBOLS : LETTERS;
  const upper = shift !== (text.length === 0);
  return (
    <div class="details-scrim kb-scrim" onPointerDown={e => e.target === e.currentTarget && finish(null)}>
      <div class="details details--keyboard">
        <div class="details-head">
          <span class="sq" />
          <span class="details-title">{a.label}</span>
          <button class="details-close" onClick={() => finish(null)} aria-label={t("editor.cancel")} />
        </div>
        <div class="details-body">
          <div class="kb-field">
            {text}
            <span class="kb-caret" />
          </div>
          <div class="kb">
            {rows.map(r => (
              <div class="kb-row" key={r}>
                {[...r].map(ch => (
                  <button class="kb-key" key={ch} onClick={() => type(ch)}>
                    {layer === "sym" ? ch : upper ? ch.toUpperCase() : ch}
                  </button>
                ))}
              </div>
            ))}
            <div class="kb-row">
              <button class={"kb-key kb-wide" + (shift ? " is-active" : "")} onClick={() => setShift(!shift)} disabled={layer === "sym"}>
                ⇧
              </button>
              <button class={"kb-key kb-wide" + (layer === "acc" ? " is-active" : "")} onClick={() => setLayer(layer === "acc" ? "abc" : "acc")}>
                ąé
              </button>
              <button class={"kb-key kb-wide" + (layer === "sym" ? " is-active" : "")} onClick={() => setLayer(layer === "sym" ? "abc" : "sym")}>
                &amp;?
              </button>
              <button class="kb-key kb-space" onClick={() => type(" ")}>
                {t("kb.space")}
              </button>
              <button class="kb-key kb-wide" onClick={backspace} aria-label="Backspace">
                ⌫
              </button>
              <button class="kb-key kb-wide kb-ok" onClick={() => finish(text.trim())}>
                {t("editor.ok")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
