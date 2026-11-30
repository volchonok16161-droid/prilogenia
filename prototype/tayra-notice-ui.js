import { buildTayraNotice, lookupCommissioning, listNoticeSigners } from "./tayra-notice-template.js";

export function mountTayraNotice(){
 const button=document.getElementById("tmhTayraNoticeBtn");
 if(!button)return false;
 button.addEventListener("click",async()=>{
  let docWindow=null;
  try{
   if(typeof window.__TMH_GET_CLOUD_BACKUP_CONTEXT__!=="function"||typeof window.__TMH_GET_TAYRA_CASES__!=="function")
     throw new Error("Не удалось прочитать данные осмотра");
   const ctx=window.__TMH_GET_CLOUD_BACKUP_CONTEXT__();
   if(Number(ctx?.stats?.percent)!==100)throw new Error("Сначала заполните чек-лист на 100%");
   const cases=window.__TMH_GET_TAYRA_CASES__();
   const matching=cases.filter(x=>x.manufacturer==="ООО НЭМЗ «Тайра»"&&(x.seal==="Нет"||x.shaft==="Нет"));
   if(!matching.length)throw new Error("По БЦВ «ТАЙРА» не выявлены течи, для которых нужно уведомление");
   const core=window.parent?.__RISK_CORE__||window.__RISK_CORE__;
   let sheets=core?.store?.data||{};
   if(!core?.store?.data&&typeof core?.load==="function"){
    try{sheets=await core.load()}catch(e){console.warn("Operational Excel not loaded",e)}
   }
   const general=ctx.state?.general||{};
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
   // The document is always a draft; registration fields remain blank.
   docWindow=window.open("","_blank");
   if(!docWindow)throw new Error("Браузер заблокировал окно уведомления. Разрешите всплывающие окна.");
   docWindow.document.open();
   docWindow.document.write(rendered.html);
   docWindow.document.close();
   const message="Создан проект уведомления по "+rendered.caseCount+" БЦВ, отклонений: "+rendered.defects+
    ". Незаполненные реквизиты: "+(rendered.missing.length?rendered.missing.join(", "):"нет")+
    ". В открывшемся окне можно печатать или сохранить PDF. Это не подписанный документ.";
   if(typeof showToast==="function")showToast("Проект уведомления открыт");
   window.alert(message);
  }catch(e){window.alert("Не удалось подготовить уведомление: "+String(e?.message||e));}
 });
 return true;
}
