import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readRiskSelection,applyRiskSelection,RISK_SELECTION_RUNTIME } from "../prototype/checklist-risk-navigation.js";
const load=path=>readFile(new URL("../"+path,import.meta.url),"utf8");

test("risk-zone URL transfers the exact locomotive without trusting arbitrary query strings",()=>{
 assert.deepEqual(readRiskSelection("?mode=tt&riskSeries=2%D0%AD%D0%A15%D0%9A&riskNumber=821"),
   {series:"2ЭС5К",number:"821"});
 assert.equal(readRiskSelection("?riskSeries=<script>&riskNumber=821"),null);
 assert.equal(readRiskSelection("?riskSeries=2%D0%AD%D0%A15%D0%9A&riskNumber=821abc"),null);
});

test("blank new checklist receives requested series, number and depot",()=>{
 const state={general:{type:"",number:"",depot:"",place:""},values:{},selected:[],selectedSections:[]};
 const result=applyRiskSelection(state,{series:"2ЭС5К",number:"821"},()=>({depot:"СЛД-30 ЛЯНГАСОВО-ЗАП"}));
 assert.equal(result.status,"applied");
 assert.equal(state.general.type,"2ЭС5К");
 assert.equal(state.general.number,"821");
 assert.equal(state.general.depot,"СЛД-30 ЛЯНГАСОВО-ЗАП");
});

test("continuing the same locomotive preserves responses and photos",()=>{
 const photo="data:image/jpeg;base64,ABCD";
 const state={general:{type:"2ЭС5К",number:"821",mileage:"55456"},values:{"s1":{f1:"NOK",f1_photo:photo}}};
 assert.equal(applyRiskSelection(state,{series:"2ЭС5К",number:"821"}).status,"same");
 assert.equal(state.values.s1.f1_photo,photo);
 assert.equal(state.general.mileage,"55456");
});

test("opening another locomotive never silently overwrites saved work",()=>{
 const state={general:{type:"2ЭС5К",number:"591"},values:{"s1":{f1:"OK"}}};
 const snapshot=JSON.stringify(state);
 assert.equal(applyRiskSelection(state,{series:"2ЭС5К",number:"821"}).status,"conflict");
 assert.equal(JSON.stringify(state),snapshot);
});

test("a partially selected other-series inspection is not overwritten",()=>{
 const state={general:{type:"3ЭС5К",number:"",mileage:"1220"},selectedSections:["1"],values:{}};
 assert.equal(applyRiskSelection(state,{series:"2ЭС5К",number:"821"}).status,"conflict");
 assert.equal(state.general.type,"3ЭС5К");
});

test("risk-zone button navigates within same browser tab and passes both fields",async()=>{
 const source=await load("prototype/checklist-risk-viewer.js");
 assert.match(source,/window\.location\.assign\(url\.href\)/);
 assert.match(source,/searchParams\.set\('riskSeries',series\)/);
 assert.match(source,/searchParams\.set\('riskNumber',number\)/);
 assert.doesNotMatch(source,/window\.open\(url\.href/);
});

test("each native mode applies risk selection only after restoring state",async()=>{
 const runtime=await load("prototype/checklist-runtime-v191.js");
 const start=runtime.indexOf("  // Risk-zone handoff occurs AFTER signed-in draft restoration");
 const end=runtime.indexOf("  // Preserve all photos independently",start);
 assert.ok(start>=0&&end>start,"risk handoff injection must be present");
 const transform=new Function("source","RISK_SELECTION_RUNTIME",runtime.slice(start,end)+"return source;");
 for(const mode of ["complex","bi","tt","hydro"]){
   const src=await load("prototype/embedded/"+mode+".js");
   const tpl=new Function(src.replace("export default `","return `"))();
   const generated=transform(tpl,RISK_SELECTION_RUNTIME);
   const p=generated.indexOf("async function startApp(");
   const injection=generated.indexOf("__tmhApplyPendingRiskSelection();",p);
   const nextType=generated.indexOf("const type",p);
   assert.ok(p>=0&&injection>p&&nextType>injection,mode+": injection must follow state restore");
   assert.match(generated,/url\.searchParams\.delete\('riskSeries'\)/);
   assert.match(generated,/applyRiskSelection\(STATE,sel/);
 }
});
