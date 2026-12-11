// Data tiles read from HA with one-off calls (to-do items, the logbook), refetched on a trigger.
import { useEffect, useState } from "preact/hooks";
import { connection, status } from "./store";

/**
 * Runs `load` while connected and again whenever `trigger` changes (an entity's last change, say),
 * keeping the last good result; `failed` says the latest try did not work.
 */
export function useHaData<T>(key: string, trigger: string, load: (call: <R>(msg: Record<string, unknown>) => Promise<R>) => Promise<T>): { data: T | undefined; failed: boolean; reload(): void } {
  const [state, setState] = useState<{ key: string; data: T | undefined; failed: boolean }>({ key: "", data: undefined, failed: false });
  const [tick, setTick] = useState(0);
  const online = status.value === "ready";
  useEffect(() => {
    const conn = connection();
    if (!key || !conn || !online) return;
    let live = true;
    load(msg => conn.call(msg)).then(
      data => live && setState({ key, data, failed: false }),
      () => live && setState(s => ({ key, data: s.key === key ? s.data : undefined, failed: true })),
    );
    return () => {
      live = false;
    };
  }, [key, trigger, online, tick]);
  const shown = state.key === key ? state : { data: undefined, failed: false };
  return { ...shown, reload: () => setTick(n => n + 1) };
}
