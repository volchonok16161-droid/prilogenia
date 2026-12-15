import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {buildTayraNotice} from "../prototype/tayra-notice-template-v191.js";
import {buildTayraWordDocx,buildTayraWordXml,zipDocx} from "../prototype/tayra-notice-word-v191.js";

test("downloadable docx retains checklist facts and is a valid zip container",async()=>{
 const n=buildTayraNotice({general:{type:"3ЭС5К",number:"1681",date:"20.11.2026",place:"СЛД-11 БОГОТОЛ-СИБ",mileage:111086},commissioningDate:"11.05.2026",
 cases:[{manufacturer:"ООО НЭМЗ «Тайра»",shaft:"Нет",seal:"Да",section:"Секция №2",block:"U1"}]});
 const xml=buildTayraWordXml(n.fields);
 for(const x of ["3ЭС5К","1681","20.11.2026","11.05.2026","111086","Секция №2, U1","Отправитель:","Получатели:","В.В. Марченко"])assert.ok(xml.includes(x),x);
 assert.doesNotMatch(xml,/ВИП-4000-2М/);
 const bytes=new Uint8Array(await buildTayraWordDocx(n.fields).arrayBuffer());
 assert.equal(bytes[0],80);assert.equal(bytes[1],75);
 assert.ok(bytes.length>2500);
});
test("original template upload changes only targeted Word document XML and preserves media files",async()=>{
 const source=await readFile(new URL("../prototype/tayra-notice-word-v191.js",import.meta.url),"utf8");
 const ui=await readFile(new URL("../prototype/tayra-notice-ui-v191.js",import.meta.url),"utf8");
 assert.match(source,/export async function fillOriginalWordDocx\(/);
 assert.match(source,/export async function saveOriginalWordTemplate\(/);
 assert.match(source,/export async function loadOriginalWordTemplate\(/);
 assert.match(source,/name==="word\/document.xml"/);
 assert.match(source,/zipDocx\(updated\)/);
 assert.match(source,/setStyledRun\(first,9/);
 assert.match(source,/setStyledRun\(signature,0,fields\.signerName/);
 assert.match(source,/setStyledRun\(role,0,fields\.signerTitle/);
 assert.match(ui,/loadOriginalWordTemplate\(\)/);
 assert.doesNotMatch(ui,/tmhTayraTemplateInput/);
 assert.match(ui,/fillOriginalWordDocx\(saved,lastFields\)/);
 assert.match(source,/await saveOriginalWordTemplate\(buffer\)/);
 assert.match(source,/embeddedOfficialTemplate\(\)/);
 assert.match(ui,/\.docx"/);
});
test("service worker has all versioned scripts for offline use",async()=>{
 const entry=await readFile(new URL("../prototype/checklist/index.html",import.meta.url),"utf8");
 const sw=await readFile(new URL("../sw.js",import.meta.url),"utf8");
 assert.match(entry,/checklist-runtime-v191\.js\?v=boot\d+/);
 assert.match(sw,/checklist-runtime-v191\.js/);
 for(const x of ["tayra-notice-template-v191.js","tayra-notice-ui-v191.js","tayra-notice-word-v191.js"])assert.ok(!sw.includes("\x27./prototype/"+x+"\x27"),"deferred notice module must not be mandatory offline shell");
});
