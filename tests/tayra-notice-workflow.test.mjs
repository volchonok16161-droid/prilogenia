import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { TAYRA_WORKBOOK_SHEETS,normalizeDate,lookupCommissioning,listNoticeSigners,buildTayraNotice } from "../prototype/tayra-notice-template.js";

const rows={
 "Ввод в эксплуатацию":[TAYRA_WORKBOOK_SHEETS[0].header,["3ЭС5К","1 681","11.05.2026",""]],
 "Подписанты уведомлений":[TAYRA_WORKBOOK_SHEETS[1].header,...TAYRA_WORKBOOK_SHEETS[1].rows]
};
test("operational workbook provides a fillable commissioning sheet and editable signatories",()=>{
 assert.deepEqual(TAYRA_WORKBOOK_SHEETS.map(x=>x.name),["Ввод в эксплуатацию","Подписанты уведомлений"]);
 assert.equal(listNoticeSigners(rows)[0].name,"В.В. Марченко");
 assert.equal(listNoticeSigners(rows)[0].title,"Начальник службы обеспечения гарантийных обязательств");
 assert.equal(lookupCommissioning(rows,"3ЭС5К","1681").date,"11.05.2026");
 assert.equal(lookupCommissioning(rows,"2ЭС5К","1681").found,false);
 assert.equal(normalizeDate(46153).includes("."),true);
 assert.equal(normalizeDate("40.11.2026"),"");
});
test("Tayra defect descriptions are produced per block and only for negative answers",()=>{
 const cases=[
  {manufacturer:"ООО НЭМЗ «Тайра»",seal:"Нет",shaft:"Нет",section:"Секция №2",block:"U 1"},
  {manufacturer:"ЗАО «МЫС»",seal:"Нет",shaft:"Нет",section:"Секция №3",block:"U 2"}
 ];
 const notice=buildTayraNotice({
  general:{type:"3ЭС5К",number:"1681",date:"20.11.2026",place:"СЛД-11 БОГОТОЛ-СИБ",mileage:111086},
  cases,commissioningDate:"11.05.2026",signer:listNoticeSigners(rows)[0]});
 assert.equal(notice.caseCount,1);
 assert.equal(notice.defects,2);
 assert.match(notice.html,/следы течи воды по уплотнениям/);
 assert.match(notice.html,/следы течи воды в месте сочленения вала/);
 assert.doesNotMatch(notice.html,/ЗАО «МЫС»/);
 assert.match(notice.html,/ПРОЕКТ УВЕДОМЛЕНИЯ/);
 assert.ok(notice.missing.includes("регистрационный номер"));
 assert.ok(notice.missing.includes("дата регистрации"));
 assert.equal(notice.ready,false);
});
test("user-provided fields are escaped in printable document and photos are not embedded",()=>{
 const notice=buildTayraNotice({general:{type:"<img src=x onerror=alert(1)>",number:"A"},cases:[]});
 assert.ok(!notice.html.includes("<img src=x onerror"));
 assert.ok(notice.html.includes("&lt;img"));
 assert.ok(!notice.html.includes("<img "));
});
test("developer adds worksheets to the operational Excel without overwriting existing sheets",async()=>{
 const dev=await readFile(new URL("../prototype/developer-tools-runtime.js",import.meta.url),"utf8");
 const rt=await readFile(new URL("../prototype/checklist-runtime.js",import.meta.url),"utf8");
 assert.match(dev,/id=\\\"devNoticeXlsx/);
 assert.match(dev,/C\.xlsx\.addSheets\(buf,TAYRA_SHEETS\)/);
 assert.match(dev,/zona_riska_уведомления\.xlsx/);
 assert.match(rt,/tmhTayraNoticeBtn/);
 assert.match(rt,/__TMH_GET_TAYRA_CASES__/);
 assert.match(rt,/mountTayraNotice\(\)/);
});
