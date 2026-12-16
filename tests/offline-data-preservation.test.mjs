import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../prototype/supabase-auth.js', import.meta.url), 'utf8');

test('application upgrade never deletes or imports legacy checklist snapshots or the previous offline vault', () => {
  assert.doesNotMatch(source, /oldKeys\.forEach\s*\(\s*k\s*=>\s*localStorage\.removeItem\(k\)/);
  assert.doesNotMatch(source, /indexedDB\?\.deleteDatabase\s*\(\s*["']tmh-offline-vault["']\s*\)/);
  assert.match(source, /Keep prior local snapshots and vaults untouched; this standalone app never imports them/);
  assert.doesNotMatch(source, /migrateCustomSnapshot|migrateLegacyChecklist|migrateLegacyOfflineVault|inspectLegacyOfflineVault|createOfflineVaultMigration/);
});

test('standalone auth exposes no legacy vault or snapshot import APIs', () => {
  for (const name of ['inspectLegacyOfflineVault', 'migrateLegacyOfflineVault', 'migrateLegacyChecklist', 'migrateCustomSnapshot']) {
    assert.doesNotMatch(source, new RegExp(name));
  }
  assert.doesNotMatch(source, /offline-vault-migration\.js/);
  assert.doesNotMatch(source, /offline-legacy-migration-ui\.js/);
});

test('the active encrypted vault namespace remains stable while the previous database is preserved', async () => {
  const db = await readFile(new URL('../prototype/offline-vault-db.js', import.meta.url), 'utf8');
  assert.match(source, /const offlineVault = createOfflineVault\(\{database:\{dbName:["']tmh-offline-vault-reset-20261211["']\}\}\)/);
  assert.match(db, /const DB_NAME = ["']tmh-offline-vault["']/);
  assert.match(source, /tmh-offline-vault-reset-20261211/);
});
