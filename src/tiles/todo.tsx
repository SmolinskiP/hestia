import { useEffect, useState } from "preact/hooks";
import { askText, cancelAsk } from "../editor/Keyboard";
import { isUnavailable } from "../ha/entities";
import { connection, status } from "../ha/store";
import { t } from "../i18n";
import { TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

interface TodoItem {
  uid: string;
  summary: string;
  status: "needs_action" | "completed";
}

/** The list's items, pushed by HA whenever any of them changes (todo/item/subscribe). */
function useItems(id: string | undefined): TodoItem[] | undefined {
  const [items, setItems] = useState<{ id: string; list: TodoItem[] } | null>(null);
  // The connection is set up after the first render; its status re-renders the tile when it is.
  const conn = status.value === "idle" ? null : connection();
  useEffect(() => {
    if (!id || !conn) return;
    return conn.subscribe<{ items?: TodoItem[] }>({ type: "todo/item/subscribe", entity_id: id }, e => setItems({ id, list: Array.isArray(e?.items) ? e.items : [] }));
  }, [id, conn]);
  return items && items.id === id ? items.list : undefined;
}

function Items(props: { items: TodoItem[]; done: boolean; usable: boolean; tick(i: TodoItem): void }) {
  const list = props.items.filter(i => props.done || i.status === "needs_action");
  if (!list.length) return <div class="cal-empty">{t("todo.empty")}</div>;
  return (
    <div class="todo-list" onPointerDown={e => e.stopPropagation()}>
      {list.map(i => (
        <button
          key={i.uid}
          class={"todo-item" + (i.status === "completed" ? " is-done" : "")}
          disabled={!props.usable}
          onClick={e => {
            e.stopPropagation();
            props.tick(i);
          }}
        >
          <i class="todo-check" />
          <span>{i.summary}</span>
        </button>
      ))}
    </div>
  );
}

/** A to-do list (shopping list, tasks): open items you tick off with a click. */
function TodoTile({ tile, ent, ctx }: TileProps) {
  const usable = !ctx.readOnly && !isUnavailable(ent);
  const data = useItems(tile.entity);
  const tick = (i: TodoItem) => void ctx.act("update_item", { item: i.uid, status: i.status === "completed" ? "needs_action" : "completed" }).catch(() => {});
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class="tile--todo">
      {data ? <Items items={data} done={tile.options.done === true} usable={usable && supports(ent, UPDATE)} tick={tick} /> : <div class="cal-empty">…</div>}
    </TileFrame>
  );
}

// HA's TodoListEntityFeature bits.
const CREATE = 1;
const DELETE = 2;
const UPDATE = 4;

function supports(ent: TileProps["ent"], bit: number): boolean {
  const f = ent?.attributes.supported_features;
  return typeof f !== "number" || (f & bit) === bit;
}

function TodoDetails({ tile, ent, ctx }: TileProps) {
  const usable = !ctx.readOnly && !isUnavailable(ent);
  // The keyboard's question goes away with this window.
  useEffect(() => cancelAsk, []);
  const data = useItems(tile.entity);
  const tick = (i: TodoItem) => void ctx.act("update_item", { item: i.uid, status: i.status === "completed" ? "needs_action" : "completed" }).catch(() => {});
  const add = async () => {
    const text = (await askText(t("todo.add")))?.trim();
    if (text) ctx.act("add_item", { item: text }).catch(() => {});
  };
  return (
    <div class="details-todo">
      <Items items={data ?? []} done={true} usable={usable && supports(ent, UPDATE)} tick={tick} />
      <div class="details-chips">
        {supports(ent, CREATE) && (
          <button class="chip" disabled={!usable} onClick={add}>
            + {t("todo.add")}
          </button>
        )}
        {supports(ent, DELETE) && data?.some(i => i.status === "completed") && (
          <button class="chip" disabled={!usable} onClick={() => void ctx.act("remove_completed_items").catch(() => {})}>
            {t("todo.clear_done")}
          </button>
        )}
      </div>
    </div>
  );
}

export const todoTile: TileType = {
  type: "todo",
  label: "tile.type.todo",
  description: "tile.desc.todo",
  domains: ["todo"],
  defaultSize: { w: 4, h: 3 },
  options: [{ key: "done", label: "editor.opt.show_done", kind: "bool", default: false }],
  services: ["update_item", "add_item", "remove_completed_items"],
  Component: TodoTile,
  Details: TodoDetails,
};
