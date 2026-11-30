import { buildTayraNotice, lookupCommissioning, listNoticeSigners } from "./tayra-notice-template-v189.js";
import { makeTayraDocx, savedTayraTemplate, saveTayraTemplate, ensureLocalJSZip } from "./tayra-word-document-v190.js";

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

export function ensureTayraDialog(doc=document){
 let dialog=doc.getElementById("tmhTayraDialog");
 if(dialog)return dialog;
 const style=doc.createElement("style");
 style.id="tmhTayraDialogStyles";
 style.textContent=`
 #tmhTayraDialog[hidden]{display:none!important}
 #tmhTayraDialog{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(8,28,47,.72);box-sizing:border-box}
 #tmhTayraDialog .tmh-dialog-body{width:min(920px,100%);max-height:calc(100dvh - 24px);display:flex;flex-direction:column;overflow:hidden;border-radius:16px;background:#fff;color:#16324f;box-shadow:0 12px 40px #0005}
 #tmhTayraDialog .tmh-dialog-head{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:14px 16px;border-bottom:1px solid #d5e2ed}
 #tmhTayraDialog h2{margin:0;font:700 19px/1.3 system-ui,sans-serif}
 #tmhTayraDialog .tmh-dialog-content{overflow:auto;padding:16px;flex:1}
 #tmhTayraDialog label{display:block;font:600 14px/1.4 system-ui,sans-serif;margin:0 0 7px}
 #tmhTayraDialog select{display:block;width:100%;min-height:48px;padding:10px 12px;font:16px system-ui,sans-serif;background:#f1f7fc;color:#16324f;border:1px solid #a9c8dc;border-radius:10px}
 #tmhTayraDialog .tmh-word-template{padding:10px 12px;border:1px solid #c5d5e0;border-radius:10px;margin-bottom:12px;background:#f7fafc}
 #tmhTayraDialog .tmh-word-template label{font-size:13px;font-weight:600}
 #tmhTayraDialog .tmh-word-template input{max-width:100%;font-size:13px}
 #tmhTayraDialog .tmh-word-template-note{font:12px/1.45 system-ui,sans-serif;color:#456279;margin:7px 0 0}
 #tmhTayraDialog .tmh-signer-title{font:13px/1.45 system-ui,sans-serif;color:#4e6577;margin:8px 0 12px}
 #tmhTayraDialog .tmh-missing{font:13px/1.5 system-ui,sans-serif;color:#70501c;background:#fff6e3;border-radius:9px;padding:10px;margin:12px 0}
 #tmhTayraDialog iframe{width:100%;height:min(53dvh,610px);border:1px solid #c5d5e0;border-radius:9px;background:#fff}
 #tmhTayraDialog .tmh-dialog-actions{display:flex;gap:9px;flex-wrap:wrap;padding:12px 16px;border-top:1px solid #d5e2ed}
 #tmhTayraDialog .tmh-dialog-actions button,#tmhTayraDialog .tmh-dialog-head button{min-height:43px;cursor:pointer;border:1px solid #b5cfe3;border-radius:9px;background:#e9f3fb;color:#123b5a;font:600 14px system-ui,sans-serif;padding:9px 13px}
 #tmhTayraDialog .tmh-dialog-actions .tmh-primary{background:#0b61a9;color:#fff;border-color:#0b61a9}
 @media(max-width:600px){#tmhTayraDialog{padding:0}#tmhTayraDialog .tmh-dialog-body{max-height:100dvh;height:100dvh;width:100%;border-radius:0}#tmhTayraDialog iframe{height:45dvh}#tmhTayraDialog .tmh-dialog-head{padding:10px 12px}#tmhTayraDialog .tmh-dialog-content{padding:12px}#tmhTayraDialog .tmh-dialog-actions{padding:10px 12px}#tmhTayraDialog .tmh-dialog-actions button{flex:1 1 43%}}
 `;
 doc.head.appendChild(style);
 dialog=doc.createElement("section");
 dialog.id="tmhTayraDialog";
 dialog.hidden=true;
 dialog.setAttribute("role","dialog");
 dialog.setAttribute("aria-modal","true");
 dialog.setAttribute("aria-labelledby","tmhTayraDialogTitle");
 dialog.innerHTML='<div class="tmh-dialog-body">'+
  '<header class="tmh-dialog-head"><h2 id="tmhTayraDialogTitle">Уведомление БЦВ «ТАЙРА»</h2><button type="button" id="tmhTayraClose" aria-label="Закрыть">✕</button></header>'+
  '<div class="tmh-dialog-content"><label for="tmhTayraSignerSelect">Подписант уведомления</label>'+
  '<select id="tmhTayraSignerSelect"></select>'+
  '<p id="tmhTayraSignerTitle" class="tmh-signer-title"></p>'+
  '<div class="tmh-word-template"><label for="tmhTayraWordTemplate">Шаблон Word из твоего оригинального уведомления (.docx)</label>'+
  '<input type="file" id="tmhTayraWordTemplate" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document">'+
  '<p class="tmh-word-template-note" id="tmhTayraWordStatus">Загрузите подготовленный шаблон один раз: он сохранится на этом устройстве.</p></div>'+
  '<div id="tmhTayraMissing" class="tmh-missing"></div>'+
  '<iframe id="tmhTayraPreview" title="Предварительный просмотр уведомления"></iframe></div>'+
  '<footer class="tmh-dialog-actions"><button type="button" class="tmh-primary" id="tmhTayraPrint">Печать / PDF</button>'+
  '<button type="button" class="tmh-primary" id="tmhTayraWord" disabled>Скачать Word (.docx)</button>'+
  '<button type="button" id="tmhTayraCancel">Закрыть</button></footer></div>';
 doc.body.appendChild(dialog);
 return dialog;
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
   " несоответствий на "+state.count+" БЦВ производства «ТАЙРА».";
  progress.textContent=state.enabled?
    "Чек-лист заполнен на 100%. Можно подготовить проект уведомления.":
    "Доступно после заполнения чек-листа на 100% (сейчас "+state.percent+"%).";
  return state;
 };
 window.__TMH_UPDATE_TAYRA_NOTICE__=update;
 update();
 let lastDocument="";
 let lastNoticeData=null;
 let localTemplate=savedTayraTemplate();
 const dialog=ensureTayraDialog();
 const byId=id=>dialog.querySelector("#"+id);
 const select=byId("tmhTayraSignerSelect"),preview=byId("tmhTayraPreview");
 const missing=byId("tmhTayraMissing"),signerTitle=byId("tmhTayraSignerTitle");
 const templateInput=byId("tmhTayraWordTemplate");
 const wordStatus=byId("tmhTayraWordStatus");
 const wordButton=byId("tmhTayraWord");
 wordButton.disabled=!localTemplate;
 const templateStatus=()=>{
  wordStatus.textContent=localTemplate?
   "Исходный шаблон Word сохранён на устройстве. Документ будет создан с фирменным оформлением, таблицами и логотипом.":
   "Загрузите подготовленный шаблон (.docx) один раз. Он сохраняется локально, в том числе для офлайн-работы.";
 };
 templateStatus();
 templateInput.addEventListener("change",async()=>{
  const file=templateInput.files?.[0];
  if(!file)return;
  try{
   if(!/\\.docx$/i.test(file.name))throw new Error("Выберите именно .docx, не старый .doc");
   if(file.size>5*1024*1024)throw new Error("Файл шаблона слишком большой (максимум 5 МБ)");
   const bytes=new Uint8Array(await file.arrayBuffer());
   const JSZipCtor=await ensureLocalJSZip();
   const zip=await JSZipCtor.loadAsync(bytes);
   const xml=await zip.file("word/document.xml")?.async("string");
   if(!xml||!xml.includes("{{DEFECTS}}")||!xml.includes("{{SIGNER_NAME}}"))
     throw new Error("Файл не является подготовленным шаблоном уведомления БЦВ");
   saveTayraTemplate(bytes);
   localTemplate=bytes;
   wordButton.disabled=false;
   templateStatus();
  }catch(error){
   wordStatus.textContent="Не удалось загрузить шаблон: "+String(error?.message||error);
  }
 });
 wordButton.addEventListener("click",async()=>{
  if(!localTemplate||!lastNoticeData)return;
  wordButton.disabled=true;
  const previous=wordButton.textContent;wordButton.textContent="Формируем Word…";
  try{
   const JSZipCtor=await ensureLocalJSZip();
   const result=await makeTayraDocx(localTemplate,lastNoticeData,JSZipCtor);
   const url=URL.createObjectURL(result.blob),a=document.createElement("a");
   a.href=url;
   const general=lastNoticeData.general||{};
   const safe=String(general.number||"").replace(/[^0-9A-Za-zА-Яа-яЁё_-]/g,"")||"осмотр";
   a.download="Уведомление_БЦВ_ТАЙРА_"+safe+"_проект.docx";
   document.body.appendChild(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch(error){
   window.alert("Не удалось создать Word: "+String(error?.message||error));
  }finally{wordButton.textContent=previous;wordButton.disabled=!localTemplate;}
 });
 let savedScroll="";
 function close(){
  dialog.hidden=true;
  document.body.style.overflow=savedScroll;
  button.focus();
 }
 for(const id of ["tmhTayraClose","tmhTayraCancel"])byId(id).addEventListener("click",close);
 dialog.addEventListener("click",event=>{if(event.target===dialog)close()});
 dialog.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();close();}});
 byId("tmhTayraPrint").addEventListener("click",()=>{
  try{
   if(!lastDocument)throw new Error("Сначала сформируйте проект документа");
   // The preview is a same-origin srcdoc frame; printing here does not open a popup.
   const printWindow=preview.contentWindow;
   if(!printWindow)throw new Error("Просмотр не готов");
   printWindow.focus();
   printWindow.print();
  }catch(e){window.alert("Печать недоступна: "+String(e.message||e)+". Скачайте HTML и распечатайте его из браузера.");}
 });
 button.addEventListener("click",async()=>{
  if(button.disabled)return;
  try{
   const ctx=getContext();
   if(!ctx?.state||typeof window.__TMH_GET_TAYRA_CASES__!=="function")
     throw new Error("Не удалось прочитать данные осмотра");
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
   select.replaceChildren();
   signers.forEach((signer,index)=>{
    const option=document.createElement("option");
    option.value=String(index);
    option.textContent=signer.name;
    select.appendChild(option);
   });
   const preferred=signers.findIndex(x=>x.id==="marchenko");
   select.value=String(preferred<0?0:preferred);
   const refresh=()=>{
    const signer=signers[Number(select.value)]||signers[0];
    signerTitle.textContent=signer.title+(signer.organization?" · "+signer.organization:"");
    const date=String(general.date||"").trim();
    const formatDate=/^\d{4}-\d{2}-\d{2}$/.test(date)?date.slice(8)+"."+date.slice(5,7)+"."+date.slice(0,4):date;
    lastNoticeData={
      general:{...general,date:formatDate},cases,
      commissioningDate:commissioning.date,signer,
      registrationNumber:"",registrationDate:""
    };
    const rendered=buildTayraNotice({
      general:{...general,date:formatDate},cases,
      commissioningDate:commissioning.date,signer,
      registrationNumber:"",registrationDate:""
    });
    lastDocument=rendered.html;
    missing.textContent=rendered.missing.length?
      "Нужно дополнить: "+rendered.missing.join(", ")+". Это проект, не подписанный документ.":
      "Проект готов для проверки реквизитов и регистрации. Документ не подписан.";
    preview.srcdoc=lastDocument;
   };
   select.onchange=refresh;
   refresh();
   savedScroll=document.body.style.overflow;
   document.body.style.overflow="hidden";
   dialog.hidden=false;
   select.focus();
  }catch(e){window.alert("Не удалось подготовить уведомление: "+String(e?.message||e));}
 });
 return true;
}
