import { effect } from "@preact/signals";
import { render } from "preact";
import { start } from "./app";
import { lang, resolveLanguage } from "./i18n";
import { configureSound, fileUrl, setSoundFiles } from "./sound";
import { archive } from "./themes/archive";
import { getTheme, isDarkNow } from "./themes";
import { App } from "./ui/App";
import "./ui/base.css";
import { listenToWallpaperEngine, props, propsReady, soundFiles } from "./we";

listenToWallpaperEngine();

// Theme, light/dark and size live on the root elements so theme CSS can key off them.
let variantTimer: ReturnType<typeof setInterval> | undefined;
effect(() => {
  const p = props.value;
  const apply = () => {
    document.body.className = `theme-${p.theme} variant-${isDarkNow(p.variant) ? "dark" : "light"}` + (p.effects ? "" : " no-fx");
  };
  apply();
  clearInterval(variantTimer);
  if (p.variant === "auto") variantTimer = setInterval(apply, 60000);
  document.documentElement.style.setProperty("--scale", String(p.scale / 100));
});

effect(() => {
  const p = props.value;
  configureSound({ on: p.sounds, volume: p.soundvolume / 100, pack: getTheme(p.theme).sounds ?? archive.sounds });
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
  start({ haurl: p.haurl, hatoken: p.hatoken, board: p.board, language: lang.value });
});

render(<App />, document.getElementById("app")!);
