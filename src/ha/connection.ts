export type ConnStatus = "idle" | "connecting" | "ready" | "disconnected" | "auth_invalid";

export interface HaError { code: string; message: string }

export class HaCallError extends Error {
  constructor(public readonly error: HaError) {
    super(`${error.code}: ${error.message}`);
  }
}

export type Unsubscribe = () => void;

/** What the app needs from Home Assistant. The real WebSocket client and the demo both implement it. */
export interface Connection {
  readonly haVersion: string;
  start(): void;
  stop(): void;
  call<T = unknown>(msg: Record<string, unknown>): Promise<T>;
  /** Subscribes now and again after every reconnect. */
  subscribe<E = unknown>(msg: Record<string, unknown>, onEvent: (event: E) => void): Unsubscribe;
  onStatus(cb: (status: ConnStatus) => void): Unsubscribe;
}

interface Sub {
  msg: Record<string, unknown>;
  onEvent: (event: any) => void;
  id: number | null;
}

interface Pending {
  resolve: (v: any) => void;
  reject: (e: Error) => void;
}

type SocketFactory = (url: string) => WebSocket;

/** The HA address as http(s)://host[:port], for images and camera pictures. */
export function httpBase(haUrl: string): string {
  let url = haUrl.trim().replace(/\/+$/, "");
  if (!/^(https?|wss?):\/\//i.test(url)) url = "http://" + url;
  return url.replace(/^ws/i, "http");
}

export function websocketUrl(haUrl: string): string {
  let url = haUrl.trim().replace(/\/+$/, "");
  if (!/^(https?|wss?):\/\//i.test(url)) url = "http://" + url;
  return url.replace(/^http/i, "ws") + "/api/websocket";
}

const PONG_TIMEOUT_MS = 10000;

export class HaConnection implements Connection {
  haVersion = "";
  private ws: WebSocket | null = null;
  private nextId = 1;
  private pending = new Map<number, Pending>();
  private subs = new Set<Sub>();
  private subById = new Map<number, Sub>();
  private statusCbs = new Set<(s: ConnStatus) => void>();
  private status: ConnStatus = "idle";
  private retryMs = 1000;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private pingTimer: ReturnType<typeof setInterval> | undefined;
  private stopped = true;

  constructor(
    private readonly url: string,
    private readonly token: string,
    private readonly socket: SocketFactory = u => new WebSocket(u),
  ) {}

  start() {
    this.stopped = false;
    this.open();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.retryTimer);
    this.drop();
    this.setStatus("idle");
  }

  onStatus(cb: (s: ConnStatus) => void): Unsubscribe {
    this.statusCbs.add(cb);
    cb(this.status);
    return () => this.statusCbs.delete(cb);
  }

  call<T>(msg: Record<string, unknown>): Promise<T> {
    if (this.status !== "ready" || !this.ws) return Promise.reject(new HaCallError({ code: "not_connected", message: "Not connected" }));
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws!.send(JSON.stringify({ ...msg, id }));
    });
  }

  subscribe<E>(msg: Record<string, unknown>, onEvent: (e: E) => void): Unsubscribe {
    const sub: Sub = { msg, onEvent, id: null };
    this.subs.add(sub);
    if (this.status === "ready") this.sendSub(sub);
    return () => {
      this.subs.delete(sub);
      if (sub.id !== null) {
        this.subById.delete(sub.id);
        if (this.status === "ready") this.call({ type: "unsubscribe_events", subscription: sub.id }).catch(() => {});
      }
    };
  }

  private sendSub(sub: Sub) {
    const id = this.nextId++;
    sub.id = id;
    this.subById.set(id, sub);
    this.pending.set(id, {
      resolve: () => {},
      reject: e => console.warn("subscription failed", sub.msg.type, e.message),
    });
    this.ws!.send(JSON.stringify({ ...sub.msg, id }));
  }

  private setStatus(s: ConnStatus) {
    if (s === this.status) return;
    this.status = s;
    for (const cb of this.statusCbs) cb(s);
  }

  private open() {
    this.drop();
    this.setStatus("connecting");
    let ws: WebSocket;
    try {
      ws = this.socket(websocketUrl(this.url));
    } catch {
      this.setStatus("disconnected");
      this.scheduleRetry();
      return;
    }
    this.ws = ws;
    ws.onmessage = ev => this.onMessage(JSON.parse(ev.data));
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.drop();
      if (this.status !== "auth_invalid") {
        this.setStatus("disconnected");
        this.scheduleRetry();
      }
    };
  }

  private drop() {
    clearInterval(this.pingTimer);
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onclose = null;
      ws.onmessage = null;
      try { ws.close(); } catch { /* already closed */ }
    }
    for (const p of this.pending.values()) p.reject(new HaCallError({ code: "disconnected", message: "Connection lost" }));
    this.pending.clear();
    this.subById.clear();
    for (const s of this.subs) s.id = null;
  }

  private scheduleRetry() {
    if (this.stopped) return;
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => this.open(), this.retryMs);
    this.retryMs = Math.min(this.retryMs * 2, 30000);
  }

  /** A half-open socket (sleep, network change) never answers: treat a missing pong as a drop. */
  private ping() {
    const ws = this.ws;
    const timeout = setTimeout(() => {
      if (this.ws !== ws || !ws) return;
      this.drop();
      this.setStatus("disconnected");
      this.scheduleRetry();
    }, PONG_TIMEOUT_MS);
    this.call({ type: "ping" }).then(() => clearTimeout(timeout), () => clearTimeout(timeout));
  }

  private onMessage(msg: any) {
    switch (msg.type) {
      case "auth_required":
        this.haVersion = msg.ha_version;
        this.ws!.send(JSON.stringify({ type: "auth", access_token: this.token }));
        return;
      case "auth_ok":
        this.haVersion = msg.ha_version;
        this.retryMs = 1000;
        for (const s of this.subs) this.sendSub(s);
        this.setStatus("ready");
        this.pingTimer = setInterval(() => this.ping(), 30000);
        return;
      case "auth_invalid":
        // Never retry a rejected token: Home Assistant counts every attempt as a failed login.
        this.setStatus("auth_invalid");
        this.stopped = true;
        this.drop();
        return;
      case "event": {
        const sub = this.subById.get(msg.id);
        if (sub) sub.onEvent(msg.event);
        return;
      }
      case "result":
      case "pong": {
        const p = this.pending.get(msg.id);
        if (!p) return;
        this.pending.delete(msg.id);
        if (msg.type === "pong" || msg.success) p.resolve(msg.result);
        else p.reject(new HaCallError(msg.error ?? { code: "unknown", message: "Unknown error" }));
        return;
      }
    }
  }
}
