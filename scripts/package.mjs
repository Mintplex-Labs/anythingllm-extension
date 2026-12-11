// Zips dist/ into release/anythingllm-extension-<version>.zip for the Chrome
// Web Store, with manifest.json at the zip root. Run after `vite build`.
// Uses only Node built-ins so it works the same on Windows, macOS and Linux.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { listFiles, zip } from "./zip.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const RELEASE = path.join(ROOT, "release");

const manifest = JSON.parse(
  fs.readFileSync(path.join(DIST, "manifest.json"), "utf8")
);
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
if (manifest.version !== pkg.version) {
  console.error(
    `Version mismatch: package.json is ${pkg.version}, manifest.json is ${manifest.version}. Bump both before releasing.`
  );
  process.exit(1);
}

const files = listFiles(DIST).map((full) => ({
  name: path.relative(DIST, full).split(path.sep).join("/"),
  data: fs.readFileSync(full),
}));

fs.mkdirSync(RELEASE, { recursive: true });
const out = path.join(RELEASE, `anythingllm-extension-${manifest.version}.zip`);
fs.writeFileSync(out, zip(files));
console.log(
  `Packaged ${files.length} files into ${path.relative(ROOT, out)} (${Math.round(fs.statSync(out).size / 1024)} KB)`
);
