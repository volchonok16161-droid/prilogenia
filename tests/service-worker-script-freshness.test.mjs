import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const worker=await readFile(new URL("../sw.js",import.meta.url),"utf8");
const root="https://test.local/";
function mock() {
 const handlers={},entries=new Map(),lifetime=[];
 let online=true,version=1;
 const canonical=x=>new URL(typeof x==="string"?x:x.url,root).href;
 class Request{constructor(url){this.url=canonical(url);this.method="GET";this.mode="cors"}}
 class Response{
  constructor(body,opt={}){this.body=body;this.status=opt.status??200;this.ok=this.status>=200&&this.status<300}
  clone(){return new Response(this.body,{status:this.status})}
 }
 const caches={
  async open(name){if(!entries.has(name))entries.set(name,new Map());const map=entries.get(name);return{match:async q=>map.get(canonical(q)),put:async(q,r)=>{map.set(canonical(q),r.clone())}};},
  async match(q){const key=canonical(q);for(const map of entries.values())if(map.has(key))return map.get(key)},
  async keys(){return [...entries.keys()]},async delete(name){return entries.delete(name)}
 };
 const self={location:{href:root,origin:new URL(root).origin},addEventListener:(name,fn)=>handlers[name]=fn,
  clients:{claim:async()=>{},matchAll:async()=>[]},skipWaiting(){}};
 async function fetch(req){if(!online)throw Error("offline");return new Response("module version "+version)}
 vm.runInNewContext(worker,{self,fetch,caches,Request,Response,URL,Promise,Error,setTimeout,console}, {filename:"sw.js"});
 return {
  setOnline:x=>{online=x},setVersion:x=>{version=x},
  async request(path){
   const waits=[];let response;
   handlers.fetch({request:new Request(path),waitUntil:x=>waits.push(x),respondWith:x=>{response=x}});
   assert.ok(response,"JavaScript request should be intercepted");
   const result=await response;
   await Promise.all(waits);
   return result.body;
  }
 };
}
test("required runtime stays coherent until a new service worker installs",async()=>{
 const app=mock();
 const runtime="/prototype/checklist-runtime-v191.js";
 assert.equal(await app.request(runtime),"module version 1");
 app.setVersion(2);
 assert.equal(await app.request(runtime+"?v=boot270"),"module version 1");
 app.setOnline(false);
 assert.equal(await app.request(runtime),"module version 1");
});
test("native checklist and notice scripts remain on the same cached shell version",async()=>{
 const app=mock();
 const runtime="/prototype/checklist-runtime-v191.js";
 const notice="/prototype/tayra-notice-template.js";
 await app.request(runtime);
 await app.request(notice);
 app.setVersion(3);
 assert.equal(await app.request(runtime),"module version 1");
 assert.equal(await app.request(notice),"module version 1");
});
