import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const helperSource=await readFile(new URL("../prototype/checklist-risk-assistant.js",import.meta.url),"utf8");
const ctx={window:{}};
vm.runInNewContext(helperSource,ctx);
const recommend=ctx.window.__TMH_RISK_ASSISTANT__.recommend;
const sheet={ "Комплексный":[[]], "ТТ":[[]], "БИ":[[]], "КМБ":[[]] };
const entries={
 complex:[{series:"2ЭС5К",number:"821",row:9,comment:"Проверка узла",depot:"СЛД-30",place:"Лянгасово"}],
 tt:[{series:"2ЭС5К",number:"800-850",row:12,comment:"По диапазону",depot:""}],
 bi:[{series:"2ЭС5К",number:"",row:5,comment:"Вся серия"}],
 housings:[{series:"3ЭС5К",number:"15",row:4}],
};
const core={
 FILE:"zona_riska.xlsx",
 store:{data:sheet},
 SHEET_BY_MODE:{complex:"Комплексный",tt:"ТТ",bi:"БИ",housings:"КМБ",hydro:"Гидродемпферы"},
 normSeries(value){const map={E:"Е",C:"С",K:"К"};return String(value||"").replace(/\s/g,"").toUpperCase().replace(/[ECK]/g,c=>map[c]);},
 numberMatches(cell,n){if(!cell)return true;return cell.split(/[;,\s]+/).some(x=>x===n||/^\d+-\d+$/.test(x)&&Number(n)>=Number(x.split("-")[0])&&Number(n)<=Number(x.split("-")[1]));},
 findSheet(data, wanted){return data[wanted]?wanted:null;},
 entriesFor(id){return entries[id]||[];}
};
const modes=Object.keys(core.SHEET_BY_MODE).map(id=>({id,title:id.toUpperCase()}));

test("assistant assigns matching locomotive to exact, range and whole-series rules",()=>{
 const r=recommend(core,{series:"2ЭС5К",number:"821"},modes);
 assert.equal(r.status,"ready");
 assert.deepEqual(Array.from(r.required,x=>x.id),["complex","tt","bi"]);
 assert.equal(r.required[0].rows[0].row,9);
 assert.equal(r.required[1].rows[0].numberRule,"800-850");
 assert.equal(r.required[2].rows[0].numberRule,"Вся серия");
 assert.deepEqual(Array.from(r.unmatched,x=>x.id),["housings"]);
 assert.deepEqual(Array.from(r.unknown,x=>x.id),["hydro"]);
});

test("assistant never uses partial number match 821 against 1821",()=>{
 const r=recommend(core,{series:"2ЭС5К",number:"1821"},modes);
 assert.deepEqual(Array.from(r.required,x=>x.id),["bi"]);
});

test("no workbook or missing series/number means no invented assignments",()=>{
 assert.equal(recommend({...core,store:{data:null}},{series:"2ЭС5К",number:"821"},modes).status,"unavailable");
 assert.equal(recommend(core,{series:"2ЭС5К",number:""},modes).status,"incomplete");
});

test("missing sheets remain uncertain instead of saying not required",()=>{
 const r=recommend(core,{series:"2ЭС5К",number:"821"},modes);
 assert.equal(r.unknown[0].reason,"Лист отсутствует в источнике");
});

test("risk UI shows checklist actions after recommendation",async()=>{
 const source=await readFile(new URL("../prototype/checklist-risk-viewer.js",import.meta.url),"utf8");
 const runtime=await readFile(new URL("../prototype/checklist-runtime-v191.js",import.meta.url),"utf8");
 assert.match(source,/Чек-листы для локомотива/);
 assert.match(source,/__TMH_RISK_ASSISTANT__/);
 assert.match(source,/url\.searchParams\.set\('mode',id\)/);
 assert.match(runtime,/checklist-risk-assistant\.js/);
 assert.ok(runtime.indexOf("checklist-risk-assistant.js")<runtime.indexOf("checklist-risk-viewer.js"));
});


test("zone of risk stays compact without catalogue or explanation disclosures",async()=>{
 const source=await readFile(new URL("../prototype/checklist-risk-viewer.js",import.meta.url),"utf8");
 const runtime=await readFile(new URL("../prototype/checklist-runtime-v191.js",import.meta.url),"utf8");
 assert.match(source,/rz-advisor-fields/);
 assert.match(source,/heading.textContent='Зона риска'/);
 assert.ok(runtime.includes('📍 Зона риска</button>'));
 assert.doesNotMatch(source,/Почему назначен|Справочник локомотивов|rz-advisor-catalog|catalogLimit/);
 assert.ok(!source.includes("ui.depot=el('select'"));
 assert.ok(!source.includes("ui.q=el('input'"));
});


test("series picker is a native dropdown populated from the risk workbook",async()=>{
 const source=await readFile(new URL("../prototype/checklist-risk-viewer.js",import.meta.url),"utf8");
 const runtime=await readFile(new URL("../prototype/checklist-runtime-v191.js",import.meta.url),"utf8");
 assert.ok(source.includes("ui.series=el('select')"));
 assert.ok(source.includes("C.entriesFor(m.id)"));
 assert.ok(source.includes("C.builtinSeries()"));
 assert.ok(source.includes("ui.series.addEventListener('change',change)"));
 assert.ok(!source.includes("ui.series=el('input')"));
 assert.ok(runtime.includes(".rz-advisor-fields input,.rz-advisor-fields select"));
});


test("risk zone hides missing-checklist-data notices from workers",async()=>{
 const source=await readFile(new URL("../prototype/checklist-risk-viewer.js",import.meta.url),"utf8");
 assert.ok(!source.includes("Нет данных для "));
 assert.ok(!source.includes("result.unknown.forEach"));
});
