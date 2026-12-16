import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { uploadActFromChecklist } from "../prototype/checklist-act-in-checklist.js";

const USER="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CHECKLIST="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const FILE={name:"signed-scan.pdf",type:"application/pdf",size:1234};
const CONTEXT={stats:{percent:100,totalFields:20},workflow:{act:{preparedAt:"2026-11-28T15:00:00Z"}}};
test("does not save or upload an act before 100% and native preparation",async()=>{
 let saves=0;
 const shared={file:FILE,saveCloud:async()=>{saves++;return{row:{id:CHECKLIST}};},
  getApi:async()=>({getCurrentIdentity:async()=>({user:{id:USER}})})};
 await assert.rejects(uploadActFromChecklist({...shared,getContext:()=>({stats:{percent:99},workflow:CONTEXT.workflow})}),/100%/);
 await assert.rejects(uploadActFromChecklist({...shared,getContext:()=>({stats:{percent:100},workflow:{}})}),/Сначала сформируйте акт/);
 assert.equal(saves,0);
});
test("act upload saves cloud checklist first and persists owner scoped act",async()=>{
 const actions=[];
 const api={getCurrentIdentity:async()=>({user:{id:USER}}),client:{
  from(name){
   if(name==="checklists")return{select:()=>({eq:()=>({eq:()=>({single:async()=>({data:{id:CHECKLIST},error:null})})})})};
   if(name==="checklist_acts")return{insert:()=>({select:()=>({single:async()=>{actions.push("register");return{data:{id:CHECKLIST,uploaded_at:"2026-11-28T16:00:00Z"},error:null};}})})};
   throw new Error(name);
  },
  storage:{from:()=>({upload:async()=>{actions.push("upload");return{error:null}},remove:async()=>({error:null})})}
 }};
 const result=await uploadActFromChecklist({file:FILE,getContext:()=>CONTEXT,getApi:async()=>api,
  saveCloud:async()=>{actions.push("save");return{row:{id:CHECKLIST}};}});
 assert.deepEqual(actions,["save","upload","register"]);
 assert.equal(result.checklistId,CHECKLIST);
});
test("the native checklist gets a separate act attachment button",async()=>{
 const source=await readFile(new URL("../prototype/checklist-runtime.js",import.meta.url),"utf8");
 assert.match(source,/tmhActCopyUploadBtn/);
 assert.match(source,/uploadActFromChecklist\(/);
 assert.match(source,/__TMH_SAVE_CLOUD_BACKUP_CONTEXT/);
 assert.match(source,/Сначала сформируйте акт кнопкой/);
});
