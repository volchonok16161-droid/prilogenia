import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describeConnection, CONNECTION_RUNTIME } from "../prototype/checklist-connection-status.js";
const read = p => readFile(new URL("../"+p,import.meta.url),"utf8");

test("online hint alone never means server reachable or data synced",()=>{
 const view=describeConnection({onlineHint:true,reachable:null});
 assert.equal(view.network,"checking");
 assert.equal(view.syncState,"unknown");
 assert.doesNotMatch(view.networkText,/доступен$/);
});
test("HTTP success and unsent offline edits show distinct indicators",()=>{
 const state=describeConnection({reachable:true,onlineHint:true,sync:{status:"pending-sync",pendingCount:5}});
 assert.equal(state.network,"available");
 assert.equal(state.syncState,"pending");
 assert.match(state.syncText,/Не отправлено/);
});
test("backend failure overrides browser online flag",()=>{
 const view=describeConnection({reachable:false,onlineHint:true,sync:{status:"synced"}});
 assert.equal(view.network,"unavailable");
 assert.notEqual(view.syncState,"synced");
});
test("queue conflict is never called synced",()=>{
 const view=describeConnection({reachable:true,sync:{status:"conflict",pendingCount:2}});
 assert.equal(view.syncState,"error");
});
test("embedded runtime uses CORS and response.ok instead of opaque no-cors fetch",async()=>{
 const auth=await read("prototype/supabase-auth.js");
 assert.match(auth,/checkServiceHealth[\s\S]*?apikey: SUPABASE_PUBLISHABLE_KEY/);
 assert.match(auth,/mode: "cors"/);
 assert.match(CONNECTION_RUNTIME,/checkServiceHealth\(controller.signal\)/);
 assert.match(CONNECTION_RUNTIME,/response\.ok/);
 assert.doesNotMatch(CONNECTION_RUNTIME,/mode:"no-cors"/);
 assert.match(CONNECTION_RUNTIME,/AbortController/);
});
test("all four checklist templates have obsolete connection writers removed by the runtime",async()=>{
 const runtime=await read("prototype/checklist-runtime-v191.js");
 const start=runtime.indexOf("  // Templates were originally authored");
 const end=runtime.indexOf("  source = risk.applyRegistry",start);
 assert.ok(start>0&&end>start);
 const transform=new Function("source",runtime.slice(start,end)+"return source;");
 for(const mode of ["complex","bi","tt","hydro"]){
  const template=new Function((await read("prototype/embedded/"+mode+".js")).replace("export default `","return `"))();
  const updated=transform(template);
  assert.doesNotMatch(updated,/__TMH_BADGE_EVENTS_BOUND/,mode);
  assert.doesNotMatch(updated,/__tmhBadgeText/,mode);
 }
});
