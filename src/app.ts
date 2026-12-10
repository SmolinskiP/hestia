import { signal } from "@preact/signals";
import { boardEntities, pickBoard, type Board, type Config } from "./config/model";
import { buildStarterBoard } from "./config/starter";
import { loadConfig, watchConfig } from "./config/storage";
import { HaCallError, HaConnection, type Connection, type Unsubscribe } from "./ha/connection";
import { DemoConnection } from "./ha/demo";
import type { HassEntity } from "./ha/entities";
import { areas, attach, detach, devices, entityCount, entityRegistry, loadMeta, watchEntities } from "./ha/store";
import { t } from "./i18n";

export type Mode = "setup" | "demo" | "live";

export interface BootStep {
  label: string;
  result?: string;
  state: "wait" | "ok" | "fail";
}

export const mode = signal<Mode>("setup");
export const config = signal<Config | null>(null);
export const board = signal<Board | null>(null);
export const isStarterBoard = signal(false);
export const bootSteps = signal<BootStep[]>([]);
export const bootDone = signal(false);

let run = 0;
let cleanups: Unsubscribe[] = [];
/** Saved boards were cleared elsewhere and the starter board could not be built yet. */
let fallbackPending = false;

function step(i: number, patch: Partial<BootStep>) {
  const next = [...bootSteps.value];
  next[i] = { ...next[i], ...patch };
  bootSteps.value = next;
}

function showBoard(b: Board | null) {
  board.value = b;
  watchEntities(b ? boardEntities(b) : []);
}

/** (Re)starts everything for the given connection settings. */
export async function start(opts: { haurl: string; hatoken: string; board: string; language: string }) {
  const myRun = ++run;
  for (const c of cleanups) c();
  cleanups = [];
  detach();
  board.value = null;
  config.value = null;
  bootDone.value = false;
  fallbackPending = false;

  if (opts.haurl && !opts.hatoken) {
    mode.value = "setup";
    bootSteps.value = [];
    bootDone.value = true;
    return;
  }

  const demo = !opts.haurl;
  mode.value = demo ? "demo" : "live";
  bootSteps.value = [
    { label: demo ? t("boot.demo") : t("boot.ha"), state: "wait" },
    { label: t("boot.entities"), state: "wait" },
    { label: t("boot.board"), state: "wait" },
  ];

  const conn: Connection = demo ? new DemoConnection(opts.language) : new HaConnection(opts.haurl, opts.hatoken);
  let boardLoaded = false;
  cleanups.push(
    conn.onStatus(async s => {
      if (myRun !== run) return;
      if (s === "auth_invalid") step(0, { state: "fail", result: t("boot.fail") });
      if (s !== "ready") return;
      if (!boardLoaded) step(0, { state: "ok", result: demo ? "OK" : `HA ${conn.haVersion}` });
      await loadMeta(conn, opts.language);
      if (myRun !== run) return;
      if (fallbackPending) fallBackToStarter(conn, myRun);
      if (boardLoaded) return;
      // A drop during loading leaves boardLoaded false, so the next "ready" tries again.
      boardLoaded = await loadBoard(conn, opts.board, myRun);
    }),
  );
  // Unreachable HA (wrong address, HA down): stop waiting in the boot screen; the status line keeps retrying.
  const unreachable = setTimeout(() => {
    if (myRun !== run || bootSteps.value[0]?.state !== "wait") return;
    step(0, { state: "fail", result: t("boot.unreachable") });
    bootDone.value = true;
  }, 8000);
  cleanups.push(() => clearTimeout(unreachable));
  attach(conn);
  cleanups.push(() => detach());
}

const lostConnection = (e: unknown) => e instanceof HaCallError && (e.error.code === "not_connected" || e.error.code === "disconnected");

/** Returns false when the connection dropped meanwhile (try again on the next "ready"). */
async function loadBoard(conn: Connection, wanted: string, myRun: number): Promise<boolean> {
  let cfg: Config | null = null;
  try {
    cfg = await loadConfig(conn);
  } catch (e) {
    if (lostConnection(e)) return false;
    console.warn("config load failed", e);
  }
  if (myRun !== run) return false;
  config.value = cfg;

  let b = cfg ? pickBoard(cfg, wanted) ?? null : null;
  const fromStarter = !b;
  if (!b) {
    const starter = await starterBoard(conn);
    if (starter === null) return false;
    if (myRun !== run) return false;
    b = starter;
  }
  isStarterBoard.value = fromStarter;
  showBoard(b);
  step(2, { state: "ok", result: b.name.toUpperCase() });

  // The entities step completes when the first subscription batch arrives.
  const ids = boardEntities(b).length;
  const since = Date.now();
  const check = () => {
    if (myRun !== run) return;
    // Entities missing from HA never arrive, so stop waiting after a moment.
    if (entityCount.value >= ids || Date.now() - since > 3000) {
      step(1, { state: "ok", result: String(entityCount.value) });
      bootDone.value = true;
    } else setTimeout(check, 50);
  };
  check();

  cleanups.push(
    watchConfig(conn, next => {
      if (myRun !== run) return;
      config.value = next;
      const nb = next ? pickBoard(next, wanted) : null;
      if (nb) {
        fallbackPending = false;
        isStarterBoard.value = false;
        showBoard(nb);
      } else if (!isStarterBoard.value) {
        // Saved boards were cleared elsewhere: fall back to the starter board here too.
        fallbackPending = true;
        fallBackToStarter(conn, myRun);
      }
    }),
  );
  return true;
}

function fallBackToStarter(conn: Connection, myRun: number) {
  starterBoard(conn).then(sb => {
    if (!sb || myRun !== run || !fallbackPending) return;
    fallbackPending = false;
    isStarterBoard.value = true;
    showBoard(sb);
  });
}

/** No saved configuration yet: a starter board from the user's areas (not saved until edited). Null = connection lost. */
async function starterBoard(conn: Connection): Promise<Board | null> {
  let states: HassEntity[];
  try {
    states = await conn.call<HassEntity[]>({ type: "get_states" });
  } catch (e) {
    if (lostConnection(e)) return null;
    states = [];
  }
  return buildStarterBoard({ name: t("board.starter"), states, areas: areas.value, devices: devices.value, registry: entityRegistry.value });
}

