import type { Board } from "./model";

export interface Target {
  value: string;
  label: string;
  /** Group: this board's views first, then other boards. */
  board: boolean;
}

/** Where a navigation tile can lead: views of the current board, then other boards. */
export function targets(boards: Board[], current: Board | null): Target[] {
  const out: Target[] = [];
  for (const v of current?.views ?? []) out.push({ value: `view:${v.id}`, label: v.name, board: false });
  for (const b of boards) if (b.id !== current?.id) out.push({ value: `board:${b.id}`, label: b.name, board: true });
  return out;
}

export function targetLabel(boards: Board[], current: Board | null, target: string): string | undefined {
  const [kind, rest = ""] = target.split(":");
  if (kind === "view") return current?.views.find(v => v.id === rest)?.name;
  if (kind === "board") return boards.find(b => b.id === rest.split("/")[0])?.name;
  return undefined;
}
