// Build, copy into Wallpaper Engine's myprojects folder and (optionally) open it on a monitor.
// Settings come from we.local.json (gitignored): { "weDir": "...", "monitor": 2, "dev": true }
// Dev builds go to myprojects/ha-wallpaper-dev together with dev.local.js (URL + token for testing);
// release builds go to myprojects/ha-wallpaper, which is wiped first and never gets dev.local.js.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const local = existsSync("we.local.json") ? JSON.parse(readFileSync("we.local.json", "utf8")) : {};
const weDir = process.env.WE_DIR || local.weDir;
if (!weDir) throw new Error("Set weDir in we.local.json or WE_DIR");
const monitorArg = process.argv.indexOf("--monitor");
const monitor = monitorArg > 0 ? process.argv[monitorArg + 1] : local.monitor;
const dev = process.argv.includes("--release") ? false : local.dev !== false;

execFileSync(process.execPath, ["scripts/build.mjs", ...(dev ? ["--dev"] : [])], { stdio: "inherit" });

const target = join(weDir, "projects", "myprojects", dev ? "ha-wallpaper-dev" : "ha-wallpaper");
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
cpSync(dev ? "dist-dev" : "dist", target, { recursive: true });
if (existsSync("preview.gif")) cpSync("preview.gif", join(target, "preview.gif"));
console.log("copied to", target);

if (monitor !== undefined && monitor !== null) {
  execFileSync(join(weDir, "wallpaper64.exe"), ["-control", "openWallpaper", "-file", join(target, "index.html"), "-monitor", String(monitor)]);
  console.log("opened on monitor", monitor);
}
