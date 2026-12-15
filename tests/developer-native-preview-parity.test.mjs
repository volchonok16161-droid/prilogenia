import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const devSource = await readFile(new URL("../prototype/developer-tools-runtime.js",import.meta.url),"utf8");
const nativeSource = await readFile(new URL("../prototype/embedded/complex.js",import.meta.url),"utf8");
const toolsHtml = new Function(devSource.replace(/^import .*?;\s*$/mg,"").replace("export function attachDeveloperTools","function attachDeveloperTools")+";return DEVELOPER_TOOLS_HTML;")();
const nativeHtml = new Function(nativeSource.replace("export default `","return `"))();
const begin=toolsHtml.indexOf("function previewNativeChecklist(){");
const end=toolsHtml.indexOf("function previewSelectedEquipment(){",begin);
assert.ok(begin>0&&end>begin);
const previewFunction=toolsHtml.slice(begin,end);

test("native preview keeps operation styling and published OK/NOK photo renderer",()=>{
 assert.ok(nativeHtml.includes("function renderEquip(){"));
 assert.ok(previewFunction.includes("window.__TMH_NATIVE_PREVIEW_EXAMPLE_PATCH__"));
 assert.ok(previewFunction.includes("var visual='<style"));
 assert.doesNotMatch(previewFunction,/\.oknok-btn img\.oknok-thumb\{display:none/);
 assert.doesNotMatch(previewFunction,/\.tmh-reference-example-btn img\{display:none/);
 assert.doesNotMatch(previewFunction,/var previewStyles=/);
 assert.doesNotMatch(previewFunction,/var thumbCode=/);
 assert.match(toolsHtml,/if\(previewNativeChecklist\(\)\)return; say\('warn'/);
});

test("preview receives unpublished equipment, custom checklist mode and built-in edits",()=>{
 const elements={devPrevFrame:{innerHTML:"",appendChild(x){this.frame=x}},
  devPrevStatus:{textContent:""},devPreview:{classList:{add(){}}}};
 const document={createElement(type){
  assert.equal(type,"iframe");
  return{setAttribute(){},style:{},addEventListener(){}};
 }};
 const draft={id:"k_inspection",title:"Custom checklist",equipment:["c_new"]};
 const config={list:[{id:"c_new",title:"New equipment",fields:[{key:"f1",label:"Photo operation",type:"select",photo:"always"}]}],
  builtinOverrides:{vb8:{title:"Updated VB-8 title"}},issues:[]};
 const context={window:{__TMH_NATIVE_PREVIEW_SOURCE__:nativeHtml,
    __TMH_NATIVE_PREVIEW_EXAMPLE_PATCH__:"window.__TEST_REFERENCE_PHOTOS__=true;"},
  document,
  st:{view:"ck",checks:[draft],csel:0,items:[]},
  cleaned:()=>config,copy:v=>JSON.parse(JSON.stringify(v)),
  say:()=>{throw new Error("unexpected warning")},
  $:id=>elements[id],STATE:{general:{type:"2ЭС5К",number:"591"}}};
 const fn=new Function(...Object.keys(context),previewFunction+";return previewNativeChecklist;")(...Object.values(context));
 assert.equal(fn(),true);
 const src=elements.devPrevFrame.frame.srcdoc;
 assert.ok(src.includes("Photo operation"));
 assert.ok(src.includes("window.__TMH_PREVIEW_BUILTIN_OVERRIDES__"));
 assert.ok(src.includes("Updated VB-8 title"));
 assert.ok(src.includes("m=window.__EMBEDDED_MODE__"));
 assert.ok(src.includes("window.__TEST_REFERENCE_PHOTOS__=true"));
 assert.ok(src.includes("function renderEquip(){"));
 assert.ok(!src.includes(".oknok-btn img.oknok-thumb{display:none!important}"));
 assert.ok(elements.devPrevStatus.textContent.includes("Custom checklist"));
});
