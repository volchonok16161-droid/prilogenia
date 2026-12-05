import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const embedded=await readFile(new URL("../prototype/embedded/complex.js",import.meta.url),"utf8");
const nativeHtml=new Function(embedded.replace("export default `","return `"))();

test("continue/new controls are attached before asynchronous authentication",()=>{
 const init=nativeHtml.indexOf("async function init(){");
 const next=nativeHtml.indexOf("function __tmhShowStartupFailure",init);
 const startup=nativeHtml.slice(init,next);
 assert.ok(init>0);
 assert.ok(startup.indexOf("setupCommonHandlers();")<startup.indexOf("await checkAuth()"));
 assert.equal(startup.match(/setupCommonHandlers\(\);/g)?.length,1);
 assert.match(nativeHtml,/if\(window\.__TMH_COMMON_HANDLERS_READY\)return/);
});
test("continue button awaits restoration and errors never erase existing draft",()=>{
 const start=nativeHtml.indexOf("document.getElementById('continueBtn').onclick=");
 const end=nativeHtml.indexOf("document.getElementById('newBtn').onclick",start);
 const handler=nativeHtml.slice(start,end);
 assert.match(handler,/onclick=async function\(\)/);
 assert.match(handler,/await startApp\(false\)/);
 assert.doesNotMatch(handler,/loadState\(\);startApp\(false\)/);
 assert.match(handler,/Сохранённые данные не удалены/);
 assert.doesNotMatch(handler,/fullClearState\(/);
 assert.match(handler,/finally\s*\{/);
});
test("fresh checklist action remains explicit; user data is not cleared by continue",()=>{
 const start=nativeHtml.indexOf("document.getElementById('newBtn').onclick=");
 const end=nativeHtml.indexOf("document.getElementById('btnSave').onclick",start);
 const handler=nativeHtml.slice(start,end);
 assert.match(handler,/await api\.beginNewOfflineChecklistInstance\(LS_KEY\)/);
 assert.match(handler,/await startApp\(true\)/);
 const restore=nativeHtml.slice(nativeHtml.indexOf("async function startApp(useNew)"),nativeHtml.indexOf("// ========================================================================\n// ТЕМЫ",nativeHtml.indexOf("async function startApp(useNew)")));
 assert.match(restore,/if\(useNew\)fullClearState\(\)/);
 assert.match(restore,/else\{const restored=await __tmhRestoreActiveOfflineState/);
});
