import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const auth = await readFile(new URL("../prototype/supabase-auth.js", import.meta.url), "utf8");
const store = await readFile(new URL("../prototype/offline-checklist-store.js", import.meta.url), "utf8");
const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");

test("standalone auth does not expose a legacy migration entry point", () => {
  for (const name of ["inspectLegacyOfflineVault", "migrateLegacyOfflineVault", "migrateLegacyChecklist", "migrateCustomSnapshot"]) {
    assert.doesNotMatch(auth, new RegExp(name));
  }
  assert.doesNotMatch(auth, /createOfflineVaultMigration|legacyOfflineVault/);
  assert.match(auth, /window\.TMHAuth = api/);
  assert.match(auth, /tmh-offline-vault-reset-20261211/);
});

test("offline checklist store has no legacy snapshot importer", () => {
  assert.doesNotMatch(store, /migrateLegacySnapshot|putRecordIfAbsent/);
  assert.match(store, /vault\.encrypt\(value\)/);
  assert.match(store, /putRecordAndEnqueue/);
  assert.match(store, /readChecklist/);
});

test("the dormant legacy migration UI is not loaded by the auth bridge or service worker", async () => {
  assert.doesNotMatch(auth, /offline-legacy-migration-ui\.js/);
  assert.doesNotMatch(sw, /offline-legacy-migration-ui\.js/);
  assert.match(sw, /checklist-cache-v\d+/);
});

test("the fail-closed cross-vault guard cannot perform a transfer", async () => {
  const guard = await readFile(new URL("../prototype/offline-vault-migration.js", import.meta.url), "utf8");
  assert.match(guard, /throw new Error/);
  assert.match(guard, /migration is disabled/);
  assert.doesNotMatch(guard, /sourceDatabase|targetDatabase|\.migrate\(/);
});
