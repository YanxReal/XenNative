// Static integration checks for the XenNative dashboard/bridge additions.
// No build step: these read the checked-in sources and mock tables directly.

import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { en } from "../src/i18n/en.ts";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../../../..");

function files(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) out.push(...files(path));
    else out.push(path);
  }
  return out;
}

const read = (relative) => readFileSync(join(root, relative), "utf8");

test("native menu and portable-update alert lookups keep their exact English keys", () => {
  assert.equal(en["native.menu.installedContent"], "Installed Content...");
  assert.equal(en["native.menu.achievements"], "Achievements...");
  assert.equal(en["native.menu.pauseEmulation"], "Pause Emulation");
  assert.equal(en["native.menu.resumeEmulation"], "Resume Emulation");
  assert.equal(en["native.menu.preserveAspectRatio"], "Preserve Aspect Ratio");
  assert.equal(en["native.alert.portableTitle"], "Move portable files outside XenNative.app first");
  assert.equal(
    en["native.alert.portableBody"],
    "XenNative found portable.txt inside XenNative.app/Contents/MacOS/. Installing an update replaces the whole XenNative.app bundle and would remove portable data stored inside it.\n\nMove portable.txt, XenNative.config.toml, and your portable folders next to XenNative.app (the same folder as the app), relaunch, and try checking for updates again."
  );
  assert.equal(en["native.alert.ok"], "OK");
});

test("bridge contract, mock state and fixtures cover every new feature", () => {
  const bridge = read("bridge/native.ts");
  for (const field of [
    "titleId",
    "dlcCount",
    "updateCount",
    "channels",
    "supportsPassthrough",
    "channelNames",
    "speakerTest",
    "kinect",
    "localNetwork",
    "storagePaths",
    "installedContent",
    "achievementTitles"
  ]) {
    assert.match(bridge, new RegExp(`\\b${field}\\b`), `bridge missing ${field}`);
  }
  for (const op of [
    "speakerTest",
    "localNetworkOffer",
    "revealFolder",
    "installedContentReveal",
    "installedContentDelete",
    "installedContentRefresh"
  ]) {
    assert.match(bridge, new RegExp(`"${op}"`), `bridge missing op ${op}`);
  }
  assert.match(bridge, /export type Renderer = "metal" \| "none";/);
  const mock = read("src/xenia/app/blades_ui/src/mock.ts");
  for (const token of [
    "speakerTest",
    "localNetworkOffer",
    "revealFolder",
    "installedContentDelete",
    "kinectPreviewStart",
    "testKinectTilt",
    "achievementTitles",
    "installedContent"
  ]) {
    assert.ok(mock.includes(token), `mock missing ${token}`);
  }
  const meta = read("UI-1x/x1/meta.ts");
  for (const name of [
    "kinect_mode",
    "allow_nui_initialization",
    "kinect_mirror",
    "kinect_microphone",
    "kinect_host_microphone"
  ]) {
    assert.ok(meta.includes(`"${name}"`), `NEXT_LAUNCH missing ${name}`);
  }
  assert.ok(!meta.includes('"audio_output_device"'), "audio_output_device is live");
  assert.ok(
    !new RegExp("mv" + "k_config_defaults").test(meta),
    "removed setting still in NEXT_LAUNCH"
  );
});

test("removed backend settings and labels do not remain in UI, bridge, mock or catalogs", () => {
  const removed = new RegExp(
    "vul" + "kan|mol" + "ten|mv" + "k_|aniso" + "tropic_override|render_target_path_" + "vul" + "kan",
    "i"
  );
  const paths = [
    ...files(join(root, "UI-1x")),
    ...files(join(root, "bridge")),
    ...files(join(root, "controller")).filter((path) => path.endsWith(".tsx")),
    ...files(join(root, "src/xenia/app/blades_ui/src/i18n")),
    join(root, "src/xenia/app/blades_ui/src/mock.ts"),
    join(root, "src/xenia/app/blades_ui/src/mock-cvars.json")
  ];
  for (const path of paths) {
    if (!/\.(ts|tsx|json)$/.test(path)) continue;
    const text = readFileSync(path, "utf8");
    assert.equal(removed.test(text), false, `removed backend reference in ${path}`);
  }
  const cvars = JSON.parse(read("src/xenia/app/blades_ui/src/mock-cvars.json"));
  for (const key of [
    "audio_surround_mode",
    "audio_channel_map",
    "kinect_mode",
    "allow_nui_initialization",
    "kinect_preview",
    "kinect_preview_mode",
    "kinect_preview_skeleton",
    "kinect_tilt",
    "kinect_mirror",
    "kinect_microphone",
    "kinect_host_microphone",
    "show_achievement_notification",
    "local_network_permission_asked"
  ]) {
    assert.ok(cvars[key], `cvar ${key} missing from mock-cvars.json`);
  }
  assert.equal(cvars.show_achievement_notification.value, true);
  assert.equal(cvars.show_achievement_notification.defaultValue, true);
});

test("feature screens exist and preserve XenNative strings", () => {
  for (const file of [
    "UI-1x/x1/achievements.tsx",
    "UI-1x/x1/installed-content.tsx",
    "UI-1x/x1/local-network-offer.tsx"
  ]) {
    assert.ok(read(file).length > 100, `${file} should exist`);
  }
  assert.ok(!("graphics.screen.letterbox" in en));
  assert.ok(!("audio.yourMac" in en));
  assert.ok(!("graphics.renderer" in en));
});
