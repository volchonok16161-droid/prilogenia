import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildTayraNotice } from "../prototype/tayra-notice-template-v191.js";
import { buildTayraWordXml } from "../prototype/tayra-notice-word-v191.js";

const context={general:{type:"3ЭС5К",number:"1 681",date:"20.11.2026",place:"СЛД-11 БОГОТОЛ-СИБ",mileage:111086},
 commissioningDate:"11.05.2026",cases:[{manufacturer:"ООО НЭМЗ «Тайра»",shaft:"Нет",seal:"Да",section:"Секция №2",block:"U1"}],
 signer:{name:"В.В. Марченко",title:"Начальник службы обеспечения гарантийных обязательств"}};

test("current Word notice uses only saved checklist values and preserves exact equipment location",()=>{
 const notice=buildTayraNotice(context);
 assert.equal(notice.caseCount,1);
 assert.equal(notice.defects,1);
 assert.match(notice.fields.defectText,/блока сх\. U1 на секции №2/);
 assert.match(notice.html,/20\.11\.2026 года/);
 assert.match(notice.html,/на электровозе 3ЭС5К № 1 681/);
 assert.match(notice.html,/11\.05\.2026/);
 assert.match(notice.html,/Секция №2, U1/);
 const xml=buildTayraWordXml(notice.fields);
 for(const value of ["3ЭС5К","1 681","20.11.2026","11.05.2026","111086","Секция №2, U1","В.В. Марченко"])
  assert.ok(xml.includes(value),value);
 assert.doesNotMatch(xml,/U2|ВИП-4000-2М/);
});

test("current route offers the bundled original Word template and true DOCX output",async()=>{
 const entry=await readFile(new URL("../prototype/checklist/index.html",import.meta.url),"utf8");
 const ui=await readFile(new URL("../prototype/tayra-notice-ui-v191.js",import.meta.url),"utf8");
 const word=await readFile(new URL("../prototype/tayra-notice-word-v191.js",import.meta.url),"utf8");
 assert.match(entry,/checklist-runtime-v191\.js/);
 assert.match(ui,/loadOriginalWordTemplate\(\)/);
 assert.match(ui,/fillOriginalWordDocx\(saved,lastFields\)/);
 assert.match(ui,/\.docx"/);
 assert.match(word,/embeddedOfficialTemplate\(\)/);
 assert.match(word,/name==="word\/document.xml"/);
});
