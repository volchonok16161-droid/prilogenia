import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { makeTayraDocx, wordNoticeReplacements } from "../prototype/tayra-word-document-v190.js";

const cases=[
 {manufacturer:"ООО НЭМЗ «Тайра»",shaft:"Нет",seal:"Да",section:"Секция №2",block:"U1"},
 {manufacturer:"ЗАО «МЫС»",shaft:"Нет",seal:"Нет",section:"Секция №3",block:"U2"},
];
const context={general:{type:"3ЭС5К",number:"1 681",date:"2026-11-20",place:"СЛД-11 БОГОТОЛ-СИБ",mileage:111086},commissioningDate:"11.05.2026",cases,signer:{name:"В.В. Марченко",title:"Начальник службы обеспечения гарантийных обязательств"}};
const fields=["REG_NO","REG_DATE","OBS_DATE","PLACE","LOCO_TYPE","LOCO_NUMBER","COMMISSIONED","MILEAGE","DEFECTS","SIGNER_TITLE","SIGNER_NAME"];
test("native Word placeholders are filled only from checklist values",()=>{
 const {values,defects,caseCount}=wordNoticeReplacements(context);
 assert.equal(caseCount,1);
 assert.equal(defects.length,1);
 assert.equal(values.OBS_DATE,"20.11.2026");
 assert.equal(values.LOCO_TYPE,"3ЭС5К");
 assert.equal(values.LOCO_NUMBER,"1 681");
 assert.equal(values.COMMISSIONED,"11.05.2026");
 assert.equal(values.SIGNER_NAME,"В.В. Марченко");
 assert.match(values.DEFECTS,/блока сх\. U1 на секция №2/);
 assert.doesNotMatch(values.DEFECTS,/U2/);
 assert.equal(values.REG_NO,"________");
});
test("true .docx builder edits Word XML only; preserves original package entries and styles",async()=>{
 const original='<w:document>'+fields.map(key=>'<w:t>{{'+key+'}}</w:t>').join("")+'</w:document>';
 const entries=new Map([["word/document.xml",original],["word/media/image1.jpeg","ORIGINAL LOGO"],["word/styles.xml","ORIGINAL STYLES"]]);
 let generated;
 function JSZip(){}
 JSZip.loadAsync=async()=>({
  file(name,value){if(value!==undefined){entries.set(name,value);return this}
   if(!entries.has(name))return null;
   return{async:async()=>entries.get(name)}
  },
  async generateAsync(options){generated={options,entries};return new Blob(["DOCX BLOB"])}
 });
 const result=await makeTayraDocx(new Uint8Array([0x50,0x4b]),context,JSZip);
 assert.equal(result.defects,1);
 assert.equal(result.caseCount,1);
 assert.ok(result.blob instanceof Blob);
 const xml=entries.get("word/document.xml");
 assert.ok(!xml.includes("{{DEFECTS}}"));
 assert.match(xml,/20\.11\.2026/);
 assert.equal(entries.get("word/media/image1.jpeg"),"ORIGINAL LOGO");
 assert.equal(entries.get("word/styles.xml"),"ORIGINAL STYLES");
 assert.equal(generated.options.compression,"DEFLATE");
});
test("unsafe names are XML escaped, and unrelated Word documents are rejected",async()=>{
 const original='<w:document>'+fields.map(key=>'<w:t>{{'+key+'}}</w:t>').join("")+'</w:document>';
 function fake(xml){function JSZip(){}JSZip.loadAsync=async()=>({file(name,value){if(value!==undefined)return this;return name==="word/document.xml"?{async:async()=>xml}:null},generateAsync:async()=>new Blob()});return JSZip}
 const word=await makeTayraDocx(new Uint8Array(),{...context,general:{...context.general,type:"<danger & name>"}},fake(original));
 assert.equal(word.defects,1);
 await assert.rejects(makeTayraDocx(new Uint8Array(),context,fake("<document/>")),/шаблон не подходит/);
});
test("app offers true Word download with user-original template, not renamed HTML",async()=>{
 const entry=await readFile(new URL("../prototype/checklist/index.html",import.meta.url),"utf8");
 const script=await readFile(new URL("../prototype/tayra-notice-ui-v190.js",import.meta.url),"utf8");
 const worker=await readFile(new URL("../sw.js",import.meta.url),"utf8");
 assert.match(entry,/checklist-runtime-v190\.js/);
 assert.match(script,/id="tmhTayraWordTemplate"/);
 assert.match(script,/id="tmhTayraWord"/);
 assert.match(script,/makeTayraDocx\(/);
 assert.match(script,/\.docx"/);
 assert.doesNotMatch(script,/Скачать HTML/);
 assert.match(worker,/prototype\/vendor\/jszip\.min\.js/);
});
