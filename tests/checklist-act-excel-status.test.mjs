import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { inspectActForExcel } from "../prototype/checklist-act-excel-status.js";
import { DOCUMENT_EXPORT_RUNTIME } from "../prototype/checklist-document-export.js";
const OWNER="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const LOCAL="cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const ROW="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const KEY="checklist_complex::user:"+OWNER;
function harness({reference=true,remote=null,error=null}={}){
 const calls=[];
 const getContext=()=>({storageKey:KEY,state:{__cloudChecklistId:LOCAL}});
 const storage={getItem:k=>reference&&k===KEY+"::cloud-ref::"+LOCAL?JSON.stringify({id:ROW,revision:2}):null};
 const getApi=async()=>({getCurrentIdentity:async()=>({user:{id:OWNER}}),client:{from(table){
  assert.equal(table,"checklist_acts");
  return{select:()=>({eq:(name,value)=>{calls.push([name,value]);return{order:async()=>error?{error}:{data:remote?[
    {id:"dddddddd-dddd-4ddd-8ddd-dddddddddddd",checklist_id:ROW,uploaded_at:"2026-11-28T15:00:00Z",file_name:"signed.pdf"}
  ]:[],error:null}}}})};
 }}});
 return{getContext,storage,getApi,calls};
}
test("Excel act evidence uses verified owner-scoped Supabase metadata",async()=>{
 const h=harness({remote:true});
 const result=await inspectActForExcel(h);
 assert.equal(result.status,"Файл загружен (подпись не проверена)");
 assert.equal(result.checklistId,ROW);
 assert.equal(result.uploadedAt,"2026-11-28T15:00:00Z");
 assert.deepEqual(h.calls,[["owner_id",OWNER]]);
});
test("absence of confirmed upload differs from backend failure or missing cloud copy",async()=>{
 assert.equal((await inspectActForExcel(harness())).status,"Не загружен");
 assert.equal((await inspectActForExcel(harness({reference:false}))).status,"Нет облачной копии");
 assert.equal((await inspectActForExcel(harness({error:new Error("offline")}))).status,"Проверка недоступна");
});
test("Excel never asserts signature verification from a filename or uploaded attachment",()=>{
 assert.match(DOCUMENT_EXPORT_RUNTIME,/Подпись проверена/);
 assert.match(DOCUMENT_EXPORT_RUNTIME,/signature:'Нет подтверждения'/);
 assert.match(DOCUMENT_EXPORT_RUNTIME,/__tmhVerifiedActExportInfo/);
 assert.match(DOCUMENT_EXPORT_RUNTIME,/Дата загрузки файла/);
});
test("the native checklist offers signed act attachment and calls live status checker before export",async()=>{
 const source=await readFile(new URL("../prototype/checklist-runtime.js",import.meta.url),"utf8");
 assert.match(source,/Приложить подписанный акт/);
 assert.match(source,/inspectActForExcel/);
 assert.match(source,/__TMH_INSPECT_ACT_FOR_EXCEL__/);
 assert.match(source,/await window\.__TMH_INSPECT_ACT_FOR_EXCEL__\(\)/);
});
