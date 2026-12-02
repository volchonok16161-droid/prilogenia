// Center inspection assignments: read-only for employees, editable by verified developers.
export const CENTER_PLAN_URL = "./prototype/center-checklist-plan.json";
const MODES = {hydro:"Гидродемпферы",bi:"БИ",complex:"Комплексный",housings:"КМБ"};
const norm = value => String(value??"").trim().toLowerCase().replace(/\s+/g," ");
const number = value => String(value??"").trim().replace(/\.0$/,"").replace(/^0+(?=\d)/,"");
export function centerFromIdentity(identity) {
  const role=identity?.profile?.role||"";
  if(role==="developer"||role==="admin") return "all";
  const values=[identity?.user?.email,identity?.profile?.display_name].map(norm);
  if(values.some(v=>/cgspl-karasuk|цгиспл-карасук|карасук/.test(v)))return "Карасук";
  if(values.some(v=>/cgspl-timashevsk|цгиспл-тимашевск|тимашевск/.test(v)))return "Тимашевск";
  return null; // No assignment is disclosed to an unrecognized account.
}
export function normalizePlan(value) {
  if(!value||!Array.isArray(value.locomotives))throw Error("Файл не содержит список локомотивов");
  const locomotives=value.locomotives.map(item=>{
    if(!["Карасук","Тимашевск"].includes(item.center)||!item.series||!item.number)throw Error("Неизвестный центр, серия или номер");
    const tasks=Array.isArray(item.tasks)?item.tasks:[];
    return {center:item.center,series:String(item.series).slice(0,40),number:number(item.number),
      location:String(item.location||"").slice(0,120),depot:String(item.depot||"").slice(0,120),
      repair:String(item.repair||"").slice(0,60),mileage:Number.isFinite(Number(item.mileage))?Number(item.mileage):null,
      tasks:tasks.filter(t=>t&&t.title).map(t=>({title:String(t.title).slice(0,350),
        mode:(Object.hasOwn(MODES,t.mode)||/^k_[a-z0-9_-]+$/i.test(String(t.mode)))?t.mode:null}))};
  });
  const seen=new Set();
  for(const item of locomotives){
    const key=[item.center,item.series,item.number].map(norm).join("/");
    if(seen.has(key))throw Error("Повтор локомотива: "+key);
    seen.add(key);
  }
  return {version:1,sourceFile:String(value.sourceFile||"").slice(0,200),
    updatedAt:new Date().toISOString(),locomotives};
}
function classify(title) {
  const t=norm(title);
  return t.includes("гидродемпфер")?"hydro":t.includes("мсуд")&&t.includes("би")?"bi":
    t.includes("комплексный")?"complex":t.includes("кмб")?"housings":t.includes("бцв")?"k_mw4vcb4e":null;
}
export function planFromSheetRows(rows,sourceFile) {
  if(!Array.isArray(rows)||!rows.length)throw Error("Пустой Excel");
  const locomotives=[];let current=null;
  for(let i=0;i<rows.length;i++){
    const row=rows[i]||[],series=String(row[0]??"").trim(),nr=number(row[1]),
      place=String(row[2]??"").trim(),depot=String(row[3]??"").trim(),
      title=String(row[5]??"").trim();
    if(series&&nr&&norm(series)!=="серия эпс"){
      const location=norm(place+" "+depot);
      const center=location.includes("карасук")?"Карасук":location.includes("тимашев")?"Тимашевск":null;
      current=center?{center,series,number:nr,location:place,depot,
        repair:String(row[4]??"").trim(),mileage:Number(row[8])||null,tasks:[]}:null;
      if(current)locomotives.push(current);
    }
    // Excel source lists one checklist per row; blank locomotive columns inherit
    // the immediately preceding locomotive until the next nonblank series/number.
    if(current&&title)current.tasks.push({title,mode:classify(title)});
  }
  if(!locomotives.length)throw Error("В файле нет локомотивов Карасука или Тимашевска");
  return normalizePlan({sourceFile,locomotives});
}
export async function readCenterPlan(){
  const response=await fetch(CENTER_PLAN_URL+"?v="+Date.now(),{cache:"no-store"});
  if(!response.ok)throw Error("Не удалось открыть план центра (HTTP "+response.status+")");
  return normalizePlan(await response.json());
}
const tag=(name,className,text)=>{const e=document.createElement(name);if(className)e.className=className;if(text!==undefined)e.textContent=String(text);return e;};
function evidence(entry){
  const state=entry?.state||{},stats=state.stats||state.general?.stats||entry?.stats||entry?.stateStats||{};
  const pct=Number(stats.completionPercent??stats.percent??state.__tmhWorkflow?.excel?.completionPercent??entry?.workflow?.excel?.completionPercent??entry?.stateWorkflow?.excel?.completionPercent);
  const completed=Number.isFinite(pct)&&pct>=100;
  const workflow=state.__tmhWorkflow||entry?.workflow||entry?.stateWorkflow||{};
  const excel=workflow.excel||{};
  // Export button records this only after the workbook was generated and download initiated.
  const exported=!!(excel.requestedAt&&Number.isFinite(Date.parse(excel.requestedAt)));
  return {completed,exported,percent:Number.isFinite(pct)?Math.max(0,Math.min(100,pct)):null,
    updatedAt:entry.updatedAt||entry.updated_at||""};
}
export function renderCenterAssignments(host,plan,identity,{localEntries=[],cloudEntries=[]}={}){
  host.replaceChildren();
  const center=centerFromIdentity(identity);
  if(!center){host.append(tag("p","muted","План центра доступен только закреплённым сотрудникам и разработчику."));return;}
  const locos=plan.locomotives.filter(l=>center==="all"||l.center===center);
  const all=[...localEntries.map(x=>({...x,__local:true})),...cloudEntries];
  let total=0,done=0,progress=0,exportedCount=0;
  const fragment=document.createDocumentFragment(),sections=[];
  for(const loco of locos){
    const section=tag("details","tmh-center-loco");section.open=locos.length<=2;
    const summary=tag("summary","",loco.series+" № "+loco.number+" · "+loco.location);
    section.append(summary);
    section.append(tag("div","tmh-center-meta",loco.center+" · "+loco.depot+" · "+loco.repair+
      (loco.mileage?" · Пробег "+loco.mileage.toLocaleString("ru-RU")+" км":"")));
    const list=tag("div","tmh-center-tasks");
    for(const task of loco.tasks){
      total++;
      const matches=all.filter(entry=>{
        const state=entry.state||{},gen=state.general||entry.general||entry.stateGeneral||{};
        const mode=entry.mode||entry.equipment_type||"";
        return mode===task.mode&&norm(gen.type)===norm(loco.series)&&number(gen.number)===number(loco.number);
      });
      const top=matches.map(evidence).sort((a,b)=>
        ((b.completed&&b.exported?4:b.completed?3:b.exported?2:1)-(a.completed&&a.exported?4:a.completed?3:a.exported?2:1))||
        Date.parse(b.updatedAt||0)-Date.parse(a.updatedAt||0))[0]||null;
      const isDone=top?.completed&&top?.exported;
      if(isDone)done++;else if(top?.percent>0)progress++;
      if(top?.exported)exportedCount++;
      const row=tag("div","tmh-center-task"),label=tag("span","",task.title);
      const pill=tag("span","tmh-center-status"+(isDone?" completed":""),
        isDone?"✓ Выполнен · Excel":top?.completed?"Заполнен · ожидает Excel":
        top?.exported?"Excel выгружался · заполнение не подтверждено":
        top?.percent>0?"В работе · "+Math.floor(top.percent)+"%":"Не выполнен");
      row.append(label,pill);
      if(task.mode){
        const open=tag("a","tmh-center-open","Открыть");
        open.href=new URL("./checklist/",import.meta.url).pathname+"?mode="+encodeURIComponent(task.mode)+
          "&riskSeries="+encodeURIComponent(loco.series)+"&riskNumber="+encodeURIComponent(loco.number);
        row.append(open);
      }else row.append(tag("small","muted","Форма пока не сопоставлена"));
      list.append(row);
    }
    section.append(list);sections.push(section);
  }
  const header=tag("p","tmh-center-total","План: "+total+" · Выполнено с Excel: "+done+
    " · В работе: "+progress+" · С отметкой экспорта: "+exportedCount);
  fragment.append(header,...sections);
  host.append(fragment);
}
export const CENTER_PLAN_STYLES=`
.tmh-center-loco{border:1px solid var(--line,#cfe0f0);border-radius:11px;margin:9px 0;padding:10px;background:var(--panel,#fff)}
.tmh-center-loco summary{font-weight:750;cursor:pointer}
.tmh-center-meta{font-size:12px;opacity:.72;margin:8px 0}
.tmh-center-task{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--line,#dbe8f2);font-size:13px;flex-wrap:wrap}
.tmh-center-task>span:first-child{flex:1;min-width:170px}
.tmh-center-status{font-size:12px;border-radius:20px;padding:5px 9px;background:#fff2db;color:#765309}
.tmh-center-status.completed{background:#dff4e7;color:#18643b}
.tmh-center-open{font-weight:700;color:#0a5eb0}
.tmh-center-total{font-weight:700;font-size:13px}
`;
