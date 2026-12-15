import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildChecklistDetailTimeline } from "../prototype/checklist-detail-timeline.js";

test("timeline shows only persisted, dated records and sorts most recent first",()=>{
  const events=buildChecklistDetailTimeline(
    {created_at:"2026-11-20T08:00:00Z",updated_at:"2026-11-22T09:00:00Z"},
    {excelRequestedAt:"2026-11-21T11:00:00Z",actPreparedAt:"2026-11-22T12:00:00Z"},
    {id:"act-1",uploaded_at:"2026-11-23T09:00:00Z"}
  );
  assert.equal(events.length,5);
  assert.deepEqual(events.map(x=>x.title),[
    "Акт загружен","Акт подготовлен к печати","Облачная запись обновлена",
    "Запрошена выгрузка Excel","Чек-лист создан"
  ]);
});
test("timeline never invents Excel, act, or upload events from progress",()=>{
  const events=buildChecklistDetailTimeline(
    {created_at:"2026-11-20T08:00:00Z",updated_at:null},
    {percentage:100,actUploadedAt:"2026-11-22T12:00:00Z"},
    {uploaded_at:"2026-11-23T09:00:00Z"}
  );
  assert.deepEqual(events.map(x=>x.title),["Чек-лист создан"]);
  assert.deepEqual(buildChecklistDetailTimeline({}, {}, null),[]);
});
test("detail page keeps one compact progress section without rendering a duplicate timeline",async()=>{
  const html=await readFile(new URL("../prototype/checklist-details.html",import.meta.url),"utf8");
  assert.match(html,/id="percent"/);
  assert.match(html,/id="deviations"/);
  assert.match(html,/id="status"/);
  assert.doesNotMatch(html,/id="timeline"/);
  assert.doesNotMatch(html,/buildChecklistDetailTimeline\(row,w,act\)/);
  assert.match(html,/aria-valuenow/);
});

test("signed act is displayed in the current details page without opening a new browser window",async()=>{
 const html=await readFile(new URL("../prototype/checklist-details.html",import.meta.url),"utf8");
 assert.match(html,/id="actViewer"/);
 assert.match(html,/await openActViewer\(signed\)/);
 assert.doesNotMatch(html,/window\.open\(/);
});
test("offline application caches the inspection timeline dependency",async()=>{
 const sw=await readFile(new URL("../sw.js",import.meta.url),"utf8");
 assert.match(sw,/\.\/prototype\/checklist-detail-timeline\.js/);
 assert.match(sw,/checklist-cache-v300-stability-preview-workbook-source/);
});
