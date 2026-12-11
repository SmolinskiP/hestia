import { effect } from "@preact/signals";
import { render } from "preact";
import { config, configLoaded, start, statusShown } from "./app";
import { boardEntities, DEFAULT_SETTINGS } from "./config/model";
import { cancelEdit, rememberSettings, setEditLock, settings, shownBoard } from "./editor/state";
import { entity, watchEntities } from "./ha/store";
import { weather, weatherClasses, weatherEntities } from "./weather";
import { lang, resolveLanguage } from "./i18n";
import { configureSound, fileUrl, setSoundFiles } from "./sound";
import { archive } from "./themes/archive";
import { activeValues, getTheme, isDarkNow, themeValues } from "./themes";
import { App } from "./ui/App";
import { installEdgeScroll } from "./ui/edgeScroll";
import "./ui/base.css";
import { listenToWallpaperEngine, props, propsReady, soundFiles } from "./we";
import { audioOptions, listenToMedia } from "./we-media";

listenToWallpaperEngine();
listenToMedia();

// Theme, light/dark and size live on the root elements so theme CSS can key off them.
// The theme's own options become CSS variables on <body> (and `activeValues` for its effects).
let variantTimer: ReturnType<typeof setInterval> | undefined;
let themeVars: string[] = [];
effect(() => {
  const s = settings.value;
  const theme = getTheme(s.theme);
  const values = themeValues(theme, s.themes?.[theme.id]);
  activeValues.value = values;
  // Read here so a sunrise, sunset or change of weather re-applies the classes.
  void entity("sun.sun").value;
  void weather.value;
  const apply = () => {
    const sun = entity("sun.sun").peek();
    const dark = isDarkNow(s.variant, new Date(), sun?.state === "above_horizon" ? true : sun?.state === "below_horizon" ? false : undefined);
    const wx = values.weather !== "off" ? weatherClasses(weather.peek()) : "";
    document.body.className = `theme-${theme.id} variant-${dark ? "dark" : "light"}` + (s.effects ? "" : " no-fx") + wx;
    const vars = theme.vars?.(values, dark, weather.peek()) ?? {};
    for (const k of themeVars) if (!(k in vars)) document.body.style.removeProperty(k);
    for (const [k, v] of Object.entries(vars)) document.body.style.setProperty(k, v);
    themeVars = Object.keys(vars);
  };
  apply();
  clearInterval(variantTimer);
  if (s.variant === "auto") variantTimer = setInterval(apply, 60000);
});
effect(() => document.documentElement.style.setProperty("--scale", String(props.value.scale / 100)));
// Toggled as soon as the badge changes, so the board fit that follows already sees it.
effect(() => {
  document.documentElement.classList.toggle("has-status", statusShown.value);
});
// The backdrop and the board both keep clear of the taskbar.
effect(() => document.documentElement.style.setProperty("--safe-bottom", `${Math.min(200, Math.max(0, Number(props.value.taskbar) || 0))}px`));
// View-only or a hidden edit button on this PC ends an open edit without saving.
effect(() => setEditLock(props.value.readonly || props.value.lockedit));
effect(() => {
  Object.assign(audioOptions, { gain: Number(props.value.audiogain) || 100, auto: props.value.audioauto !== false });
});
effect(() => {
  if (configLoaded.value) rememberSettings(config.value?.settings ?? DEFAULT_SETTINGS);
});
// Only the entities of the board on screen (the draft's while editing) are subscribed.
effect(() => {
  const b = shownBoard.value;
  watchEntities([...new Set([...(b ? boardEntities(b) : []), ...weatherEntities()])]);
});

effect(() => {
  const s = settings.value;
  configureSound({ on: s.sounds, volume: s.volume / 100, pack: getTheme(s.theme).sounds ?? archive.sounds });
});
effect(() => setSoundFiles(soundFiles.value.map(fileUrl)));

// Reconnect only when connection-relevant settings change, not on every visual tweak.
let lastKey = "";
effect(() => {
  if (!propsReady.value) return;
  const p = props.value;
  lang.value = resolveLanguage(p.language);
  document.documentElement.lang = lang.value;
  const key = JSON.stringify([p.haurl, p.hatoken, p.board, lang.value]);
  if (key === lastKey) return;
  lastKey = key;
  cancelEdit();
  start({ haurl: p.haurl, hatoken: p.hatoken, board: p.board, language: lang.value });
});

installEdgeScroll();
render(<App />, document.getElementById("app")!);
