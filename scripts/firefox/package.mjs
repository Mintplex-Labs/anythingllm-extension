// Zips dist-firefox/ into release/ for addons.mozilla.org, plus the source
// archive AMO asks for because the side panel is bundled and minified by Vite.
// Run after `yarn build:firefox`.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { listFiles, zip } from "../zip.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIST = path.join(ROOT, "dist-firefox");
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

function write(name, files) {
  const out = path.join(RELEASE, name);
  fs.writeFileSync(out, zip(files));
  console.log(
    `Packaged ${files.length} files into ${path.relative(ROOT, out)} (${Math.round(fs.statSync(out).size / 1024)} KB)`
  );
}

fs.mkdirSync(RELEASE, { recursive: true });

write(
  `anythingllm-extension-firefox-${manifest.version}.zip`,
  listFiles(DIST).map((full) => ({
    name: path.relative(DIST, full).split(path.sep).join("/"),
    data: fs.readFileSync(full),
  }))
);

// Every file git does not ignore, committed or not, as it is on disk, so
// reviewers can rebuild the same output.
const tracked = execFileSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
  { cwd: ROOT }
)
  .toString()
  .split("\0")
  .filter((name) => name && fs.existsSync(path.join(ROOT, name)));
write(
  `anythingllm-extension-firefox-${manifest.version}-source.zip`,
  tracked.map((name) => ({ name, data: fs.readFileSync(path.join(ROOT, name)) }))
);
