import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source = await readFile(new URL("../sw.js", import.meta.url), "utf8");
test("offline runtime modules are in app shell cache without demo-only pages", () => {
  for (const path of ["offline-vault-crypto.js","offline-vault-db.js","offline-sync-runner.js","offline-sync-coordinator.js","offline-checklist-schema.js","supabase-auth.js","supabase-cloud-sync.js","supabase-cloud-photos.js"]) {
    assert.match(source, new RegExp(path.replaceAll(".", "\\.")));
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
  assert.match(source, /const cached = await cache\\.match\\(url\\.pathname\\) \\|\\| await caches\\.match\\(url\\.pathname\\)/);
  assert.match(source, /event\\.waitUntil\\(network\\.catch\\(\\(\\) => \\{\\}\\)\\)/);
  assert.match(source, /setTimeout\\(\\(\\) => resolve\\(cachedResponse\\(\\)\\), fresh\\?6500:1200\\)/);
  assert.match(source, /return await Promise\\.race\\(\\[network,/);
  assert.match(source, /if \\(cached\\) \\{/);
});
