import { buildTayraNotice, lookupCommissioning, listNoticeSigners } from "./tayra-notice-template-v191.js";
import { buildTayraWordDocx,fillOriginalWordDocx,saveOriginalWordTemplate,loadOriginalWordTemplate } from "./tayra-notice-word-v191.js";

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
 #tmhTayraDialog .tmh-signer-title{font:13px/1.45 system-ui,sans-serif;color:#4e6577;margin:8px 0 12px}
 #tmhTayraDialog .tmh-template-picker{background:#f4f8fc;border:1px solid #d5e2ed;padding:12px;border-radius:10px;margin-bottom:12px}
 #tmhTayraDialog .tmh-template-picker input{max-width:100%;font-size:13px}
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
  '<div class="tmh-template-picker"><label for="tmhTayraTemplateInput">Исходный Word-шаблон (загрузить один раз)</label>'+
  '<input id="tmhTayraTemplateInput" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document">'+
  '<p id="tmhTayraTemplateStatus" class="tmh-signer-title">Для точного совпадения с оригиналом загрузите Word-образец.</p></div>'+
  ''+
  '<div class="tmh-template-picker"><label>Регистрационный номер <input id="tmhTayraRegNumber" placeholder="Не присвоен" style="width:100%;padding:8px;box-sizing:border-box"></label>'+
  '<label>Дата регистрации <input id="tmhTayraRegDate" type="date" style="width:100%;padding:8px;box-sizing:border-box"></label>'+
  '<label>Дата ввода в эксплуатацию <input id="tmhTayraCommissioning" type="date" style="width:100%;padding:8px;box-sizing:border-box"></label></div>'+
  '<div id="tmhTayraMissing" class="tmh-missing"></div>'+
  '<p style="font:13px system-ui;color:#576d7f">Ниже — текстовый проект. Оригинальные шрифты, логотип, жёлтые выделения и расположение подписи сохраняются только в скачанном Word-файле по эталону № 3920.</p>'+
  '<iframe id="tmhTayraPreview" title="Текстовый проект уведомления"></iframe></div>'+
  '<footer class="tmh-dialog-actions"><button type="button" class="tmh-primary" id="tmhTayraPrint">Печать / PDF</button>'+
  '<button type="button" id="tmhTayraDownload">Скачать Word (.docx)</button>'+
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
 let lastFields=null;
 let originalTemplate=null;
 const dialog=ensureTayraDialog();
 const byId=id=>dialog.querySelector("#"+id);
 const select=byId("tmhTayraSignerSelect"),preview=byId("tmhTayraPreview");
 const missing=byId("tmhTayraMissing"),signerTitle=byId("tmhTayraSignerTitle");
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
 const templateInput=byId("tmhTayraTemplateInput"),templateStatus=byId("tmhTayraTemplateStatus");
 templateInput.addEventListener("change",async()=>{
  const file=templateInput.files?.[0];
  if(!file)return;
  templateStatus.textContent="Проверяем и сохраняем исходный Word…";
  try{
   if(!/\.docx$/i.test(file.name))throw new Error("Нужен формат .docx. Исходный .doc сначала нужно преобразовать.");
   const bytes=await file.arrayBuffer();
   await saveOriginalWordTemplate(bytes);
   originalTemplate=bytes;
   templateStatus.textContent="✓ Исходный документ сохранён на устройстве. При скачивании сохранится его оформление, логотип и выделения.";
  }catch(e){templateStatus.textContent="Ошибка шаблона: "+String(e.message||e);originalTemplate=null;}
 });
  byId("tmhTayraDownload").addEventListener("click",async()=>{
  if(!lastFields)return;
  let blob;
  try{
   const saved=originalTemplate||await loadOriginalWordTemplate();
   if(!saved)throw new Error("Не загружен оригинальный шаблон № 3920. Выберите DOCX один раз, чтобы сохранить логотип и оформление.");
   blob=await fillOriginalWordDocx(saved,lastFields);
  }catch(e){window.alert("Не удалось сформировать Word: "+String(e?.message||e));return;}
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;
  a.download="Уведомление_БЦВ_ТАЙРА_проект.docx";
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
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
    const rendered=buildTayraNotice({
      general:{...general,date:formatDate},cases,
      commissioningDate:(()=>{const v=byId("tmhTayraCommissioning").value;return v?v.slice(8)+"."+v.slice(5,7)+"."+v.slice(0,4):commissioning.date;})(),signer,
      registrationNumber:byId("tmhTayraRegNumber").value.trim(),registrationDate:(()=>{const v=byId("tmhTayraRegDate").value;return v?/^\d{4}-\d{2}-\d{2}$/.test(v)?v.slice(8)+"."+v.slice(5,7)+"."+v.slice(0,4):v:"";})()
    });
    lastDocument=rendered.html;
    lastFields=rendered.fields;
    missing.textContent=rendered.missing.length?
      "Нужно дополнить: "+rendered.missing.join(", ")+". Это проект, не подписанный документ.":
      "Проект готов для проверки реквизитов и регистрации. Документ не подписан.";
    preview.srcdoc=lastDocument;
   };
   select.onchange=refresh;
   for(const name of ["tmhTayraRegNumber","tmhTayraRegDate","tmhTayraCommissioning"])byId(name).oninput=refresh;
   byId("tmhTayraRegNumber").value="";byId("tmhTayraRegDate").value="";
   byId("tmhTayraCommissioning").value=/^\d{2}\.\d{2}\.\d{4}$/.test(commissioning.date||"")?commissioning.date.slice(6)+"-"+commissioning.date.slice(3,5)+"-"+commissioning.date.slice(0,2):"";
   refresh();
   try{
    originalTemplate=await loadOriginalWordTemplate();
    templateStatus.textContent=originalTemplate?"✓ Исходный Word-шаблон сохранён. Логотип и оформление будут сохранены.":"Выберите исходный DOCX № 3920 один раз. Он сохранится в браузере.";
   }catch(e){templateStatus.textContent="Шаблон не сохранён. Выберите исходный DOCX № 3920.";}

   savedScroll=document.body.style.overflow;
   document.body.style.overflow="hidden";
   dialog.hidden=false;
   select.focus();
  }catch(e){window.alert("Не удалось подготовить уведомление: "+String(e?.message||e));}
 });
 return true;
}
