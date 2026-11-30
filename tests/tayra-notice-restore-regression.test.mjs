import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { matchingTayraLeaks, noticeReadiness } from "../prototype/tayra-notice-ui.js";
import { buildTayraNotice, listNoticeSigners } from "../prototype/tayra-notice-template.js";

const tayra={manufacturer:"ООО НЭМЗ «Тайра»",seal:"Да",shaft:"Нет",section:"Секция №1",block:"U 1"};
const mys={manufacturer:"ЗАО «МЫС»",seal:"Нет",shaft:"Нет"};
test("Tayra notice module retains all imported template helpers after modal change",()=>{
 const signer=listNoticeSigners(null)[0];
 const draft=buildTayraNotice({
  general:{type:"3ЭС5К",number:"1681",date:"30.11.2026",place:"Депо",mileage:100000},
  cases:[tayra],signer
 });
 assert.equal(draft.caseCount,1);
 assert.match(draft.html,/В\.В\. Марченко/);
 assert.match(draft.html,/следы течи воды/);
});
test("notice cannot block resume and only appears on a confirmed Tayra leak",()=>{
 assert.equal(matchingTayraLeaks([mys]).length,0);
 assert.equal(noticeReadiness([tayra,mys],{percent:60}).enabled,false);
 assert.equal(noticeReadiness([tayra,mys],{percent:100}).enabled,true);
 assert.equal(noticeReadiness([mys],{percent:100}).visible,false);
});
test("worker catches optional notice rendering failure instead of aborting restoration",async()=>{
 const runtime=await readFile(new URL("../prototype/checklist-runtime.js",import.meta.url),"utf8");
 assert.match(runtime,/try\{if\(typeof window\.__TMH_UPDATE_TAYRA_NOTICE__/);
 assert.match(runtime,/catch\(error\)\{console\.warn\('Tayra notice update failed; checklist remains available'/);
 const ui=await readFile(new URL("../prototype/tayra-notice-ui.js",import.meta.url),"utf8");
 assert.match(ui,/import \{ buildTayraNotice, lookupCommissioning, listNoticeSigners \}/);
 assert.match(ui,/export function noticeReadiness\(/);
 assert.match(ui,/id="tmhTayraSignerSelect"/);
});
