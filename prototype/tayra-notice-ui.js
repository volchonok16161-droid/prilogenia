import { buildTayraNotice, lookupCommissioning, listNoticeSigners } from "./tayra-notice-template.js";

const TAYRA_NAME="ООО НЭМЗ «Тайра»";
export function matchingTayraLeaks(cases){
 return (Array.isArray(cases)?cases:[]).filter(x=>x&&
  x.manufacturer===TAYRA_NAME&&(x.seal==="Нет"||x.shaft==="Нет"));
}
export function noticeReadiness(cases,stats){
 const matching=matchingTayraLeaks(cases);
 const percent=Number(stats?.percent)||0;
 return {
  visible:matching.length>0,
  enabled:matching.length>0&&percent===100,
  count:matching.length,
  defects:matching.reduce((n,x)=>n+(x.seal==="Нет"?1:0)+(x.shaft==="Нет"?1:0),0),
  percent
 };
}
export function mountTayraNotice(){
 const panel=document.getElementById("tmhTayraNoticePanel");
 const button=document.getElementById("tmhTayraNoticeBtn");
 const summary=document.getElementById("tmhTayraNoticeSummary");
 const progress=document.getElementById("tmhTayraNoticeProgress");
 if(!panel||!button||!summary||!progress)return false;
 const getContext=()=>window.__TMH_GET_CLOUD_BACKUP_CONTEXT?.();
 const getCases=()=>window.__TMH_GET_TAYRA_CASES__?.()||[];
 const update=stats=>{
  const ctx=stats?null:getContext();
  const state=noticeReadiness(getCases(),stats||ctx?.stats);
  panel.hidden=!state.visible;
  button.disabled=!state.enabled;
  if(!state.visible)return state;
  summary.textContent="Выявлены следы течи воды: "+state.defects+
   " несоответств. на "+state.count+" БЦВ производства «ТАЙРА».";
  progress.textContent=state.enabled?
    "Чек-лист заполнен на 100%. Можно подготовить проект уведомления.":
    "Доступно после заполнения чек-листа на 100% (сейчас "+state.percent+"%).";
  return state;
 };
 // Native worker calls this on every answer and on section selection updates.
 window.__TMH_UPDATE_TAYRA_NOTICE__=update;
 update();
 button.addEventListener("click",async()=>{
  if(button.disabled)return;
  try{
   if(typeof window.__TMH_GET_CLOUD_BACKUP_CONTEXT!=="function"||
      typeof window.__TMH_GET_TAYRA_CASES__!=="function")
     throw new Error("Не удалось прочитать данные осмотра");
   const ctx=getContext();
   if(!ctx?.state)throw new Error("Данные осмотра недоступны");
   const cases=getCases(),state=noticeReadiness(cases,ctx.stats);
   if(!state.visible){update();throw new Error("По БЦВ «ТАЙРА» не выявлены следы течи воды");}
   if(!state.enabled){update();throw new Error("Сначала заполните чек-лист на 100%");}
   const core=window.parent?.__RISK_CORE__||window.__RISK_CORE__;
   let sheets=core?.store?.data||{};
   if(!core?.store?.data&&typeof core?.load==="function"){
    try{sheets=await core.load()}catch(e){console.warn("Operational Excel not loaded",e)}
   }
   const general=ctx.state.general||{};
   const commissioning=lookupCommissioning(sheets,general.type,general.number);
   const signers=listNoticeSigners(sheets);
   const menu=signers.map((s,i)=>`${i+1}. ${s.name} — ${s.title}`).join("\n");
   const choice=window.prompt("Подписант уведомления:\n"+menu+"\n\nВведите номер подписанта:", "1");
   if(choice===null)return;
   const index=Number(choice)-1;
   if(!Number.isInteger(index)||index<0||index>=signers.length)throw new Error("Выберите подписанта из списка");
   const date=String(general.date||"").trim();
   const formatDate=/^\d{4}-\d{2}-\d{2}$/.test(date)?date.slice(8)+"."+date.slice(5,7)+"."+date.slice(0,4):date;
   const rendered=buildTayraNotice({
    general:{...general,date:formatDate},cases,
    commissioningDate:commissioning.date,signer:signers[index],
    registrationNumber:"",registrationDate:""
   });
   const documentWindow=window.open("","_blank");
   if(!documentWindow)throw new Error("Браузер заблокировал окно уведомления. Разрешите всплывающие окна.");
   documentWindow.document.open();
   documentWindow.document.write(rendered.html);
   documentWindow.document.close();
   const message="Создан проект уведомления по "+rendered.caseCount+" БЦВ, отклонений: "+rendered.defects+
    ". Незаполненные реквизиты: "+(rendered.missing.length?rendered.missing.join(", "):"нет")+
    ". В открывшемся окне можно печатать или сохранить PDF. Это не подписанный документ.";
   if(typeof showToast==="function")showToast("Проект уведомления открыт");
   window.alert(message);
  }catch(e){window.alert("Не удалось подготовить уведомление: "+String(e?.message||e));}
 });
 return true;
}
