import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const dev = await readFile(new URL('../prototype/developer-tools-runtime.js', import.meta.url), 'utf8');
const sw = await readFile(new URL('../sw.js', import.meta.url), 'utf8');

test('equipment configuration publishes to the branch deployed by the active preview', () => {
  assert.match(dev, /branch:'feat\/operation-visibility-control',branchXlsx:'feat\/cloud-checklist-progress'/);
  assert.match(dev, /d\.branch='feat\/operation-visibility-control';d\.branchXlsx='feat\/cloud-checklist-progress'/);
  assert.match(dev, /cfg\.branch!=='feat\/operation-visibility-control'/);
  assert.match(dev, /branch:cfg\.branch/);
});

test('Excel workbook remains on its separate source branch and is refreshed by both previews', () => {
  assert.match(dev, /var workbookBranch=cfg\.branchXlsx\|\|'feat\/cloud-checklist-progress'/);
  assert.match(dev, /branch:workbookBranch/);
  assert.match(dev, /workbookBranch=cfg\.branchXlsx\|\|'feat\/cloud-checklist-progress'/);
  assert.match(sw, /prilogenia-progress-preview\.onrender\.com','prilogenia-operation-visibility-preview\.onrender\.com','prilogenia-stability-preview\.onrender\.com/);
});

test('isolated stability preview uses the test GitHub workbook source', () => {
  assert.match(sw, /checklist-cache-v321-authenticated-catalog-first/);
  assert.ok(sw.includes("testWorkbook=path===appPath('zona_riska.xlsx')"));
  assert.ok(sw.includes("'prilogenia-stability-preview.onrender.com'"));
});
