const protocol = "/wallpaper/v1";

export type GlassistState = "hidden" | "listening" | "processing" | "responding" | "error";
export type GlassistPacket =
  | { type: "state_change"; state: GlassistState; errorMessage?: string }
  | { type: "audio_data"; fft: number[]; rms: number }
  | { type: "response_text"; text: string };

export interface GlassistTheme {
  id: string;
  version: string;
  document: string;
}

interface GlassistListener {
  theme: (theme: GlassistTheme) => void;
  packet: (packet: GlassistPacket) => void;
  disconnected: () => void;
}

function isState(value: unknown): value is GlassistState {
  return value === "hidden" || value === "listening" || value === "processing"
    || value === "responding" || value === "error";
}

export function connectGlassist(port: number, reply: boolean, listener: GlassistListener) {
  const host = `127.0.0.1:${port}`;
  let socket: WebSocket;
  let pending: AbortController | undefined;
  let retry: ReturnType<typeof setTimeout>;
  let cached: GlassistTheme | undefined;
  let retryMs = 1000;
  let stopped = false;

  function connect() {
    let requested = "";
    socket = new WebSocket(`ws://${host}${protocol}/events?text=${Number(reply)}`);
    const connection = socket;
    connection.addEventListener("message", async ({ data }) => {
      if (stopped || connection !== socket || typeof data !== "string") return;
      let packet;
      try { packet = JSON.parse(data); } catch { return; }
      if (!packet || typeof packet !== "object") return;
      switch (packet.type) {
        case "state_change":
          if (isState(packet.state)) {
            const errorMessage = reply && packet.state === "error" && typeof packet.errorMessage === "string"
              ? packet.errorMessage : undefined;
            listener.packet({ type: packet.type, state: packet.state, errorMessage });
          }
          break;
        case "audio_data":
          if (Array.isArray(packet.fft) && Number.isFinite(packet.rms)) {
            listener.packet({ type: packet.type, fft: packet.fft, rms: packet.rms });
          }
          break;
        case "response_text":
          if (reply && typeof packet.text === "string") {
            listener.packet({ type: packet.type, text: packet.text });
          }
          break;
        case "theme_change": {
          const { id, version } = packet;
          if (typeof id !== "string" || !/^[a-z0-9-]+$/.test(id)) return;
          if (typeof version !== "string" || !/^[a-f0-9]{16}$/.test(version)) return;
          const key = `${id}:${version}`;
          if (key === requested) return;
          requested = key;
          pending?.abort();
          // A superseded download must not count as a failure that closes this socket.
          pending = undefined;
          if (cached?.id === id && cached.version === version) {
            retryMs = 1000;
            listener.theme(cached);
            return;
          }
          const controller = new AbortController();
          pending = controller;
          const timeout = setTimeout(() => controller.abort(), 5000);
          try {
            const response = await fetch(`http://${host}${protocol}/themes/${id}?v=${version}`, {
              signal: controller.signal,
              credentials: "omit",
              referrerPolicy: "no-referrer",
            });
            if (!response.ok) throw new Error(`Theme HTTP ${response.status}`);
            const document = await response.text();
            if (!controller.signal.aborted && connection === socket) {
              retryMs = 1000;
              cached = { id, version, document };
              listener.theme(cached);
            }
          } catch {
            if (pending === controller && connection.readyState === WebSocket.OPEN) {
              connection.close(4000, "Theme download failed");
            }
          } finally {
            clearTimeout(timeout);
          }
        }
      }
    });
    connection.addEventListener("close", () => {
      if (stopped || connection !== socket) return;
      pending?.abort();
      pending = undefined;
      listener.disconnected();
      retry = setTimeout(connect, retryMs);
      retryMs = Math.min(30000, retryMs * 2);
    });
  }

  connect();
  return () => {
    stopped = true;
    clearTimeout(retry);
    pending?.abort();
    socket.close();
  };
}
