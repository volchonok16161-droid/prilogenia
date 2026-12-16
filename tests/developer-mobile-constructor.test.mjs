import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const file=await readFile(new URL('../prototype/developer-tools-runtime.js',import.meta.url),'utf8');
const html=new Function(file.replace(/^import .*?;\s*$/mg,'').replace('export function attachDeveloperTools','function attachDeveloperTools')+';return DEVELOPER_TOOLS_HTML;')();

test('mobile toolbar keeps primary preview and publication actions, while grouping advanced tools',()=>{
  assert.match(html,/id="devPrev"/);
  assert.match(html,/id="devPub"/);
  assert.match(html,/class="dv-more" id="devMore"/);
  for(const name of ['devExp','devImp','devGhBtn']) assert.match(html,new RegExp('id="'+name+'"'));
  assert.match(html,/#devOverlay \.dv-bar\{display:grid/);
});
test('equipment editor collapses layout settings but retains draft save and preview',()=>{
  assert.match(html,/class:'dv-equipment-settings'/);
  assert.match(html,/Настройки оборудования|Название, секции и размещение оборудования/);
  assert.match(html,/function renderEquipEditor\(E\)/);
  assert.match(html,/function save\(\)/);
  assert.match(html,/text:'👁 Предпросмотр формы'/);
});
test('operation navigator is searchable for custom and builtin equipment',()=>{
  assert.match(html,/function enhanceOperationNavigation\(E\)/);
  assert.match(html,/Найти операцию по названию/);
  assert.match(html,/card\.dataset\.searchText\.includes\(query\)/);
  assert.match(html,/enhanceOperationNavigation\(E\);\s*E\.scrollTop=previousScroll/);
  assert.match(html,/enhanceOperationNavigation\(E\);\s*renderMsgs\(\)/);
  assert.match(html,/dv-mobile-op-summary/);
  assert.match(html,/function operationSettingsTabs\(/);
});
test('notifications, photo policies and native preview still use existing models',()=>{
  assert.match(html,/function notificationEditor\(/);
  assert.match(html,/function exampleButtonEditor\(/);
  assert.match(html,/function simpleAnswerEditor\(/);
  assert.match(html,/function previewNativeChecklist\(/);
  assert.match(html,/window\.__TMH_NATIVE_PREVIEW_SOURCE__/);
});
