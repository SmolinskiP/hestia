import { useEffect, useState } from "preact/hooks";
import { board, bootDone, bootSteps, isStarterBoard, mode } from "../app";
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
  const theme = getTheme(p.theme);
  const [bootShown, setBootShown] = useState(p.boot);

  // Hide the boot overlay once loading is done (or straight away when disabled).
  useEffect(() => {
    if (!p.boot) setBootShown(false);
  }, [p.boot]);

  return (
    <>
      <Backdrop theme={theme} effects={p.effects} />
      <div class={`stage anchor-${p.anchor}`} style={{ "--board-w": `min(${p.width}vw, ${p.anchor === "center" ? 96 : 92}vw)` }}>
        {mode.value === "setup" ? (
          <Notice title={t("setup.title")} lines={[t("setup.body"), t("setup.token")]} />
        ) : status.value === "auth_invalid" ? (
          <Notice title={t("status.auth_invalid")} lines={[t("auth.body")]} />
        ) : board.value ? (
          <>
            <BoardView board={board.value} theme={theme} readOnly={p.readonly} starter={isStarterBoard.value} />
            <DetailsWindow readOnly={p.readonly} />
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
