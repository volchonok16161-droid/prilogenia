import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../prototype/supabase-auth.js', import.meta.url), 'utf8');

test('application upgrade never bulk-deletes legacy checklist snapshots or the previous offline vault', () => {
  assert.doesNotMatch(source, /oldKeys\.forEach\s*\(\s*k\s*=>\s*localStorage\.removeItem\(k\)/);
  assert.doesNotMatch(source, /indexedDB\?\.deleteDatabase\s*\(\s*["']tmh-offline-vault["']\s*\)/);
  assert.match(source, /Preserve legacy local snapshots and the previous encrypted vault/);
});

test('legacy checklist migration remains explicit and verifies the imported snapshot', () => {
  assert.match(source, /async function migrateLegacyChecklist\(storageId, snapshot, confirmed = false\)/);
  assert.match(source, /if \(confirmed !== true\) throw new Error/);
  assert.match(source, /JSON\.stringify\(imported\.value\) !== JSON\.stringify\(snapshot\)/);
});

test('the application retains the currently active encrypted vault namespace while leaving the legacy database intact', async () => {
  const auth = source;
  const db = await readFile(new URL('../prototype/offline-vault-db.js', import.meta.url), 'utf8');
  assert.match(auth, /const offlineVault = createOfflineVault\(\{database:\{dbName:["']tmh-offline-vault-reset-20261211["']\}\}\)/);
  assert.match(db, /const DB_NAME = ["']tmh-offline-vault["']/);
  assert.match(auth, /tmh-offline-vault-reset-20261211/);
});
