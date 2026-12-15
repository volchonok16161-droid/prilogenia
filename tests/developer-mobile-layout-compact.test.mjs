import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const js=await readFile(new URL('../prototype/developer-tools-runtime.js',import.meta.url),'utf8');
const html=new Function(js.replace(/^import .*?;\s*$/mg,'').replace('export function attachDeveloperTools','function attachDeveloperTools')+';return DEVELOPER_TOOLS_HTML;')();

test('mobile header is compact and keeps all four actions functional',()=>{
 assert.match(html,/id="devPrev"/);
 assert.match(html,/id="devPub"/);
 assert.match(html,/id="devMore"/);
 assert.match(html,/id="devClose"/);
 assert.match(html,/#devOverlay \.dv-bar\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\) 44px/);
 assert.match(html,/#devOverlay \.dv-bar>#devClose\{grid-column:3;grid-row:1/);
 for(const id of ['devExp','devImp','devGhBtn']) assert.match(html,new RegExp('id="'+id+'"'));
});
test('all three sections are segmented and show current selection',()=>{
 assert.match(html,/class:'dv-section-tabs'/);
 assert.match(html,/role:'group'/);
 assert.match(html,/class:'dv-section-tab'/);
 assert.match(html,/'aria-pressed':st.view===choice.id/);
 assert.match(html,/choices\.map\(function\(choice\)/);
 assert.match(html,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(html,/st\.search='';render\(\)/);
});
test('search and native equipment rows fit mobile width',()=>{
 assert.match(html,/class:'dv-list-search'/);
 assert.match(html,/aria-label':'Поиск по названию'/);
 assert.match(html,/class:'dv-builtin-item'/);
 assert.match(html,/class:'dv-builtin-name'/);
 assert.match(html,/class:'dv-item-chevron'/);
 assert.match(html,/overflow-wrap:anywhere/);
 assert.match(html,/min-height:52px/);
});
test('existing editing, preview, publication and autosave remain wired',()=>{
 for(const item of ['function renderEditor(){','function renderList(){','function previewNativeChecklist(){','function save(){','function publish(){']) assert.ok(html.includes(item),item);
 assert.match(html,/__TMH_NATIVE_PREVIEW_SOURCE__/);
 assert.match(html,/function operationSettingsTabs\(/);
});
