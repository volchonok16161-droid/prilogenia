import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { matchingTayraLeaks, noticeReadiness } from "../prototype/tayra-notice-ui-v187.js";

const read=path=>readFile(new URL("../"+path,import.meta.url),"utf8");

test("checklist entry uses fresh names so previous service worker does not return stale script",async()=>{
 const entry=await read("prototype/checklist/index.html");
 const worker=await read("sw.js");
 const runtime=await read("prototype/checklist-runtime-v187.js");
 assert.match(entry,/prototype\/checklist-runtime-v187\.js\?v=boot187/);
 assert.match(runtime,/tayra-notice-ui-v187\.js/);
 assert.match(worker,/\.\/prototype\/checklist-runtime-v187\.js/);
 assert.match(worker,/\.\/prototype\/tayra-notice-ui-v187\.js/);
 assert.match(worker,/if \(isSameOrigin && \/\\\.\(\?:js\|mjs\)\$\//);
});
test("new notification module has the complete dependency graph and does not stop saved state",async()=>{
 const ui=await read("prototype/tayra-notice-ui-v187.js");
 const runtime=await read("prototype/checklist-runtime-v187.js");
 assert.match(ui,/import \{ buildTayraNotice, lookupCommissioning, listNoticeSigners \}/);
 assert.match(ui,/export function noticeReadiness\(/);
 assert.match(ui,/id="tmhTayraSignerSelect"/);
 assert.match(runtime,/catch\(error\)\{console\.warn\('Tayra notice update failed; checklist remains available'/);
 const case1={manufacturer:"ООО НЭМЗ «Тайра»",seal:"Да",shaft:"Нет"};
 const case2={manufacturer:"ЗАО «МЫС»",seal:"Нет",shaft:"Нет"};
 assert.deepEqual(matchingTayraLeaks([case2,case1]),[case1]);
 assert.equal(noticeReadiness([case1],{percent:100}).enabled,true);
 assert.equal(noticeReadiness([case2],{percent:100}).visible,false);
});
