import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root=fileURLToPath(new URL("../",import.meta.url));
const read=async name=>readFile(new URL("../"+name,import.meta.url),"utf8");

test("latest reference photos are linked to existing checked-in assets and prepared offline",async()=>{
 const entries=JSON.parse(await read("examples.json")).items;
 const assets=[...new Set(Object.values(entries).flatMap(pair=>Object.values(pair))
   .filter(value=>typeof value==="string").map(path=>path.startsWith("./")?path.slice(2):path))];
 assert.equal(Object.keys(entries).length,47);
 assert.equal(assets.length,87);
 const sw=await read("sw.js");
 for(const asset of assets){
   assert.match(asset,/^examples\/[a-zA-Z0-9_\-]+\.jpg$/);
   await access(resolve(root,asset));
   assert.ok(sw.includes("'./"+asset+"'"),"Image missing from offline cache: "+asset);
 }
});
test("main equipment operations were synchronized while old feature workflow remains",async()=>{
 const data=JSON.parse(await read("oborudovanie.json"));
 const equipment=new Map(data.equipment.map(e=>[e.id,e]));
 assert.equal(equipment.get("c_mwdj7akm").fields.length,9);
 assert.equal(equipment.get("c_mw4vsicv").fields[1].label,"Течи по уплотнениям БЦВ отсутствуют");
 assert.deepEqual(equipment.get("c_mwejasz2").checklists,[]);
 const embedded=await read("prototype/embedded/complex.js");
 assert.match(embedded,/Конструкция со спец болтом/);
 assert.match(embedded,/Комплектность ЩД \(При ТР-1\)/);
 assert.match(embedded,/Визуальный контроль несоосности регулировочного болта/);
 const runtime=await read("prototype/checklist-runtime.js");
 assert.match(runtime,/__TMH_GET_CLOUD_BACKUP_CONTEXT/);
 assert.match(runtime,/ACT_READY_STYLE/);
});
