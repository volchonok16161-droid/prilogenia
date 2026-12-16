// Daily ASUT exports; legacy center plan and live progress remain unchanged.
export const ARCHIVE_BUCKET="tmh-test-center-plan-imports";
export const clean=v=>String(v??"").replace(/\u00a0/g," ").trim().replace(/\s+/g," ");
const norm=v=>clean(v).toUpperCase();
const lat={A:"А",B:"В",C:"С",E:"Е",H:"Н",K:"К",M:"М",O:"О",P:"Р",T:"Т",X:"Х"};
const seriesOf=v=>norm(v).replace(/\s/g,"").replace(/[ABCEHKMOPTX]/g,c=>lat[c]);
// Read actual numeric cells first; tolerate unambiguous grouped text from XLS exports.
function integerText(v,maxDigits){
 if(typeof v==="number")return Number.isSafeInteger(v)&&v>=0&&String(v).length<=maxDigits?String(v):null;
 let s=clean(v);
 if(/^\d{1,3}(?:[ ,]\d{3})+(?:\.0+)?$/.test(s))s=s.replace(/[ ,]/g,"");
 s=s.replace(/\.0+$/,"");
 return new RegExp("^\\d{1,"+maxDigits+"}$").test(s)?s:null;
}
const numOf=v=>{const s=integerText(v,6);return s!==null&&Number(s)>0?String(Number(s)):null;};
export const keyOf=r=>seriesOf(r.series)+"|"+numOf(r.number);
export function classifyTitle(title){
 const t=norm(title);
 if(t.includes("ГИДРОДЕМПФЕР"))return "hydro";
 if(/РТ\s*[-–—]?\s*130/.test(t))return "rt130";
 if(t.includes("КОМПЛЕКСНЫЙ"))return "complex";
 for(const [name,code] of [["ОНДЦЭ","ondce"],["КМБ","kmb"],["БЦВ","bcv"],["БИ","bi"]])if(new RegExp("(^|[^А-ЯЁ])"+name+"([^А-ЯЁ]|$)").test(t))return code;
 return null;
}
export function repairCodes(v){const primary=norm(v).split("+",1)[0].replace(/[–—]/g,"-");return [...new Set([...primary.matchAll(/(ТО|ТР)\s*-\s*(\d+)/g)].map(m=>{const code=m[1]+"-"+m[2];return code==="ТР-50"?"ТР-1":code==="ТР-250"?"ТР-2":code==="ТР-500"?"ТР-3":code;}))].sort()}
export function applicable(row,rules){
 const codes=new Set(row.tasks.map(classifyTitle).filter(Boolean)),repairs=repairCodes(row.repair);
 return rules.filter(rule=>codes.has(rule.code)&&rule.repairs.some(r=>repairs.includes(r))).map(r=>r.code).sort();
}
function header(row){const r=row.map(norm);return /СЕРИЯ/.test(r[0]||"")&&/НОМЕР|№/.test(r[1]||"")&&/ДИСЛОКАЦИЯ/.test(r[2]||"")&&/ПРИПИСКА/.test(r[3]||"")&&/СОСТОЯНИЕ/.test(r[4]||"")&&/МОДЕРНИЗАЦИЯ/.test(r[5]||"")&&/ДАТА ОТКАЗА/.test(r[6]||"")&&/ФАКТ ВЫХОДА/.test(r[7]||"")&&/ПРОБЕГ/.test(r[8]||"");}
export function parseDailyRows(rows){
 if(!Array.isArray(rows))throw Error("Некорректный лист Excel");
 const start=rows.findIndex((r,i)=>i<20&&Array.isArray(r)&&header(r));if(start<0)throw Error("Не найдены девять ожидаемых столбцов выгрузки А–I.");
 const list=[],byKey=new Map(),errors=[];let current=null,invalidGroup=false;
 for(let i=start+1;i<rows.length;i++){
  const row=Array.from({length:9},(_,j)=>clean(rows[i]?.[j]));
  if(row.every(v=>!v))continue;
  const [s,n,location,depot,repair,title,event,exit,kmText]=row;
  if(s||n){
   current=null;invalidGroup=true;const series=seriesOf(s),number=numOf(n);
   if(!["2ЭС5К","3ЭС5К","4ЭС5К"].includes(series)||!number){errors.push("Строка "+(i+1)+": неизвестная серия или номер.");continue;}
   if(!location||!repair){errors.push("Строка "+(i+1)+": нет дислокации или состояния.");continue;}
   let mileage=null;if(kmText){const km=integerText(kmText,9);if(km===null){errors.push("Строка "+(i+1)+": некорректный пробег («"+kmText+"»).");continue;}mileage=Number(km);}
   const candidate={series,number,location:norm(location),depot,repair,event,exit,mileage,tasks:[]},key=keyOf(candidate);
   current=byKey.get(key);
   if(current){if(["location","depot","repair","event","exit","mileage"].some(k=>current[k]!==candidate[k])){errors.push("Строка "+(i+1)+": противоречивые данные "+key);current=null;continue;}}
   else{current=candidate;byKey.set(key,current);list.push(current);}
   invalidGroup=false;
  }else if(invalidGroup){continue;}
  else if(!current){errors.push("Строка "+(i+1)+": назначение без локомотива.");continue;}
  else if([location,depot,repair,event,exit,kmText].some(Boolean)){errors.push("Строка "+(i+1)+": сведения без серии и номера.");continue;}
  if(title&&current&&!current.tasks.includes(title))current.tasks.push(title);
 }
 if(errors.length)throw Error(errors.slice(0,12).join("\n"));
 if(!list.length)throw Error("В выгрузке нет локомотивов.");
 return list;
}
export function previewDaily(rows,dashboard){
 const rules=dashboard.rules||[],locs=new Map((dashboard.locations||[]).map(l=>[norm(l.name),l])),centers=new Map((dashboard.centers||[]).map(c=>[c.id,c.name]));
 const before=new Map((dashboard.rows||[]).filter(r=>r.present).map(r=>[keyOf(r),r])),seen=new Set(),details=[];
 for(const row of rows){
  const key=keyOf(row),old=before.get(key);seen.add(key);
  const center=centers.get(locs.get(norm(row.location))?.center_id)||null,eligible=applicable(row,rules);
  const unknown=row.tasks.filter(t=>!classifyTitle(t)),unlinked=eligible.filter(code=>!rules.find(r=>r.code===code)?.mode);
  const changed=old&&(["location","depot","repair","event","exit","mileage"].some(k=>String(old[k]??"")!==String(row[k]??""))||old.center!==center||JSON.stringify([...old.tasks].sort())!==JSON.stringify([...row.tasks].sort()));
  details.push({...row,center,eligible,unknown,unlinked,change:!old?"new":changed?"changed":"same"});
 }
 const newLocations=[...new Set(details.filter(r=>!locs.has(norm(r.location))).map(r=>norm(r.location)))].sort();
 const unresolvedLocations=[...new Set(details.filter(r=>!r.center).map(r=>norm(r.location)))].sort();
 return {details,newLocations,unresolvedLocations,missing:[...before.values()].filter(r=>!seen.has(keyOf(r))),counts:{
  locomotives:details.length,sourceTasks:details.reduce((n,r)=>n+r.tasks.length,0),eligible:details.reduce((n,r)=>n+r.eligible.length,0),
  unknown:details.reduce((n,r)=>n+r.unknown.length,0),unlinked:details.reduce((n,r)=>n+r.unlinked.length,0),unmapped:details.filter(r=>!r.center).length,
  new:details.filter(r=>r.change==="new").length,changed:details.filter(r=>r.change==="changed").length,same:details.filter(r=>r.change==="same").length}};
}
export function dateFromName(name){
 const m=String(name).match(/(?:^|[^\d])(\d{2})[.-](\d{2})[.-](\d{4})(?!\d)/);if(!m)return "";
 const s=m[3]+"-"+m[2]+"-"+m[1],d=new Date(s+"T00:00:00Z");return !isNaN(d)&&d.toISOString().slice(0,10)===s?s:"";
}
export async function fileHash(bytes){
 const hash=await crypto.subtle.digest("SHA-256",bytes);
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function readDailyWorkbook(file){
 if(!/\.xlsx?$/i.test(file.name))throw Error("Выберите .xls или .xlsx.");
 if(!file.size||file.size>10*1024*1024)throw Error("Файл должен быть не более 10 МБ.");
 const bytes=await file.arrayBuffer();
 if(!window.XLSX)await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";s.onload=resolve;s.onerror=()=>{s.remove();reject(Error("Не удалось загрузить библиотеку Excel. Проверьте интернет."));};document.head.append(s);});
 const x=window.XLSX;if(!x)throw Error("Библиотека Excel не загрузилась");
 const wb=x.read(bytes,{type:"array",cellDates:false});
 const candidates=wb.SheetNames.map(name=>{
  const sheet=wb.Sheets[name],opts={header:1,defval:"",blankrows:true};
  const raw=x.utils.sheet_to_json(sheet,{...opts,raw:true});
  const formatted=x.utils.sheet_to_json(sheet,{...opts,raw:false});
  // B and I are identifiers / integer mileage, not formatted display strings.
  // Keep the source formatting for ASUT date columns G and H.
  const rows=raw.map((r,i)=>Array.from({length:9},(_,j)=>j===1||j===8?r[j]:(formatted[i]?.[j]??r[j])));
  return {name,rows};
 }).filter(s=>s.rows.slice(0,20).some(header));
 if(candidates.length!==1)throw Error(candidates.length?"В книге несколько подходящих листов. Нужна выгрузка с одним листом.":"Не найден лист с ожидаемыми столбцами А–I.");
 return {rows:parseDailyRows(candidates[0].rows),sha:await fileHash(bytes),size:file.size,name:file.name,file};
}
