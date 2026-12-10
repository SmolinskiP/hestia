// Build, copy into Wallpaper Engine's myprojects folder and (optionally) open it on a monitor.
// Settings come from we.local.json (gitignored): { "weDir": "...", "monitor": 2, "dev": true }
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const local = existsSync("we.local.json") ? JSON.parse(readFileSync("we.local.json", "utf8")) : {};
const weDir = process.env.WE_DIR || local.weDir;
if (!weDir) throw new Error("Set weDir in we.local.json or WE_DIR");
const monitorArg = process.argv.indexOf("--monitor");
const monitor = monitorArg > 0 ? process.argv[monitorArg + 1] : local.monitor;

execFileSync(process.execPath, ["scripts/build.mjs", ...(local.dev === false ? [] : ["--dev"])], { stdio: "inherit" });

const target = join(weDir, "projects", "myprojects", "ha-wallpaper");
mkdirSync(target, { recursive: true });
cpSync("dist", target, { recursive: true });
for (const f of ["dev.local.js", "preview.gif"]) if (existsSync(f)) cpSync(f, join(target, f));
console.log("copied to", target);

if (monitor !== undefined && monitor !== null) {
  execFileSync(join(weDir, "wallpaper64.exe"), ["-control", "openWallpaper", "-file", join(target, "index.html"), "-monitor", String(monitor)]);
  console.log("opened on monitor", monitor);
}
