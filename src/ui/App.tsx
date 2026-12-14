import { ReaderWindow } from "./Reader";
import { Keyboard } from "../editor/Keyboard";
import { useEffect, useState } from "preact/hooks";
import { bootDone, bootSteps, isStarterBoard, mode, type BootStep } from "../app";
import { EditorLayer } from "../editor/panels";
import { editing, settings, shownBoard } from "../editor/state";
import { status } from "../ha/store";
import { t } from "../i18n";
import { activeValues, getTheme } from "../themes";
import { weather } from "../weather";
import { amounts, WeatherLayer, type WeatherLevel } from "../weather/layer";
import { props } from "../we";
import { Backdrop } from "./Backdrop";
import { BoardView } from "./Board";
import { Boot, bootReplay } from "./Boot";
import { DetailsWindow } from "./Details";
import { PopupWindow } from "./Popup";
import { NotificationsWindow } from "./Notifications";
import { Glassist } from "./Glassist";

/** Calm, dry weather has nothing to draw, so no canvas runs for it. */
function drawsSomething(wx: NonNullable<typeof weather.value>, level: WeatherLevel): boolean {
  const a = amounts(wx, level);
  return wx.lightning || a.rain + a.snow + a.hail + a.fog + a.wind > 0;
}

export function App() {
  const p = props.value;
  const s = settings.value;
  const theme = getTheme(s.theme);
  const wx = weather.value;
  const level = (activeValues.value.weather ?? "off") as WeatherLevel;
  const [bootShown, setBootShown] = useState(s.boot);
  const b = shownBoard.value;
  const canEdit = !p.readonly && !p.lockedit && status.value === "ready";

  // Hide the boot overlay once loading is done (or straight away when disabled).
  useEffect(() => {
    if (!s.boot) setBootShown(false);
  }, [s.boot]);

  // A replay shows the last start's steps resolving one by one, in the current (possibly unsaved) theme.
  const [replay, setReplay] = useState<{ steps: BootStep[]; done: boolean } | null>(null);
  const replayN = bootReplay.value;
  useEffect(() => {
    if (!replayN) return;
    const final = bootSteps.value;
    setReplay({ steps: final.map(x => ({ ...x, state: "wait" as const })), done: false });
    setBootShown(true);
    const timers = final.map((_, i) =>
      setTimeout(() => setReplay(r => r && { ...r, steps: r.steps.map((x, j) => (j === i ? final[i] : x)) }), 450 + i * 420),
    );
    timers.push(setTimeout(() => setReplay(r => r && { ...r, done: true }), 450 + final.length * 420));
    return () => timers.forEach(clearTimeout);
  }, [replayN]);

  return (
    <>
      <Backdrop theme={theme} effects={s.effects} />
      {s.effects && wx && level !== "off" && drawsSomething(wx, level) && <WeatherLayer wx={wx} level={level} style={theme.weatherStyle ?? "soft"} />}
      <div class={`stage anchor-${p.anchor}`} style={{ "--board-w": p.anchor === "full" ? "94vw" : `min(${p.width}vw, ${p.anchor === "center" ? 96 : 92}vw)`, "--board-top": `${Math.min(20, Math.max(0, Number(p.top) || 0))}vh` }}>
        {mode.value === "setup" ? (
          <Notice title={t("setup.title")} lines={[t("setup.body"), t("setup.token")]} />
        ) : status.value === "auth_invalid" ? (
          <Notice title={t("status.auth_invalid")} lines={[t("auth.body")]} />
        ) : b ? (
          <>
            <BoardView board={b} theme={theme} readOnly={p.readonly} starter={isStarterBoard.value && !editing.value} canEdit={canEdit} />
            {editing.value ? <EditorLayer /> : <DetailsWindow readOnly={p.readonly} />}
            {!editing.value && <NotificationsWindow readOnly={p.readonly} />}
            <PopupWindow readOnly={p.readonly} />
            <ReaderWindow />
            <Keyboard />
          </>
        ) : null}
        <StatusLine />
        {!bootShown && <Glassist effects={s.effects} />}
      </div>
      {bootShown && (
        <Boot
          key={replayN}
          theme={theme}
          steps={replay ? replay.steps : bootSteps.value}
          done={replay ? replay.done : bootDone.value || status.value === "auth_invalid"}
          onGone={() => {
            setBootShown(false);
            setReplay(null);
          }}
        />
      )}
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
