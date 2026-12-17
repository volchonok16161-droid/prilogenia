import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source = await readFile(new URL("../sw.js", import.meta.url), "utf8");
test("offline runtime modules are in app shell cache without demo-only pages", () => {
  for (const path of ["offline-vault-crypto.js","offline-vault-db.js","offline-sync-runner.js","offline-sync-coordinator.js","offline-checklist-schema.js","supabase-auth.js","supabase-cloud-sync.js","supabase-cloud-photos.js"]) {
    assert.match(source, new RegExp(path.replaceAll(".", "\.")));
  }
  assert.doesNotMatch(source, /offline-legacy-migration-ui\.js/);
  assert.doesNotMatch(source, /offline-five-mode-demo\.html|offline-demo-photo-store\.js|offline-cleanup-demo\.html/);
  assert.match(source, /checklist-cache-v\d+/);
});
test("service worker caches GET only and excludes auth writes", () => {
  assert.match(source, /if \(req\.method !== 'GET'\) return/);
  assert.match(source, /const APP_SHELL = \[/);
});
test("reference data is served cache-first with a bounded background refresh", () => {
  assert.ok(source.includes("const cached = await cache.match(url.pathname) || await caches.match(url.pathname)"));
  assert.ok(source.includes("event.waitUntil(network.catch(() => {}))"));
  assert.ok(source.includes("// The cached workbook is sufficient to boot the checklist."));
  assert.ok(source.includes("return cachedResponse();"));
  assert.ok(source.includes("return await Promise.race([network,"));
  assert.ok(source.includes("if (cached) {"));
});
