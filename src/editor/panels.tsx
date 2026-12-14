import { effect, signal } from "@preact/signals";
import { seriesLabels } from "../tiles/chart";
import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import { config } from "../app";
import { DEFAULT_HEADER, MAX_TILE_ROWS, normalizeHeader, normalizePopup, type Header, type Popup, type Tile } from "../config/model";
import { targets } from "../config/targets";
import { domainOf, type HassEntity } from "../ha/entities";
import { areas, connection, devices, entity, entityRegistry, weatherIds } from "../ha/store";
import { t, type MsgKey } from "../i18n";
import { play } from "../sound";
import { getTheme, themes, themeValues, type Theme, type ThemeOption, type ThemeValues } from "../themes";
import { fromHsl, parseHex, toHex, toHsl } from "../themes/color";
import { defaultAction } from "../tiles/button";
import { actionLabel, attrLabel, HIDDEN_ATTRS } from "../tiles/common";
import { allowedServices, tileType, tileTypes } from "../tiles/registry";
import type { TileType } from "../tiles/types";
import { bootReplay } from "../ui/Boot";
import { Slider } from "../ui/Slider";
import { askText, cancelAsk } from "./Keyboard";
import { addBoard, addTile, deleteBoard, deleteTile, newTile, renameBoard, updateSection, updateTile } from "./ops";
import { showPopup } from "../ui/Popup";
import { firesOnRun } from "../ui/popupTrigger";
import { change, changeBoard, draft, editBoardId, editedBoard, editing } from "./state";

export type PanelState = { kind: "tile"; view: string; section: string; tile?: string } | { kind: "settings" } | { kind: "boards" } | { kind: "popup"; view: string; section: string };
export const panel = signal<PanelState | null>(null);

// When an edit session ends (saved, cancelled, or the connection restarted), no window or keyboard survives it.
effect(() => {
  if (editing.value) return;
  panel.value = null;
  cancelAsk();
});

const closePanel = () => {
  play("close");
  panel.value = null;
};

export function openPanel(p: PanelState) {
  play("open");
  panel.value = p;
}

/** The editor's windows (over the board column) and the keyboard above them. */
export function EditorLayer() {
  const p = panel.value;
  return (
    <>
      {p?.kind === "tile" && <TileEditor key={`${p.view}/${p.section}/${p.tile ?? "new"}`} view={p.view} section={p.section} tileId={p.tile} />}
      {p?.kind === "settings" && <SettingsPanel />}
      {p?.kind === "boards" && <BoardsPanel />}
      {p?.kind === "popup" && <PopupEditor key={`${p.view}/${p.section}`} view={p.view} section={p.section} />}
    </>
  );
}

function Panel(props: { title: string; class?: string; children: ComponentChildren; foot?: ComponentChildren }) {
  return (
    <div class="details-scrim" onPointerDown={e => e.target === e.currentTarget && closePanel()}>
      <div class={`details details--editor ${props.class ?? ""}`}>
        <div class="details-head">
          <span class="sq" />
          <span class="details-title">{props.title}</span>
          <button class="details-close" onClick={closePanel} aria-label={t("details.close")} />
        </div>
        <div class="details-body">{props.children}</div>
        {props.foot && <div class="ed-foot">{props.foot}</div>}
      </div>
    </div>
  );
}

function Row(props: { label: string; children: ComponentChildren }) {
  return (
    <div class="ed-row">
      <span class="details-label">{props.label}</span>
      <div class="ed-row-value">{props.children}</div>
    </div>
  );
}

function Chips<T extends string | boolean>(props: { value: T; options: { value: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <div class="details-chips">
      {props.options.map(o => (
        <button key={String(o.value)} class={"chip" + (o.value === props.value ? " is-active" : "")} onClick={() => props.onPick(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Stepper(props: { value: number | string; onMinus: () => void; onPlus: () => void; minusOff?: boolean; plusOff?: boolean }) {
  return (
    <span class="ed-stepper">
      <button class="ed-btn ed-icon" disabled={props.minusOff} onClick={props.onMinus}>
        −
      </button>
      <span class="ed-stepper-value">{props.value}</span>
      <button class="ed-btn ed-icon" disabled={props.plusOff} onClick={props.onPlus}>
        +
      </button>
    </span>
  );
}

// ---------- tile editor ----------

function TileEditor({ view, section, tileId }: { view: string; section: string; tileId?: string }) {
  const existing = tileId ? editedBoard.value?.views.find(v => v.id === view)?.sections.find(s => s.id === section)?.tiles.find(x => x.id === tileId) : undefined;
  const [work, setWork] = useState<Tile | null>(existing ? structuredClone(existing) : null);
  const maxW = editedBoard.value?.tileColumns ?? 4;
  const [step, setStep] = useState<"type" | "entity" | "options" | "extra">(existing ? "options" : "type");
  const [pickKey, setPickKey] = useState("");

  const pickType = (type: string) => {
    const tt = tileType(type);
    // A tile not saved yet takes the new type's starting options; saved tiles keep theirs.
    const next: Tile = work ? { ...structuredClone(work), type, ...(existing ? {} : { options: { ...tt.newOptions, ...work.options } }) } : newTile(type);
    if (tt.needsEntity === false || (next.entity && tt.domains && !tt.domains.includes(domainOf(next.entity)))) next.entity = undefined;
    setWork(next);
    setStep(tt.needsEntity === false || next.entity ? "options" : "entity");
  };

  if (step === "type" || !work) {
    return (
      <Panel title={t("editor.pick_type")}>
        <div class="ed-types">
          {[...tileTypes.values()].map(tt => (
            <button key={tt.type} class={"ed-type" + (work?.type === tt.type ? " is-active" : "")} onClick={() => pickType(tt.type)}>
              <span class="ed-type-name">{t(tt.label)}</span>
              <span class="ed-type-desc">{t(tt.description)}</span>
            </button>
          ))}
        </div>
      </Panel>
    );
  }

  const type = tileType(work.type);
  if (step === "entity") {
    return (
      <Panel title={t("editor.pick_entity")} class="details--picker">
        <EntityPicker
          domains={type.domains}
          current={work.entity}
          onPick={id => {
            setWork({ ...work, entity: id });
            setStep("options");
          }}
        />
      </Panel>
    );
  }

  const set = (fn: (tile: Tile) => void) => {
    const next = structuredClone(work);
    fn(next);
    setWork(next);
  };
  if (step === "extra") {
    const have = Array.isArray(work.options[pickKey]) ? (work.options[pickKey] as string[]) : [];
    return (
      <Panel title={t("editor.pick_entity")} class="details--picker">
        <EntityPicker
          domains={type.domains}
          onPick={id => {
            if (id !== work.entity && !have.includes(id)) set(x => (x.options[pickKey] = [...have, id]));
            setStep("options");
          }}
        />
      </Panel>
    );
  }
  const name = typeof work.options.name === "string" ? work.options.name : "";
  const ok = (type.needsEntity === false || !!work.entity) && !(type.options ?? []).some(o => (o.kind === "target" || o.kind === "text") && !work.options[o.key]);
  const commit = () => {
    // A button keeps the action it shows, so later feature changes cannot reinterpret it.
    const known = work.entity ? (entity(work.entity).value ?? allStates.value?.find(e => e.entity_id === work.entity)) : undefined;
    const shown = work.type === "button" && !work.options.action ? defaultAction(work.entity, known) : undefined;
    if (shown) work.options.action = shown;
    if (existing) updateTile({ view, section, tile: existing.id }, tile => Object.assign(tile, work));
    else addTile(view, section, work);
    closePanel();
  };
  return (
    <Panel
      title={existing ? t("editor.tile_edit") : t("editor.tile_add")}
      foot={
        <>
          {existing && (
            <button
              class="ed-btn ed-danger"
              onClick={() => {
                deleteTile({ view, section, tile: existing.id });
                closePanel();
              }}
            >
              {t("editor.delete")}
            </button>
          )}
          <span class="ed-spacer" />
          <button class="ed-btn" onClick={closePanel}>
            {t("editor.cancel")}
          </button>
          <button class="ed-btn ed-primary" disabled={!ok} onClick={commit}>
            {existing ? t("editor.ok") : t("editor.add")}
          </button>
        </>
      }
    >
      <Row label={t("editor.type")}>
        <span>{t(type.label)}</span>
        <button class="ed-btn" onClick={() => setStep("type")}>
          {t("editor.change")}
        </button>
      </Row>
      {type.needsEntity !== false && (
        <Row label={t("editor.entity")}>
          <span class="ed-ellipsis">{work.entity ? entityLabel(work.entity) : "—"}</span>
          <button class="ed-btn" onClick={() => setStep("entity")}>
            {t("editor.change")}
          </button>
        </Row>
      )}
      <Row label={t("editor.tile_name")}>
        <span class="ed-ellipsis">{name || t("editor.name_auto")}</span>
        <button
          class="ed-btn"
          onClick={async () => {
            const v = await askText(t("editor.tile_name"), name);
            if (v !== null) set(tile => (v ? (tile.options.name = v) : delete tile.options.name));
          }}
        >
          {t("editor.change")}
        </button>
      </Row>
      <Row label={t("editor.size")}>
        <Stepper
          value={`${Math.min(work.size.w, maxW)}`}
          minusOff={work.size.w <= 1}
          plusOff={work.size.w >= maxW}
          onMinus={() => set(x => (x.size.w = Math.max(1, Math.min(x.size.w, maxW) - 1)))}
          onPlus={() => set(x => (x.size.w = Math.min(maxW, x.size.w + 1)))}
        />
        <span class="ed-times">×</span>
        <Stepper
          value={`${work.size.h}`}
          minusOff={work.size.h <= 1}
          plusOff={work.size.h >= MAX_TILE_ROWS}
          onMinus={() => set(x => (x.size.h = Math.max(1, x.size.h - 1)))}
          onPlus={() => set(x => (x.size.h = Math.min(MAX_TILE_ROWS, x.size.h + 1)))}
        />
      </Row>
      <OptionRows
        type={type}
        work={work}
        set={set}
        onAddEntity={key => {
          setPickKey(key);
          setStep("extra");
        }}
      />
    </Panel>
  );
}

function OptionRows(props: { type: TileType; work: Tile; set: (fn: (tile: Tile) => void) => void; onAddEntity: (key: string) => void }) {
  const { type, work, set } = props;
  const ent = work.entity ? (entity(work.entity).value ?? allStates.value?.find(e => e.entity_id === work.entity)) : undefined;
  const attrKeys = (numeric: boolean) =>
    Object.entries(ent?.attributes ?? {})
      .filter(([k, v]) => !HIDDEN_ATTRS.has(k) && v !== null && typeof v !== "object" && (!numeric || typeof v === "number"))
      .map(([k]) => k);
  return (
    <>
      {(type.options ?? []).map(o => {
        const value = work.options[o.key] ?? o.default;
        const setOpt = (v: unknown) => set(x => (v === undefined ? delete x.options[o.key] : (x.options[o.key] = v)));
        const label = t(o.label);
        switch (o.kind) {
          case "bool":
            return (
              <Row key={o.key} label={label}>
                <Chips value={value === true} options={[{ value: true, label: t("editor.on") }, { value: false, label: t("editor.off") }]} onPick={setOpt} />
              </Row>
            );
          case "choice":
            return (
              <Row key={o.key} label={label}>
                <Chips value={String(value ?? "")} options={(o.choices ?? []).map(c => ({ value: c.value, label: t(c.label) }))} onPick={setOpt} />
              </Row>
            );
          case "number": {
            const n = typeof work.options[o.key] === "number" ? (work.options[o.key] as number) : undefined;
            const shown = n ?? (typeof o.default === "number" ? o.default : undefined);
            const step = o.step ?? 1;
            const clampN = (v: number) => Math.min(o.max ?? Infinity, Math.max(o.min ?? -Infinity, v));
            return (
              <Row key={o.key} label={label}>
                <span class="ed-stepper">
                  <button class="ed-btn ed-icon" onClick={() => setOpt(clampN((shown ?? 0) - step))}>
                    −
                  </button>
                  <button
                    class="ed-btn ed-stepper-value"
                    onClick={async () => {
                      const v = await askText(label, shown === undefined ? "" : String(shown));
                      if (v === null) return;
                      const parsed = parseFloat(v.replace(",", "."));
                      setOpt(v.trim() === "" && o.optional ? undefined : Number.isFinite(parsed) ? clampN(parsed) : n);
                    }}
                  >
                    {shown === undefined ? t("editor.auto") : String(shown)}
                  </button>
                  <button class="ed-btn ed-icon" onClick={() => setOpt(clampN((shown ?? 0) + step))}>
                    +
                  </button>
                </span>
                {o.optional && n !== undefined && (
                  <button class="ed-btn" onClick={() => setOpt(undefined)}>
                    {t("editor.auto")}
                  </button>
                )}
              </Row>
            );
          }
          case "text":
            return (
              <Row key={o.key} label={label}>
                <span class="ed-ellipsis">{typeof value === "string" && value ? value : "—"}</span>
                <button
                  class="ed-btn"
                  onClick={async () => {
                    const v = await askText(label, typeof value === "string" ? value : "");
                    if (v !== null) setOpt(v || undefined);
                  }}
                >
                  {t("editor.change")}
                </button>
              </Row>
            );
          case "attr":
            return (
              <Row key={o.key} label={label}>
                <Chips value={String(value ?? "")} options={[{ value: "", label: t("editor.state") }, ...attrKeys(!!o.numeric).map(k => ({ value: k, label: attrLabel(k) }))]} onPick={v => setOpt(v || undefined)} />
              </Row>
            );
          case "attrs": {
            const list = Array.isArray(value) ? (value as unknown[]).filter((k): k is string => typeof k === "string") : [];
            const keys = [...new Set([...list, ...attrKeys(false)])];
            return (
              <div key={o.key} class="ed-targets">
                <span class="details-label">{label}</span>
                <div class="details-chips">
                  {keys.map(k => (
                    <button key={k} class={"chip" + (list.includes(k) ? " is-active" : "")} onClick={() => setOpt(list.includes(k) ? list.filter(x => x !== k) : [...list, k])}>
                      {attrLabel(k)}
                    </button>
                  ))}
                  {!keys.length && <span class="ed-sub">—</span>}
                </div>
              </div>
            );
          }
          case "action": {
            const services = work.entity ? allowedServices(type, domainOf(work.entity), ent) : [];
            const saved = typeof work.options[o.key] === "string" ? (work.options[o.key] as string) : "";
            const current = saved || defaultAction(work.entity, ent) || services[0];
            // A saved action the device no longer supports is shown as such, not replaced.
            const lost = !!current && !services.includes(current);
            return (
              <Row key={o.key} label={label}>
                <Chips value={current ?? ""} options={services.map(sv => ({ value: sv, label: actionLabel(sv) }))} onPick={setOpt} />
                {lost && <span class="ed-sub ed-warn-text">{t("editor.action_unsupported", { action: actionLabel(current) })}</span>}
              </Row>
            );
          }
          case "entities": {
            const list = Array.isArray(value) ? (value as string[]) : [];
            return (
              <div key={o.key} class="ed-targets">
                <span class="details-label">{label}</span>
                {list.map(id => (
                  <div class="ed-row" key={id}>
                    <span class="ed-ellipsis">{entityLabel(id)}</span>
                    <button
                      class="ed-btn ed-icon ed-danger"
                      onClick={() =>
                        set(x => {
                          x.options[o.key] = list.filter(y => y !== id);
                          const own = x.options.labels;
                          if (own && typeof own === "object" && !Array.isArray(own)) delete (own as Record<string, unknown>)[id];
                        })
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}
                {list.length < (o.count ?? 3) && (
                  <button class="ed-btn" onClick={() => props.onAddEntity(o.key)}>
                    {t("editor.add_entity")}
                  </button>
                )}
              </div>
            );
          }
          case "labels": {
            const own = seriesLabels(value);
            const extra = Array.isArray(work.options.entities) ? (work.options.entities as string[]) : [];
            const series = [...new Set([work.entity, ...extra].filter((x): x is string => !!x))];
            if (series.length < 2) return null;
            return (
              <div key={o.key} class="ed-targets">
                <span class="details-label">{label}</span>
                {series.map(id => (
                  <div class="ed-row" key={id}>
                    <span class="ed-ellipsis">{own[id] || entityLabel(id)}</span>
                    <button
                      class="ed-btn"
                      onClick={async () => {
                        const v = await askText(entityLabel(id), own[id] ?? "");
                        if (v === null) return;
                        const next = { ...own, [id]: v.trim() };
                        if (!next[id]) delete next[id];
                        setOpt(Object.keys(next).length ? next : undefined);
                      }}
                    >
                      {t("editor.change")}
                    </button>
                  </div>
                ))}
              </div>
            );
          }
          case "target": {
            const all = targets(draft.value?.boards ?? [], editedBoard.value);
            return (
              <div key={o.key} class="ed-targets">
                <span class="details-label">{label}</span>
                {[false, true].map(isBoard => {
                  const group = all.filter(x => x.board === isBoard);
                  if (!group.length) return null;
                  return (
                    <div key={String(isBoard)} class="ed-target-group">
                      <span class="ed-sub">{t(isBoard ? "editor.target_boards" : "editor.target_views")}</span>
                      <Chips value={String(value ?? "")} options={group.map(g => ({ value: g.value, label: g.label }))} onPick={setOpt} />
                    </div>
                  );
                })}
              </div>
            );
          }
        }
      })}
    </>
  );
}

// ---------- entity picker ----------

const allStates = signal<HassEntity[] | null>(null);

function areaOf(id: string): string | undefined {
  const reg = entityRegistry.value.find(e => e.ei === id);
  return reg?.ai ?? devices.value.find(d => d.id === reg?.di)?.area_id ?? undefined;
}

const LIST_MAX = 60;

function entityLabel(id: string): string {
  const e = allStates.value?.find(x => x.entity_id === id) ?? entity(id).value;
  return e?.attributes.friendly_name ? `${e.attributes.friendly_name} (${id})` : id;
}

function EntityPicker(props: { domains: string[] | null; current?: string; onPick: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [area, setArea] = useState<string>("");

  useEffect(() => {
    const conn = connection();
    if (!conn) return;
    allStates.value = null;
    conn
      .call<HassEntity[]>({ type: "get_states" })
      .then(s => (allStates.value = s))
      .catch(() => (allStates.value = []));
  }, []);

  const hidden = useMemo(() => new Set(entityRegistry.value.filter(e => e.hb).map(e => e.ei)), [entityRegistry.value]);
  const states = allStates.value;
  const candidates = useMemo(
    () =>
      (states ?? [])
        .filter(e => !hidden.has(e.entity_id) && (!props.domains || props.domains.includes(domainOf(e.entity_id))))
        .map(e => ({ id: e.entity_id, name: String(e.attributes.friendly_name ?? e.entity_id), area: areaOf(e.entity_id) }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [states, hidden, props.domains],
  );
  const usedAreas = areas.value.filter(a => candidates.some(c => c.area === a.area_id));
  const q = query.toLowerCase();
  const list = candidates.filter(c => (!area || c.area === area) && (!q || c.name.toLowerCase().includes(q) || c.id.includes(q)));
  const areaName = (id?: string) => areas.value.find(a => a.area_id === id)?.name ?? "";

  return (
    <div class="ed-picker">
      <div class="ed-picker-tools">
        <button
          class="ed-btn ed-search"
          onClick={async () => {
            const v = await askText(t("editor.search"), query);
            if (v !== null) setQuery(v);
          }}
        >
          {query || t("editor.search")}
        </button>
        {query && (
          <button class="ed-btn ed-icon" onClick={() => setQuery("")}>
            ×
          </button>
        )}
      </div>
      {usedAreas.length > 0 && <Chips value={area} options={[{ value: "", label: t("editor.all") }, ...usedAreas.map(a => ({ value: a.area_id, label: a.name }))]} onPick={setArea} />}
      {states === null ? (
        <p class="details-note">{t("editor.loading")}</p>
      ) : (
        <div class="ed-list">
          {list.slice(0, LIST_MAX).map(c => (
            <button key={c.id} class={"ed-item" + (c.id === props.current ? " is-active" : "")} onClick={() => props.onPick(c.id)}>
              <span class="ed-item-name">{c.name}</span>
              <span class="ed-item-sub">
                {areaName(c.area)} {c.id}
              </span>
            </button>
          ))}
          {!list.length && <p class="details-note">{t("editor.no_match")}</p>}
          {list.length > LIST_MAX && <p class="details-note">{t("editor.more", { n: list.length - LIST_MAX })}</p>}
        </div>
      )}
    </div>
  );
}

// ---------- popup windows ----------

const POPUP_TIMEOUTS = [0, 15, 30, 60, 120, 300];

/** When a section pops up over the board (doorbell, intercom) and for how long. */
function PopupEditor({ view, section }: { view: string; section: string }) {
  const sec = editedBoard.value?.views.find(v => v.id === view)?.sections.find(s => s.id === section);
  const popup = sec?.popup;
  const [picking, setPicking] = useState(!popup);
  if (!sec) return null;
  const set = (p: Partial<Popup> | null) =>
    updateSection(view, section, s => {
      s.popup = p === null ? undefined : normalizePopup({ ...s.popup, ...p });
    });
  const ent = popup ? entity(popup.entity).value ?? allStates.value?.find(e => e.entity_id === popup.entity) : undefined;
  const isEvent = !!popup && domainOf(popup.entity) === "event";
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const choices: string[] = isEvent ? ["", ...strings(ent?.attributes.event_types)] : [...new Set(["on", "off", ...strings(ent?.attributes.options)])];
  if (popup && !choices.includes(popup.to)) choices.push(popup.to);
  const timeout = popup?.timeout ?? 60;
  const shorter = [...POPUP_TIMEOUTS].reverse().find(x => x < timeout);
  const longer = POPUP_TIMEOUTS.find(x => x > timeout);
  const stateRow = popup && (
    <Row label={isEvent ? t("popup.event") : t("popup.state")}>
      <Chips value={popup.to} options={choices.map(c => ({ value: c, label: c || t("popup.any_event") }))} onPick={to => set({ to })} />
      {!isEvent && (
        <button
          class="ed-btn"
          onClick={async () => {
            const v = await askText(t("popup.state"), popup.to);
            if (v !== null && v.trim()) set({ to: v.trim() });
          }}
        >
          {t("popup.other")}
        </button>
      )}
    </Row>
  );
  return (
    <Panel
      title={`${t("popup.title")}: ${sec.title || t("editor.untitled")}`}
      class="ed-panel-popup"
      foot={
        popup && (
          <>
            <button
              class="ed-btn ed-danger"
              onClick={() => {
                set(null);
                closePanel();
              }}
            >
              {t("popup.remove")}
            </button>
            <span class="ed-spacer" />
            <button class="ed-btn" onClick={() => showPopup(view, section, popup.timeout, true)}>
              {t("popup.test")}
            </button>
          </>
        )
      }
    >
      <p class="details-note">{t("popup.help")}</p>
      {picking ? (
        <EntityPicker
          domains={null}
          current={popup?.entity}
          onPick={id => {
            set({ entity: id, to: domainOf(id) === "event" ? "" : "on" });
            setPicking(false);
          }}
        />
      ) : (
        popup && (
          <>
            <Row label={t("popup.when")}>
              <button class="ed-btn ed-ellipsis" onClick={() => setPicking(true)}>
                {entityLabel(popup.entity)}
              </button>
            </Row>
            {firesOnRun(popup.entity) ? <p class="details-note">{t("popup.on_run")}</p> : stateRow}
            <Row label={t("popup.timeout")}>
              <Stepper
                value={popup.timeout ? `${popup.timeout} s` : t("popup.until_closed")}
                minusOff={shorter === undefined}
                plusOff={longer === undefined}
                onMinus={() => shorter !== undefined && set({ timeout: shorter })}
                onPlus={() => longer !== undefined && set({ timeout: longer })}
              />
            </Row>
            <Row label={t("popup.only")}>
              <Chips value={popup.only} options={[{ value: false, label: t("popup.only_no") }, { value: true, label: t("popup.only_yes") }]} onPick={only => set({ only })} />
            </Row>
          </>
        )
      )}
    </Panel>
  );
}

// ---------- settings ----------

/** The current theme's own settings; each change is saved under that theme only. */
function ThemeOptions({ theme, saved }: { theme: Theme; saved: Record<string, unknown> | undefined }) {
  if (!theme.options?.length) return null;
  const values = themeValues(theme, saved);
  const set = (key: string, v: string | number | boolean) =>
    change(c => {
      c.settings.themes = { ...c.settings.themes, [theme.id]: { ...c.settings.themes?.[theme.id], [key]: v } };
    });
  const reset = () =>
    change(c => {
      const rest = { ...c.settings.themes };
      delete rest[theme.id];
      c.settings.themes = rest;
    });
  return (
    <div class="ed-theme-options">
      <div class="ed-theme-head">
        <span class="details-note">{t("settings.theme_note")}</span>
        <button class="ed-btn" disabled={!saved || !Object.keys(saved).length} onClick={reset}>
          {t("settings.theme_reset")}
        </button>
      </div>
      {theme.options.map(o => (
        <ThemeOptionRow key={o.key} o={o} values={values} set={set} />
      ))}
    </div>
  );
}

function ThemeOptionRow({ o, values, set }: { o: ThemeOption; values: ThemeValues; set: (key: string, v: string | number | boolean) => void }) {
  const v = values[o.key];
  const label = t(o.label);
  switch (o.kind) {
    case "bool":
      return (
        <Row label={label}>
          <Chips value={v as boolean} options={[{ value: true, label: t("editor.on") }, { value: false, label: t("editor.off") }]} onPick={x => set(o.key, x)} />
        </Row>
      );
    case "choice":
      return (
        <Row label={label}>
          <Chips value={v as string} options={(o.choices ?? []).map(c => ({ value: c.value, label: t(c.label) }))} onPick={x => set(o.key, x)} />
        </Row>
      );
    case "range":
      return <Slider label={label} value={v as number} min={o.min ?? 0} max={o.max ?? 100} step={o.step ?? 5} format={x => `${x}${o.unit ?? "%"}`} onChange={x => set(o.key, x)} />;
    case "color":
      return <ColorPick label={label} value={v as string} swatches={o.swatches ?? []} onPick={x => set(o.key, x)} />;
  }
}

/** Ready-made colours, a hue slider that keeps the colour's saturation and lightness, and hex entry. */
function ColorPick(props: { label: string; value: string; swatches: string[]; onPick: (hex: string) => void }) {
  const rgb = parseHex(props.value) ?? [128, 128, 128];
  const [h, sat, l] = toHsl(rgb);
  const s = Math.max(sat, 35);
  const ll = Math.min(Math.max(l, 30), 75);
  const hex = props.value.toLowerCase();
  const typeHex = async () => {
    const v = await askText(props.label, hex);
    const c = v === null ? null : parseHex(v);
    if (c) props.onPick(toHex(c));
  };
  return (
    <div class="ed-color">
      <Row label={props.label}>
        <span class="ed-swatches">
          {props.swatches.map(c => (
            <button key={c} class={"ed-swatch" + (c.toLowerCase() === hex ? " is-active" : "")} style={{ background: c }} aria-label={c} onClick={() => props.onPick(c)} />
          ))}
          <button class="ed-btn ed-hex" onClick={typeHex}>
            <i style={{ background: hex }} />
            {hex}
          </button>
        </span>
      </Row>
      <Slider
        label={t("settings.hue")}
        value={Math.round(h)}
        min={0}
        max={359}
        format={x => `${x}°`}
        track={`linear-gradient(90deg, ${[0, 60, 120, 180, 240, 300, 359].map(x => `hsl(${x} ${s}% ${ll}%)`).join(", ")})`}
        onChange={x => props.onPick(toHex(fromHsl(x, s, ll)))}
      />
    </div>
  );
}


/** Which half of the settings panel is open; kept while switching themes. */
const settingsTab = signal<"general" | "theme">("general");

function SettingsPanel() {
  const s = draft.value?.settings;
  if (!s) return null;
  const set = (patch: Partial<typeof s>) => change(c => Object.assign(c.settings, patch));
  const onOff = (v: boolean, key: "effects" | "boot" | "sounds") => (
    <Chips value={v} options={[{ value: true, label: t("editor.on") }, { value: false, label: t("editor.off") }]} onPick={x => set({ [key]: x })} />
  );
  const variant = (k: MsgKey) => t(k);
  const theme = getTheme(s.theme);
  const hasOwn = !!theme.options?.length;
  const tab = hasOwn ? settingsTab.value : "general";
  return (
    <Panel title={t("settings.title")}>
      <Row label={t("settings.theme")}>
        <Chips
          value={s.theme}
          options={Object.values(themes).map(th => ({ value: th.id, label: th.label }))}
          onPick={theme =>
            change(c => {
              const st = c.settings;
              st.variants = { ...st.variants, [st.theme]: st.variant };
              st.variant = st.variants[theme] ?? st.variant;
              st.theme = theme;
            })
          }
        />
      </Row>
      {hasOwn && (
        <div class="details-chips ed-tabs">
          <button class={"chip" + (tab === "general" ? " is-active" : "")} onClick={() => (settingsTab.value = "general")}>
            {t("settings.tab_general")}
          </button>
          <button class={"chip" + (tab === "theme" ? " is-active" : "")} onClick={() => (settingsTab.value = "theme")}>
            {t("settings.tab_theme", { theme: theme.label })}
          </button>
        </div>
      )}
      {tab === "theme" ? (
        <ThemeOptions theme={theme} saved={s.themes?.[s.theme]} />
      ) : (
        <>
      <Row label={t("settings.variant")}>
        <Chips
          value={s.variant}
          options={[
            { value: "auto" as const, label: variant("settings.variant.auto") },
            { value: "light" as const, label: variant("settings.variant.light") },
            { value: "dark" as const, label: variant("settings.variant.dark") },
          ]}
          onPick={v => set({ variant: v, variants: { ...s.variants, [s.theme]: v } })}
        />
      </Row>
      <Row label={t("settings.effects")}>{onOff(s.effects, "effects")}</Row>
      <Row label={t("settings.boot")}>
        {onOff(s.boot, "boot")}
        <button class="ed-btn" onClick={() => bootReplay.value++}>
          {t("settings.boot_show")}
        </button>
      </Row>
      <Row label={t("settings.weather")}>
        <Chips
          value={s.weather ?? ""}
          options={[{ value: "", label: t("settings.weather_auto") }, ...weatherIds.value.map(id => ({ value: id, label: entityLabel(id) }))]}
          onPick={v => set({ weather: v })}
        />
      </Row>
      <Row label={t("settings.clock")}>
        <Chips
          value={s.clock}
          options={[
            { value: "auto" as const, label: t("settings.clock_auto") },
            { value: "24" as const, label: "24h" },
            { value: "12" as const, label: "12h" },
          ]}
          onPick={v => set({ clock: v })}
        />
      </Row>
      <HeadingRows />
      <Row label={t("settings.sounds")}>{onOff(s.sounds, "sounds")}</Row>
      {s.sounds && <Slider label={t("settings.volume")} value={s.volume} min={0} max={100} format={v => `${v}%`} onChange={v => set({ volume: v })} />}
      <p class="details-note">{t("settings.note")}</p>
        </>
      )}
    </Panel>
  );
}

/** The edited board's heading: its name, a text of its own, or a field of a document on the web. */
function HeadingRows() {
  const b = editedBoard.value;
  if (!b) return null;
  const h: Header = normalizeHeader(b.header);
  const setH = (next: Header) => changeBoard(x => (x.header = next));
  const ask = async (label: string, value: string) => (await askText(label, value))?.trim() ?? null;
  return (
    <>
      <Row label={t("settings.heading")}>
        <Chips
          value={h.kind}
          options={[
            { value: "name" as const, label: t("settings.heading_name") },
            { value: "text" as const, label: t("settings.heading_text") },
            { value: "url" as const, label: t("settings.heading_url") },
          ]}
          onPick={k => setH(k === "url" ? { ...DEFAULT_HEADER, ...(h.kind === "url" ? h : {}) } : k === "text" ? { kind: "text", text: h.kind === "text" ? h.text : "" } : { kind: "name" })}
        />
      </Row>
      {h.kind === "text" && (
        <Row label={t("settings.heading_text_set")}>
          <span class="ed-ellipsis">{h.text || "—"}</span>
          <button
            class="ed-btn"
            onClick={async () => {
              const v = await ask(t("settings.heading_text_set"), h.text ?? "");
              if (v !== null) setH({ kind: "text", text: v });
            }}
          >
            {t("editor.change")}
          </button>
        </Row>
      )}
      {h.kind === "url" && (
        <>
          <Row label={t("settings.heading_url_set")}>
            <span class="ed-ellipsis">{h.url}</span>
            <button
              class="ed-btn"
              onClick={async () => {
                const v = await ask(t("settings.heading_url_set"), h.url ?? "");
                if (v && /^https?:\/\//i.test(v)) setH({ ...h, url: v });
              }}
            >
              {t("editor.change")}
            </button>
          </Row>
          <Row label={t("settings.heading_field")}>
            <span class="ed-ellipsis">{h.field || "—"}</span>
            <button
              class="ed-btn"
              onClick={async () => {
                const v = await ask(t("settings.heading_field"), h.field ?? "");
                if (v !== null) setH({ ...h, field: v });
              }}
            >
              {t("editor.change")}
            </button>
          </Row>
          <Slider label={t("settings.heading_refresh")} value={h.refresh ?? 60} min={5} max={1440} step={5} format={v => `${v}`} onChange={v => setH({ ...h, refresh: v })} />
        </>
      )}
      {h.kind !== "name" && <p class="details-note">{t("settings.heading_note")}</p>}
    </>
  );
}

// ---------- boards ----------

function BoardsPanel() {
  const boards = draft.value?.boards ?? [];
  return (
    <Panel
      title={t("editor.boards")}
      foot={
        <>
          <span class="ed-spacer" />
          <button
            class="ed-btn ed-primary"
            onClick={async () => {
              const name = await askText(t("editor.board_name"), t("editor.board_new"));
              if (name) addBoard(name);
            }}
          >
            + {t("editor.board_new")}
          </button>
        </>
      }
    >
      <div class="ed-list ed-boards">
        {boards.map(b => (
          <div key={b.id} class={"ed-item ed-board" + (b.id === editBoardId.value ? " is-active" : "")}>
            <span class="ed-item-name">{b.name}</span>
            <span class="ed-board-tools">
              {b.id === editBoardId.value ? (
                <span class="ed-sub">{t("editor.current")}</span>
              ) : (
                <button class="ed-btn" onClick={() => (editBoardId.value = b.id)}>
                  {t("editor.board_open")}
                </button>
              )}
              <button
                class="ed-btn"
                onClick={async () => {
                  const name = await askText(t("editor.board_name"), b.name);
                  if (name) renameBoard(b.id, name);
                }}
              >
                {t("editor.rename")}
              </button>
              {boards.length > 1 && (
                <button class="ed-btn ed-danger" onClick={() => deleteBoard(b.id)}>
                  {t("editor.delete")}
                </button>
              )}
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}
