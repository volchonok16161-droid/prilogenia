import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read=path=>readFile(new URL("../"+path,import.meta.url),"utf8");
const risk=await read("prototype/checklist-risk-core.js");
const dev=await read("prototype/developer-tools-runtime.js");
const index=await read(".github/fixtures/legacy-index.html.txt");
const act=await read("prototype/checklist-system-act.js");

function extractFunction(source,name){
  const start=source.indexOf("function "+name+"(");
  assert.ok(start>=0,name+" missing");
  const brace=source.indexOf("{",start);
  let depth=0,quote="",escape=false;
  for(let i=brace;i<source.length;i++){
    const c=source[i];
    if(quote){if(escape)escape=false;else if(c==="\\")escape=true;else if(c===quote)quote="";continue;}
    if(c==="'"||c==='"'||c==="`"){quote=c;continue;}
    if(c==="{")depth++;
    if(c==="}"&&--depth===0)return source.slice(start,i+1);
  }
  throw new Error("Unclosed "+name);
}

test("built-in operation visibility supports manual and date-based hiding",()=>{
  assert.match(risk,/if\(v\.hidden===true\)o\.hidden=true/);
  assert.match(risk,/o\.hiddenUntil=v\.hiddenUntil/);
  assert.match(risk,/return !!setting\.hiddenUntil&&today>setting\.hiddenUntil/);
  assert.match(dev,/checked:v\.hidden===true/);
  assert.match(dev,/type:'date',value:v\.hiddenUntil\|\|''/);
  assert.match(dev,/hiddenUntil/);
});

test("hidden operations are removed from the equipment field list used by all downstream modules",()=>{
  assert.match(risk,/eq\.fields=fields\.filter\(function\(f\)/);
  assert.match(index,/for\(const field of eq\.fields\)/);
  assert.match(index,/const fields=eq\.fields\.filter\(f=>f\.key!=='zav'\)/);
  assert.match(act,/__tmhActOriginalStats\(\)/);
  assert.match(act,/Number\(stats\.percent\)!==100/);
});

test("expired visibility settings restore operations without deleting saved answers",()=>{
  const fn=extractFunction(risk,"applyBuiltinOverrides");
  const apply=new Function("cleanNotification",fn+";return applyBuiltinOverrides;")(()=>({}));
  const now=new Date(),date=n=>{const d=new Date(now);d.setDate(d.getDate()+n);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
  const equipment=()=>[{id:"vb8",fields:[{key:"f3",label:"Контроль"}]}];
  const manual=equipment();apply(manual,{vb8:{fields:{f3:{hidden:true}}}});
  assert.equal(manual[0].fields.length,0);
  const future=equipment();apply(future,{vb8:{fields:{f3:{hidden:true,hiddenUntil:date(1)}}}});
  assert.equal(future[0].fields.length,0);
  const expired=equipment();apply(expired,{vb8:{fields:{f3:{hidden:true,hiddenUntil:date(-1)}}}});
  assert.equal(expired[0].fields.length,1);

  const newlyAdded=()=>[{id:"vb8",fields:[]}];
  const newManual=newlyAdded();apply(newManual,{vb8:{fields:{newOp:{label:"Новая операция",hidden:true}}}});
  assert.equal(newManual[0].fields.length,0);
  const newFuture=newlyAdded();apply(newFuture,{vb8:{fields:{newOp:{label:"Новая операция",hidden:true,hiddenUntil:date(1)}}}});
  assert.equal(newFuture[0].fields.length,0);
  const newExpired=newlyAdded();apply(newExpired,{vb8:{fields:{newOp:{label:"Новая операция",hidden:true,hiddenUntil:date(-1)}}}});
  assert.equal(newExpired[0].fields.length,1);
  assert.equal(newExpired[0].fields[0].label,"Новая операция");
});
