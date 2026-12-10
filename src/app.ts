import { signal } from "@preact/signals";
import { boardEntities, pickBoard, type Board, type Config } from "./config/model";
import { buildStarterBoard } from "./config/starter";
import { loadConfig, watchConfig } from "./config/storage";
import { HaConnection, type Connection, type Unsubscribe } from "./ha/connection";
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
  let firstReady = true;
  cleanups.push(
    conn.onStatus(async s => {
      if (myRun !== run) return;
      if (s === "auth_invalid") step(0, { state: "fail", result: t("boot.fail") });
      if (s !== "ready") return;
      if (firstReady) step(0, { state: "ok", result: demo ? "OK" : `HA ${conn.haVersion}` });
      await loadMeta(conn, opts.language);
      if (myRun !== run) return;
      if (firstReady) {
        firstReady = false;
        await loadBoard(conn, opts.board, myRun);
      }
    }),
  );
  attach(conn);
  cleanups.push(() => detach());
}

async function loadBoard(conn: Connection, wanted: string, myRun: number) {
  let cfg: Config | null = null;
  try {
    cfg = await loadConfig(conn);
  } catch (e) {
    console.warn("config load failed", e);
  }
  if (myRun !== run) return;
  config.value = cfg;

  let b = cfg ? pickBoard(cfg, wanted) ?? null : null;
  isStarterBoard.value = !b;
  if (!b) {
    // No saved configuration yet: a starter board from the user's areas (not saved until edited).
    const states = await conn.call<HassEntity[]>({ type: "get_states" }).catch(() => []);
    if (myRun !== run) return;
    b = buildStarterBoard({ name: t("board.starter"), states, areas: areas.value, devices: devices.value, registry: entityRegistry.value });
  }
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
        isStarterBoard.value = false;
        showBoard(nb);
      }
    }),
  );
}

