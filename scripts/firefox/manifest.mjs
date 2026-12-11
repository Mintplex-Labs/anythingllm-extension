// Turns the Chrome manifest that `vite build` copied into dist-firefox/ into
// the Firefox one. public/manifest.json stays the single source of truth for
// the version, permissions and commands; only the Chrome-only keys change here.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MANIFEST = path.join(ROOT, "dist-firefox", "manifest.json");

// Fixed add-on ID: AMO ties every future update to it, so never change it.
const GECKO_ID = "browser-companion@anythingllm.com";

const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));

// Firefox has a sidebar instead of Chrome's side panel.
manifest.permissions = manifest.permissions.filter((p) => p !== "sidePanel");
manifest.sidebar_action = {
  default_panel: manifest.side_panel.default_path,
  default_title: "AnythingLLM",
  default_icon: manifest.action.default_icon,
  open_at_install: false,
};
delete manifest.side_panel;

// Firefox runs MV3 backgrounds as event pages, not service workers.
manifest.background = { scripts: [manifest.background.service_worker] };

manifest.browser_specific_settings = {
  gecko: {
    id: GECKO_ID,
    // 140 (an ESR) is the first release that reads data_collection_permissions.
    strict_min_version: "140.0",
    // No telemetry: page text and chats go only to the user's own AnythingLLM
    // instance, which Mozilla does not count as collection by the developer.
    data_collection_permissions: { required: ["none"] },
  },
};

fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
console.log(`Wrote Firefox manifest to ${path.relative(ROOT, MANIFEST)}`);
