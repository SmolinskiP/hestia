import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { t } from "../i18n";
import { connectGlassist, type GlassistPacket, type GlassistState, type GlassistTheme } from "../net/glasssist";
import { props, propsReady, wallpaperPaused } from "../we";

export function Glassist({ effects }: { effects: boolean }) {
  const { glasssist, glasssistport } = props.value;
  const port = Number(glasssistport);
  const enabled = propsReady.value && !wallpaperPaused.value && glasssist !== "off"
    && Number.isInteger(port) && port >= 1024 && port <= 65535;
  const [theme, setTheme] = useState<GlassistTheme>();
  const [state, setState] = useState<GlassistState>("hidden");
  const [reply, setReply] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [keepMounted, setKeepMounted] = useState(false);
  const frame = useRef<HTMLIFrameElement | null>(null);
  const ready = useRef<Window | null>(null);
  const current = useRef<GlassistState>("hidden");
  const bindFrame = useCallback((element: HTMLIFrameElement | null) => {
    frame.current = element;
    ready.current = null;
  }, []);

  function post(target: Window, packet: GlassistPacket) {
    const animationPacket = packet.type === "state_change"
      ? { type: packet.type, state: packet.state } : packet;
    target.postMessage({ source: "hestia-glasssist", packet: animationPacket }, "*");
  }

  useEffect(() => {
    function frameReady(event: MessageEvent) {
      const target = frame.current?.contentWindow;
      if (!target || event.source !== target || event.data?.source !== "glasssist-theme"
        || event.data?.type !== "ready") return;
      ready.current = target;
      post(target, { type: "state_change", state: current.current });
    }
    window.addEventListener("message", frameReady);
    return () => window.removeEventListener("message", frameReady);
  }, []);

  useEffect(() => {
    setTheme(undefined);
    setState("hidden");
    setReply("");
    setErrorMessage("");
    current.current = "hidden";
    if (!enabled) return;
    return connectGlassist(port, glasssist === "text", {
      theme: setTheme,
      packet(packet) {
        if (packet.type === "response_text") {
          if (current.current !== "hidden") setReply(packet.text);
          return;
        }
        const target = frame.current?.contentWindow;
        if (target && ready.current === target) post(target, packet);
        if (packet.type === "state_change") {
          if (packet.state === "listening" && current.current !== "listening") setReply("");
          if (packet.state === "error") setReply("");
          if (packet.state !== "hidden") setErrorMessage(packet.errorMessage ?? "");
          current.current = packet.state;
          setState(packet.state);
        }
      },
      disconnected() {
        current.current = "hidden";
        setState("hidden");
        setReply("");
        setErrorMessage("");
      },
    });
  }, [enabled, port, glasssist]);

  const active = enabled && !!theme && state !== "hidden";
  useEffect(() => {
    if (active) {
      setKeepMounted(true);
    } else {
      const timer = setTimeout(() => setKeepMounted(false), effects ? 560 : 0);
      return () => clearTimeout(timer);
    }
  }, [active, effects]);

  if (!enabled || !theme || (!active && !keepMounted)) return null;
  const isError = state === "error" || (state === "hidden" && !!errorMessage);
  const text = isError ? errorMessage
    : glasssist === "text" && (state === "responding" || state === "hidden") ? reply : "";
  const status = state === "hidden" ? "" : t(`glasssist.${state}`);
  const caption = isError ? "error" : text ? "reply" : "status";

  return (
    <div class={`glasssist-scene ${active ? "is-active" : "is-leaving"}${effects ? "" : " no-motion"}`}>
      <div class="glasssist-screen">
        <iframe
          key={`${theme.id}:${theme.version}`}
          ref={bindFrame}
          title="GLaSSIST"
          tabIndex={-1}
          sandbox="allow-scripts"
          srcDoc={theme.document}
        />
        <div class="glasssist-caption" aria-live="polite" aria-atomic="true">
          {(text || status) && <p class={`glasssist-line is-${caption}`}>{text || status}</p>}
        </div>
      </div>
      {effects && (
        <div key={active ? "enter" : "leave"} class="transit is-running glasssist-transition" aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => <i key={i} style={{ "--i": i }} />)}
        </div>
      )}
    </div>
  );
}
