import { effect } from "@preact/signals";
import { render } from "preact";
import { config, configLoaded, start } from "./app";
import { boardEntities, DEFAULT_SETTINGS } from "./config/model";
import { cancelEdit, rememberSettings, setEditLock, settings, shownBoard } from "./editor/state";
import { watchEntities } from "./ha/store";
import { lang, resolveLanguage } from "./i18n";
import { configureSound, fileUrl, setSoundFiles } from "./sound";
import { archive } from "./themes/archive";
import { getTheme, isDarkNow } from "./themes";
import { App } from "./ui/App";
import "./ui/base.css";
import { listenToWallpaperEngine, props, propsReady, soundFiles } from "./we";
import { audioOptions, listenToMedia } from "./we-media";

listenToWallpaperEngine();
listenToMedia();

// Theme, light/dark and size live on the root elements so theme CSS can key off them.
let variantTimer: ReturnType<typeof setInterval> | undefined;
effect(() => {
  const s = settings.value;
  const apply = () => {
    document.body.className = `theme-${getTheme(s.theme).id} variant-${isDarkNow(s.variant) ? "dark" : "light"}` + (s.effects ? "" : " no-fx");
  };
  apply();
  clearInterval(variantTimer);
  if (s.variant === "auto") variantTimer = setInterval(apply, 60000);
});
effect(() => document.documentElement.style.setProperty("--scale", String(props.value.scale / 100)));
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
  watchEntities(b ? boardEntities(b) : []);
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

render(<App />, document.getElementById("app")!);
