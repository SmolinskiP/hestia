import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HaConnection, websocketUrl, type ConnStatus } from "../src/ha/connection";

class FakeSocket {
  static all: FakeSocket[] = [];
  sent: any[] = [];
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  closed = false;
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(JSON.parse(data));
  }
  close() {
    this.closed = true;
  }
  receive(msg: unknown) {
    this.onmessage?.({ data: JSON.stringify(msg) });
  }
  serverClose() {
    this.onclose?.();
  }
}

const make = () => new HaConnection("http://ha.local:8123/", "secret", u => new FakeSocket(u) as unknown as WebSocket);
const last = () => FakeSocket.all[FakeSocket.all.length - 1];

beforeEach(() => {
  FakeSocket.all = [];
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("HaConnection", () => {
  it("builds the websocket url", () => {
    expect(websocketUrl("https://ha.example.com/")).toBe("wss://ha.example.com/api/websocket");
    expect(websocketUrl(" http://10.0.0.2:8123 ")).toBe("ws://10.0.0.2:8123/api/websocket");
    expect(websocketUrl("homeassistant.local:8123")).toBe("ws://homeassistant.local:8123/api/websocket");
  });

  it("authenticates, calls and resubscribes after a reconnect", async () => {
    const conn = make();
    const statuses: ConnStatus[] = [];
    conn.onStatus(s => statuses.push(s));
    const events: unknown[] = [];
    conn.subscribe({ type: "subscribe_entities" }, e => events.push(e));
    conn.start();

    const ws = last();
    expect(ws.url).toBe("ws://ha.local:8123/api/websocket");
    ws.receive({ type: "auth_required", ha_version: "2026.12.1" });
    expect(ws.sent[0]).toEqual({ type: "auth", access_token: "secret" });
    ws.receive({ type: "auth_ok", ha_version: "2026.12.1" });
    expect(statuses).toEqual(["idle", "connecting", "ready"]);

    const sub = ws.sent[1];
    expect(sub.type).toBe("subscribe_entities");
    ws.receive({ id: sub.id, type: "result", success: true, result: null });
    ws.receive({ id: sub.id, type: "event", event: { a: {} } });
    expect(events).toHaveLength(1);

    const p = conn.call<{ ok: number }>({ type: "get_config" });
    const req = ws.sent[2];
    ws.receive({ id: req.id, type: "result", success: true, result: { ok: 1 } });
    await expect(p).resolves.toEqual({ ok: 1 });

    const failing = conn.call({ type: "call_service" });
    ws.receive({ id: ws.sent[3].id, type: "result", success: false, error: { code: "not_found", message: "nope" } });
    await expect(failing).rejects.toThrow("not_found");

    ws.serverClose();
    expect(statuses.at(-1)).toBe("disconnected");
    vi.advanceTimersByTime(1000);
    const ws2 = last();
    expect(ws2).not.toBe(ws);
    ws2.receive({ type: "auth_required" });
    ws2.receive({ type: "auth_ok" });
    expect(ws2.sent[1].type).toBe("subscribe_entities");
  });

  it("never retries a rejected token", () => {
    const conn = make();
    conn.start();
    last().receive({ type: "auth_required" });
    last().receive({ type: "auth_invalid", message: "bad" });
    vi.advanceTimersByTime(60000);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it("rejects calls while disconnected", async () => {
    await expect(make().call({ type: "ping" })).rejects.toThrow("not_connected");
  });
});
