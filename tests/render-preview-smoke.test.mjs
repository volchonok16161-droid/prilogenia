import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.TMH_PREVIEW_URL;

test('deployed Render preview serves current app assets and boots in Chromium', { skip: !base }, async () => {
  const root = new URL('/', base).href;
  const assets = [
    '/prototype/checklist/',
    '/prototype/app-build-status.js',
    '/prototype/supabase-auth.js',
    '/prototype/developer-tools-runtime.js',
    '/prototype/checklist-risk-core.js',
    '/sw.js',
    '/oborudovanie.json',
    '/zona_riska.xlsx',
  ];

  let responses = [];
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      responses = await Promise.all(assets.map(async (path) => {
        const response = await fetch(new URL(path, base), { cache: 'no-store' });
        return { path, status: response.status, body: await response.arrayBuffer() };
      }));
      ready = responses.every((response) => response.status === 200 && response.body.byteLength > 0);
      if (ready) break;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  assert.equal(ready, true, JSON.stringify(responses.map(({ path, status, body }) => ({ path, status, bytes: body.byteLength }))));

  const auth = await (await fetch(new URL('/prototype/supabase-auth.js', base), { cache: 'no-store' })).text();
  const store = await (await fetch(new URL('/prototype/offline-checklist-store.js', base), { cache: 'no-store' })).text();
  const sw = await (await fetch(new URL('/sw.js', base), { cache: 'no-store' })).text();
  assert.match(auth, /dbName:\s*["']tmh-offline-vault-reset-20261211["']/);
  assert.match(auth, /window\.TMHAuth = api/);
  assert.doesNotMatch(auth, /deleteDatabase\s*\(/);
  assert.doesNotMatch(auth, /inspectLegacyOfflineVault|migrateLegacyOfflineVault|migrateLegacyChecklist|migrateCustomSnapshot|readCustomChecklistSnapshot|createOfflineVaultMigration/);
  assert.doesNotMatch(store, /migrateLegacySnapshot/);
  assert.match(sw, /checklist-cache-v304-single-cabinet-build-status/);
  assert.ok(sw.includes('prilogenia-stability-preview.onrender.com'));

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    const response = await page.goto(root, { waitUntil: 'domcontentloaded', timeout: 60000 });
    assert.equal(response?.ok(), true, 'Render root document must return HTTP 2xx');
    await page.waitForURL((url) => url.pathname.includes('/prototype/checklist/'), { timeout: 30000 });
    await page.waitForTimeout(5000);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload({ waitUntil: 'domcontentloaded' });
    let workbookSource;
    for (let attempt = 0; attempt < 15; attempt += 1) {
      workbookSource = await page.evaluate(async () => {
        const response = await fetch('/zona_riska.xlsx', { cache: 'no-store' });
        return { status: response.status, source: response.headers.get('x-tmh-published-source'), bytes: (await response.arrayBuffer()).byteLength };
      });
      if (workbookSource.source === 'github-test') break;
      await page.waitForTimeout(1000);
    }
    assert.equal(workbookSource.status, 200);
    assert.equal(workbookSource.source, 'github-test', JSON.stringify(workbookSource));
    assert.ok(workbookSource.bytes > 1000);
    assert.match(await page.title(), /Чек-лист/);
    assert.ok((await page.locator('body').innerText()).trim().length > 0);
    assert.deepEqual(pageErrors, [], 'No uncaught JavaScript exceptions during initial online boot');

    // Verify the installed shell can reopen the checklist with the network disabled.
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), { timeout: 20000 });
    await page.context().setOffline(true);
    try {
      const offlineResponse = await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
      assert.equal(offlineResponse?.ok(), true, 'Cached checklist route must reopen offline');
      await page.waitForURL((url) => url.pathname.includes('/prototype/checklist/'), { timeout: 15000 });
      await page.waitForTimeout(3000);
      assert.match(await page.title(), /Чек-лист/);
      assert.ok((await page.locator('body').innerText()).trim().length > 0, 'Checklist UI must render from the installed offline shell');
      assert.deepEqual(pageErrors, [], 'No uncaught JavaScript exceptions during offline boot');
    } finally {
      await page.context().setOffline(false);
    }
  } finally {
    await browser.close();
  }
});
