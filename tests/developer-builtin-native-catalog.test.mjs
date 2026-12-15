import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read=path=>readFile(new URL("../"+path,import.meta.url),"utf8");
const dev=await read("prototype/developer-tools-runtime.js");
const html=new Function(dev.replace(/^import .*?;\s*$/mg,"").replace("export function attachDeveloperTools","function attachDeveloperTools")+";return DEVELOPER_TOOLS_HTML;")();
const embedded=await read("prototype/embedded/complex.js");
const source=new Function(embedded.replace("export default `","return `"))();
function extractCatalog(name){
 const start=html.indexOf("var "+name+"=");
 assert.ok(start>=0,name+" missing");
 const a=start+("var "+name+"=").length;
 return JSON.parse(html.slice(a,html.indexOf(";\n",a)));
}
const catalog=extractCatalog("builtinFieldCatalog");
const photos=extractCatalog("builtinPhotoCatalog");
const awaitData=await read("examples.json");

test("built-in editor uses the actual complex checklist operation names, keys, choices and hints",()=>{
 const target=catalog.vb8;
 assert.deepEqual(target.map(x=>x.key),["zav","f0","f3","f1","f2","f5","f6","f4","f7"]);
 assert.equal(target[0].type,"text");
 assert.equal(target[0].label,"Заводской №");
 assert.deepEqual(target[2].options,["Да","Нет","Устранено"]);
 assert.deepEqual(target[2].ok,["Да"]);
 assert.match(target[2].hint,/касания регулировочного болта/);
 assert.equal(catalog.msud.length,5);
 assert.equal(catalog.nb514.length,6);
 assert.equal(Object.values(catalog).reduce((n,x)=>n+x.length,0),76);
 assert.equal(catalog.tt.length,15);
 assert.equal(catalog.gidro.length,7);
 assert.ok(source.includes("EQUIPMENT.push({id:'vb8'"));
});
test("native examples are shown as published reference photos and are not written into editable overrides",()=>{
 const json=JSON.parse(awaitData);
 assert.deepEqual(photos["vb8|f3"],json.items["cx|vb8|f3"]);
 assert.match(html,/function builtinPhotoGallery\(id,key\)/);
 assert.match(html,/examples:\[builtinPhotoGallery\(id,key\),parts\[3\]\]/);
 assert.match(html,/Фото-образец|Эталонные фотографии/);
});
test("editor keeps inherited native metadata read-only until user edits an operation",()=>{
 const start=html.indexOf("function builtinEditableView(");
 const end=html.indexOf("function renderEditor(){",start);
 const st={view:"builtin",builtinOverrides:{vb8:{title:"",fields:{}}},builtinWorking:[]};
 const helpers=new Function("st","copy",html.slice(start,end)+";return {builtinEditableView,commitBuiltinEdits};")(st,o=>JSON.parse(JSON.stringify(o)));
 const base=catalog.vb8[2],view=helpers.builtinEditableView(base,{});
 st.builtinWorking=[{id:"vb8",key:base.key,base,model:view}];
 helpers.commitBuiltinEdits();
 assert.deepEqual(st.builtinOverrides.vb8.fields,{});
 view.options.push("Новый ответ");
 helpers.commitBuiltinEdits();
 assert.deepEqual(st.builtinOverrides.vb8.fields.f3.options,["Да","Нет","Устранено","Новый ответ"]);
 assert.equal(base.options.length,3);
 assert.match(html,/var order=Array\.isArray\(o\.order\)&&o\.order\.length\?o\.order:keys\.slice\(\)/);
});
test("built-in text input is not forced into an empty choices editor",()=>{
 assert.match(html,/v\.type==='select'\?simpleAnswerEditor\(v\)/);
 assert.match(html,/Текстовое поле: сотрудник вводит значение вручную/);
 assert.match(html,/function exampleButtonEditor\(fl,createDefaults\)/);
 assert.match(html,/exampleButtonEditor\(v,false\)/);
});

