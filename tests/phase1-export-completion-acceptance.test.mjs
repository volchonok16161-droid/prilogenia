import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = (p) => readFile(new URL("../"+p,import.meta.url),"utf8");
const [runtime,archive]=await Promise.all([
 read("prototype/checklist-runtime-v191.js"),
 read("prototype/checklist-photo-archive.js"),
]);
const start=runtime.indexOf("  // Preserve all photos independently");
const end=runtime.indexOf("  // Phase 1 rollout:",start);
assert.ok(start>0&&end>start,"full photo guard must be present");
const transform = new Function("source","mode","PHOTO_ARCHIVE_RUNTIME",runtime.slice(start,end)+"\nreturn source;");
const getArchive = new Function(archive.replaceAll("export ","")+"\nreturn PHOTO_ARCHIVE_RUNTIME;");
const archiveRuntime=getArchive();

test("all four real templates accept guard, full image archive and completion validation",async()=>{
 for(const mode of ["complex","tt","bi","hydro"]){
  const source = await read("prototype/embedded/"+mode+".js");
  const template = new Function(source.replace("export default `","return `"))();
  const compiled=transform(template,mode,archiveRuntime);
  for(const marker of [
    "await __psEnsureCloudReady();",
    "window.__tmhPhotoPending++",
    "await __tmhCreatePhotoArchive(",
    "__tmhExportStats.totalInstances<1",
    "var __tmhBaseComputeStats=computeStats;",
    "if(typeof __tmhOfflineSaveChain",
    "setTimeout(function(){URL.revokeObjectURL(url);},30000);"
  ])assert.ok(compiled.includes(marker),mode+" missing "+marker);
  assert.doesNotThrow(()=>new Function(compiled.slice(compiled.indexOf("var __tmhBaseComputeStats"),compiled.indexOf("async function exportWithPhotos()"))));
 }
});

test("incomplete or empty scope has 0% even when all general fields are set",()=>{
 const source = new Function("source","mode","PHOTO_ARCHIVE_RUNTIME",runtime.slice(start,end)+"\nreturn source;")(
    'function updateStats(){} async function exportWithPhotos(){ try{await __psReady();}catch(e){} const workbook = new ExcelJS.Workbook(); const buffer = await workbook.xlsx.writeBuffer(); } function updatePhotoRequirementForField(){}',
    "bi",archiveRuntime);
 assert.match(source,/scopeNotSelected:true/);
 assert.match(source,/__tmhExportStats.percent!==100/);
});
