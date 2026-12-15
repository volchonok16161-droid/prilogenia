import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { matchingTayraLeaks, noticeReadiness } from "../prototype/tayra-notice-ui.js";

const tayra={manufacturer:"ООО НЭМЗ «Тайра»",seal:"Да",shaft:"Нет",section:"Секция №2",block:"U 1"};
const other={manufacturer:"ЗАО «МЫС»",seal:"Нет",shaft:"Нет",section:"Секция №3",block:"U 2"};

test("notice only appears for manufacturer Tayra plus a leak",()=>{
 assert.equal(noticeReadiness([{...tayra,shaft:"Да"}],{percent:100}).visible,false);
 assert.equal(noticeReadiness([other],{percent:100}).visible,false);
 assert.deepEqual(matchingTayraLeaks([other,tayra]),[tayra]);
 const incomplete=noticeReadiness([tayra,other],{percent:60});
 assert.deepEqual([incomplete.visible,incomplete.enabled,incomplete.count,incomplete.defects,incomplete.percent],
  [true,false,1,1,60]);
 const complete=noticeReadiness([tayra,other],{percent:100});
 assert.equal(complete.enabled,true);
 assert.equal(noticeReadiness([], {percent:100}).visible,false);
});
test("UI switches context card on and off as worker answers change",async()=>{
 const nodes=new Map();
 for(const key of ["tmhTayraNoticePanel","tmhTayraNoticeBtn","tmhTayraNoticeSummary","tmhTayraNoticeProgress"])
  nodes.set(key,{hidden:true,disabled:true,textContent:"",addEventListener(type,fn){this[type]=fn}});
 let cases=[other],percent=60;
 const window={__TMH_GET_CLOUD_BACKUP_CONTEXT:()=>({state:{general:{}},stats:{percent}}),
  __TMH_GET_TAYRA_CASES__:()=>cases};
 const dialogNodes=new Map();
 const makeNode=()=>({hidden:false,disabled:false,textContent:"",style:{},dataset:{},files:[],value:"",
  addEventListener(type,fn){this[type]=fn;},setAttribute(){},appendChild(){},remove(){},focus(){},
  querySelector(selector){const id=selector.replace(/^#/,"");if(!dialogNodes.has(id))dialogNodes.set(id,makeNode());return dialogNodes.get(id);}});
 const dialogNode=makeNode();
 const document={getElementById:id=>id==="tmhTayraDialog"?null:nodes.get(id),
  createElement:tag=>tag==="section"?dialogNode:makeNode(),head:{appendChild(){}},
  body:{style:{},appendChild(){}},querySelector:()=>null};
 const source=await readFile(new URL("../prototype/tayra-notice-ui.js",import.meta.url),"utf8");
 const module=source.replace(/^import .*?;\s*$/mg,"").replace(/^export /mg,"");
 const impl=vm.runInNewContext("(function(buildTayraNotice,lookupCommissioning,listNoticeSigners,window,document){"+module+";return mountTayraNotice;})",{});
 assert.equal(impl(()=>{},()=>{},()=>[],window,document)(),true);
 const panel=nodes.get("tmhTayraNoticePanel"),button=nodes.get("tmhTayraNoticeBtn");
 assert.equal(panel.hidden,true);
 cases=[tayra,other];
 window.__TMH_UPDATE_TAYRA_NOTICE__({percent:60});
 assert.equal(panel.hidden,false);
 assert.equal(button.disabled,true);
 assert.match(nodes.get("tmhTayraNoticeProgress").textContent,/60%/);
 window.__TMH_UPDATE_TAYRA_NOTICE__({percent:100});
 assert.equal(button.disabled,false);
 cases=[other];
 window.__TMH_UPDATE_TAYRA_NOTICE__({percent:100});
 assert.equal(panel.hidden,true);
 assert.equal(button.disabled,true);
});
test("button is not embedded in worker footer and uses actual context bridge name",async()=>{
 const source=await readFile(new URL("../prototype/checklist-runtime.js",import.meta.url),"utf8");
 assert.match(source,/const riskAnchor='<div id="equipRoot"><\/div>'/);
 assert.match(source,/id="tmhTayraNoticePanel"/);
 assert.match(source,/window\.__TMH_UPDATE_TAYRA_NOTICE__\(stats\)/);
 assert.doesNotMatch(source,/source\.replace\('<input id="tmhActCopyFile"',\s*'<button/);
 const ui=await readFile(new URL("../prototype/tayra-notice-ui.js",import.meta.url),"utf8");
 assert.match(ui,/window\.__TMH_GET_CLOUD_BACKUP_CONTEXT\?\.\(\)/);
 assert.doesNotMatch(ui,/__TMH_GET_CLOUD_BACKUP_CONTEXT__/);
});
