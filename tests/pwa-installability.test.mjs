import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile(new URL("../manifest.json", import.meta.url), "utf8"));
const checklistHtml = await readFile(new URL("../prototype/checklist/index.html", import.meta.url), "utf8");
const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
const runtime = await readFile(new URL("../prototype/checklist-runtime.js", import.meta.url), "utf8");
const activeRuntime = await readFile(new URL("../prototype/checklist-runtime-v191.js", import.meta.url), "utf8");
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

test("PWA manifest has explicit install identity, checklist scope and checklist launch URL", () => {
  assert.equal(manifest.id, "./prototype/checklist/");
  assert.equal(manifest.start_url, "./prototype/checklist/?source=pwa");
  assert.equal(manifest.scope, "./");
  for (const route of ["./", "./prototype/checklist/account.html", "./prototype/checklist-details.html"]) {
    const appBase = "https://tmh.test/prilogenia/";
    assert.ok(new URL(route, appBase).pathname.startsWith(new URL(manifest.scope, appBase).pathname));
  }
  assert.equal(manifest.display, "standalone");
});

test("PWA manifest declares valid-sized same-origin PNG icons for any and maskable", () => {
  for (const size of [192, 512]) {
    assert.ok(manifest.icons.some(icon => icon.sizes === size + "x" + size && icon.purpose === "any" && icon.type === "image/png" && icon.src === "./icon-" + size + ".png"));
    assert.ok(manifest.icons.some(icon => icon.sizes === size + "x" + size && icon.purpose === "maskable" && icon.type === "image/png" && icon.src === "./icon-maskable-" + size + ".png"));
  }
});

test("declared PWA icon files are real PNGs with their declared dimensions", async () => {
  for (const icon of manifest.icons) {
    const file = await readFile(new URL("../" + icon.src.replace(/^\.\//, ""), import.meta.url));
    assert.deepEqual(file.subarray(0, 8), pngSignature, icon.src + " must have a PNG signature");
    assert.equal(file.readUInt32BE(16), Number(icon.sizes.split("x")[0]), icon.src + " width");
    assert.equal(file.readUInt32BE(20), Number(icon.sizes.split("x")[1]), icon.src + " height");
  }
});

test("checklist entry and final standalone document retain PWA metadata", () => {
  assert.ok(checklistHtml.includes('<link rel="manifest" href="manifest.json">'));
  assert.ok(checklistHtml.includes('new URL("sw.js",appBase).href,{scope:appBase.pathname}'));
  assert.match(sw, /checklist-cache-v\d+/);
  assert.ok(activeRuntime.includes('<link rel="manifest" href="manifest.json">'));
});

test("service worker maps the clean checklist URL to its own offline entry point", () => {
  assert.match(sw, /APP_SHELL_PATHS\.add\(new URL\('\.\/prototype\/checklist\/'/);
  assert.ok(sw.includes("url.pathname === appPath('prototype/checklist/') || url.pathname === appPath('prototype/checklist')"));
  assert.match(sw, /caches\.match\('\.\/prototype\/checklist\/index\.html'\)/);
});

test("standalone checklist mounts the fixed bottom-left connection badge", async () => {
  assert.match(runtime, /tmhStandaloneConnectionRuntime/);
  assert.match(runtime, /position:fixed;left:10px;right:auto;bottom:/);
  assert.match(runtime, /Офлайн · локально/);
  assert.match(runtime, /Ожидает синхронизации/);
  assert.match(runtime, /tmh-offline-sync-status/);
});
