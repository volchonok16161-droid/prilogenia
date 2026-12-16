import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ACT_READY_STYLE, ACT_READY_UPDATE, ACT_READY_MOUNT } from "../prototype/checklist-act-ready.js";
import { getActLifecycle } from "../prototype/checklist-act-status.js";

test("act readiness uses the native checklist's true completion, never hard-coded progress",()=>{
 assert.match(ACT_READY_UPDATE,/Number\(stats\.technicalPercent\?\?stats\.percent\)>=100/);
 assert.match(ACT_READY_UPDATE,/Number\(stats\.totalInstances\)>0/);
 assert.match(ACT_READY_UPDATE,/actPrintBtnV5/);
 assert.match(ACT_READY_STYLE,/tmhActReadyPulse/);
 assert.match(ACT_READY_STYLE,/prefers-reduced-motion:reduce/);
 assert.match(ACT_READY_MOUNT,/MutationObserver/);
});
test("native checklist injects readiness into the existing updateStats and button",async()=>{
 const runtime=await readFile(new URL("../prototype/checklist-runtime.js",import.meta.url),"utf8");
 assert.match(runtime,/function updateStats\(\)\{const stats=computeStats\(\);__tmhSyncActReady\(stats\);/);
 assert.match(runtime,/ACT_READY_MOUNT/);
 assert.match(runtime,/ACT_READY_STYLE/);
 const patch=await readFile(new URL("../prototype/standalone-patches.js",import.meta.url),"utf8");
 assert.match(patch,/actPrintBtnV5/);
});
test("duplicate draft generator is removed while uploaded act remains accessible",async()=>{
 const page=await readFile(new URL("../prototype/checklist-details.html",import.meta.url),"utf8");
 assert.doesNotMatch(page,/draftAct|buildChecklistActDraft|Черновик акта/);
 assert.match(page,/Загрузить акт/);
 assert.match(page,/uploadChecklistAct\(api,/);
 assert.match(page,/getChecklistActLink\(api,/);
 assert.equal(getActLifecycle({}).stage,"not_prepared");
 assert.equal(getActLifecycle({uploadedAct:{id:"act",uploaded_at:"2026-11-28"}}).stage,"uploaded");
});
