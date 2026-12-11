import * as esbuild from "esbuild";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const watch = process.argv.includes("--watch");
const dev = watch || process.argv.includes("--dev");
// Dev and release builds never share a folder, so a dev page (which loads dev.local.js) cannot be published by mistake.
const out = dev ? "dist-dev" : "dist";

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

function copyStatic() {
  let html = readFileSync("static/index.html", "utf8");
  // dev.local.js (gitignored) can preset the HA URL and token while testing; never in release builds.
  html = html.replace("<!--DEV-->", dev ? '<script src="dev.local.js"></script>' : "");
  writeFileSync(`${out}/index.html`, html);
  // A dev copy is told apart from the release one in Wallpaper Engine's list.
  const project = JSON.parse(readFileSync("static/project.json", "utf8"));
  if (dev) project.title += " (dev)";
  writeFileSync(`${out}/project.json`, JSON.stringify(project, null, "\t"));
  if (existsSync("static/preview.jpg")) cpSync("static/preview.jpg", `${out}/preview.jpg`);
  cpSync("LICENSE", `${out}/LICENSE`);
  cpSync("THIRD_PARTY_NOTICES.md", `${out}/THIRD_PARTY_NOTICES.md`);
  if (dev && existsSync("dev.local.js")) cpSync("dev.local.js", `${out}/dev.local.js`);
}

const options = {
  entryPoints: { app: "src/main.tsx" },
  bundle: true,
  outdir: out,
  format: "iife",
  target: "chrome120",
  minify: !dev,
  sourcemap: dev ? "inline" : false,
  legalComments: "eof",
  define: { "import.meta.env.DEV": JSON.stringify(dev) },
  logLevel: "info",
};

copyStatic();
if (watch) {
  const ctx = await esbuild.context({
    ...options,
    plugins: [{ name: "static", setup: b => b.onEnd(copyStatic) }],
  });
  await ctx.watch();
} else {
  await esbuild.build(options);
}
