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
