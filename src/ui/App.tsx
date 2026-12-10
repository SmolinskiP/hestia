import { useEffect, useState } from "preact/hooks";
import { bootDone, bootSteps, isStarterBoard, mode } from "../app";
import { EditorLayer } from "../editor/panels";
import { editing, settings, shownBoard } from "../editor/state";
import { status } from "../ha/store";
import { t } from "../i18n";
import { getTheme } from "../themes";
import { props } from "../we";
import { Backdrop } from "./Backdrop";
import { BoardView } from "./Board";
import { Boot } from "./Boot";
import { DetailsWindow } from "./Details";

export function App() {
  const p = props.value;
  const s = settings.value;
  const theme = getTheme(s.theme);
  const [bootShown, setBootShown] = useState(s.boot);
  const b = shownBoard.value;
  const canEdit = !p.readonly && !p.lockedit && status.value === "ready";

  // Hide the boot overlay once loading is done (or straight away when disabled).
  useEffect(() => {
    if (!s.boot) setBootShown(false);
  }, [s.boot]);

  return (
    <>
      <Backdrop theme={theme} effects={s.effects} />
      <div class={`stage anchor-${p.anchor}`} style={{ "--board-w": p.anchor === "full" ? "94vw" : `min(${p.width}vw, ${p.anchor === "center" ? 96 : 92}vw)` }}>
        {mode.value === "setup" ? (
          <Notice title={t("setup.title")} lines={[t("setup.body"), t("setup.token")]} />
        ) : status.value === "auth_invalid" ? (
          <Notice title={t("status.auth_invalid")} lines={[t("auth.body")]} />
        ) : b ? (
          <>
            <BoardView board={b} theme={theme} readOnly={p.readonly} starter={isStarterBoard.value && !editing.value} canEdit={canEdit} />
            {editing.value ? <EditorLayer /> : <DetailsWindow readOnly={p.readonly} />}
          </>
        ) : null}
        <StatusLine />
      </div>
      {bootShown && <Boot theme={theme} steps={bootSteps.value} done={bootDone.value || status.value === "auth_invalid"} onGone={() => setBootShown(false)} />}
    </>
  );
}

function Notice(props: { title: string; lines: string[] }) {
  return (
    <div class="notice">
      <div class="notice-head">
        <span class="sq" />
        {props.title}
      </div>
      <div class="notice-body">
        {props.lines.map(l => (
          <p key={l}>{l}</p>
        ))}
      </div>
    </div>
  );
}

function StatusLine() {
  const s = status.value;
  const m = mode.value;
  const text =
    m === "demo" ? t("status.demo") : s === "connecting" ? t("status.connecting") : s === "disconnected" ? t("status.disconnected") : "";
  if (!text) return null;
  return (
    <div class={`status-line status-${m === "demo" ? "demo" : s}`}>
      <span class="sq" />
      {text}
    </div>
  );
}
