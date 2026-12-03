// Mandatory locomotive-wide document operation. Injected into every worker
// checklist at runtime, including all future custom templates/modes.
export const SYSTEM_ACT_BOOT = String.raw`
const __tmhActOriginalStats=computeStats;
function __tmhActRecord(){
  STATE.values=STATE.values||{};
  return STATE.values.__tmh_locomotive_act||(STATE.values.__tmh_locomotive_act={});
}
function __tmhActLocomotiveKey(){
  return [STATE.general?.type||"",STATE.general?.number||""].map(v=>String(v).trim()).join("|");
}
function __tmhActSelection(){
  const item=(STATE.__tmhWorkflow&&STATE.__tmhWorkflow.systemAct)||{};
  return item.locomotiveKey===__tmhActLocomotiveKey()?item:{};
}
function __tmhActPrepared(){
  const item=(STATE.__tmhWorkflow&&STATE.__tmhWorkflow.act)||{};
  return !!item.preparedAt&&item.locomotiveKey===__tmhActLocomotiveKey();
}
function __tmhActTechnicalReady(){
  const stats=__tmhActOriginalStats();
  if(Number(stats.percent)!==100||Number(stats.totalInstances)<1)return false;
  // The field completion counter does not include required photographs.
  // Reuse the native missing-answer/photo locator to catch those as well.
  if(typeof findFirstUnfilled==="function"){
    try{if(findFirstUnfilled())return false;}catch(e){return false;}
  }
  return true;
}
function __tmhActAssessment(technical){
  const selection=__tmhActSelection(),status=selection.status||"";
  const evidence=__tmhActRecord().act_photo;
  const hasPhoto=typeof evidence==="string"&&/^data:image\/(?:jpeg|png|webp);base64,/i.test(evidence);
  const deviations=Number(technical.badInstances)||0;
  const valid=status==="none"?deviations===0:
    (status==="nevs"||status==="both")&&hasPhoto&&__tmhActPrepared();
  return {status,hasPhoto,deviations,valid,technicalPercent:technical.percent};
}
computeStats=function(){
  const s=__tmhActOriginalStats();
  const act=__tmhActAssessment(s);
  // One mandatory answer covering the entire locomotive, independent of
  // selected equipment/sections. Never double-count the attached photo.
  const totalFields=(Number(s.totalFields)||0)+1;
  const filledTotal=(Number(s.filledTotal)||0)+(act.valid?1:0);
  const percent=s.scopeNotSelected||Number(s.totalInstances)<1?0:
    (totalFields?Math.floor(100*filledTotal/totalFields):0);
  return Object.assign({},s,{totalFields,filledTotal,percent,
    technicalPercent:s.percent,systemActValid:act.valid,systemActStatus:act.status});
};
function __tmhSystemActRefresh(){
  const panel=document.getElementById("tmhSystemActPanel");
  if(!panel||typeof STATE==="undefined")return;
  const stats=computeStats(),act=__tmhActAssessment(__tmhActOriginalStats());
  const canAttach=__tmhActPrepared()&&__tmhActTechnicalReady();
  const select=panel.querySelector("#tmhSystemActStatus");
  if(select&&select.value!==act.status)select.value=act.status;
  const evidence=panel.querySelector("#tmhSystemActPhotoBlock");
  if(evidence)evidence.hidden=act.status!=="nevs"&&act.status!=="both";
  const preview=panel.querySelector("#tmhSystemActPhotoPreview");
  if(preview){
    if(act.hasPhoto){preview.src=__tmhActRecord().act_photo;preview.hidden=false;}
    else{preview.hidden=true;preview.removeAttribute("src");}
  }
  const counter=panel.querySelector("#tmhSystemActPhotoCount");
  if(counter){counter.textContent=act.hasPhoto?"✓ Фото 1/1":"Фото 0/1";counter.classList.toggle("tmh-act-photo-ready",act.hasPhoto);}
  const badge=panel.querySelector("#tmhSystemActBadge");
  if(badge){badge.textContent=act.valid?"✓ Заполнено":"Не заполнено";badge.classList.toggle("tmh-act-done",act.valid);}
  const photoButton=panel.querySelector("#tmhSystemActPhotoButton");
  if(photoButton){
    photoButton.textContent=act.hasPhoto?"📷 Заменить фото":"📷 Сделать фото";
    photoButton.disabled=!canAttach;
    photoButton.title=canAttach?"Фото подписанного акта":"Сначала завершите осмотр и сформируйте акт";
  }
  const status=panel.querySelector("#tmhSystemActHint");
  if(status){
    status.textContent=act.valid?"":
      act.status==="none"&&act.deviations>0?"В чек-листе есть NOK — вариант «Акт не требуется» недопустим.":
      (act.status==="nevs"||act.status==="both")&&!__tmhActPrepared()?"Сначала сформируйте акт": 
      (act.status==="nevs"||act.status==="both")&&!__tmhActTechnicalReady()?"Завершите операции и фото":
      (act.status==="nevs"||act.status==="both")&&!act.hasPhoto?"Требуется фото акта":
      "";
    status.classList.toggle("tmh-act-error",!act.valid);
  }
  const exportButton=document.getElementById("btnExport");
  if(exportButton&&!act.valid){
    exportButton.disabled=true;
    exportButton.title="Заполните обязательную операцию «Акт несоответствий»";
  }
}
function __tmhSystemActSave(){
  try{saveState(true);}catch(e){console.warn("Не удалось сохранить статус акта",e)}
  if(typeof updateStats==="function")updateStats();
  __tmhSystemActRefresh();
}
function __tmhSystemActMount(){
  const panel=document.getElementById("tmhSystemActPanel");
  if(!panel||panel.dataset.initialized==="yes")return;
  panel.dataset.initialized="yes";
  // Guard every checklist mode, including those without the legacy act-ready indicator.
  document.addEventListener("click",function(event){
    const target=event.target&&event.target.closest&&event.target.closest("#actPrintBtnV5");
    if(!target)return;
    if(!__tmhActTechnicalReady()){
      event.preventDefault();event.stopImmediatePropagation();
      if(typeof showToast==="function")showToast("Завершите все операции и обязательные фото");
      else alert("Завершите все операции и обязательные фото");
    }
  },true);
  const select=panel.querySelector("#tmhSystemActStatus");
  const file=panel.querySelector("#tmhSystemActFile");
  select.addEventListener("change",function(){
    STATE.__tmhWorkflow=STATE.__tmhWorkflow||{};
    const previous=STATE.__tmhWorkflow.systemAct||{};
    const key=__tmhActLocomotiveKey();
    // Never carry a signed act photo from another locomotive or from a
    // partially signed declaration into a fully signed declaration.
    if(this.value==="none"||previous.locomotiveKey!==key||
       (previous.status!==this.value &&
        ((previous.status==="nevs"&&this.value==="both")||
         (previous.status==="both"&&this.value==="nevs")))){
      __tmhActRecord().act_photo="";
    }
    STATE.__tmhWorkflow.systemAct={status:this.value,locomotiveKey:key,updatedAt:new Date().toISOString()};
    __tmhSystemActSave();
  });
  const button=panel.querySelector("#tmhSystemActPhotoButton");
  button.addEventListener("click",()=>{
    if(!__tmhActPrepared()||!__tmhActTechnicalReady()){
      const hint=panel.querySelector("#tmhSystemActHint");
      if(hint)hint.textContent="Сначала завершите осмотр и сформируйте акт";
      return;
    }
    file.click();
  });
  file.addEventListener("change",async function(){
    const selected=file.files&&file.files[0];file.value="";
    if(!selected)return;
    const hint=panel.querySelector("#tmhSystemActHint");
    if(!__tmhActPrepared()||!__tmhActTechnicalReady()){
      hint.textContent="Сначала завершите осмотр и сформируйте акт";
      return;
    }
    if(!/^image\/(?:jpeg|png|webp)$/.test(selected.type)||selected.size>20*1024*1024){
      hint.textContent="Выберите JPG, PNG или WebP до 20 МБ";return;
    }
    try{
      const data=await new Promise((resolve,reject)=>{
        const img=new Image(),reader=new FileReader();
        reader.onerror=()=>reject(new Error("Не удалось прочитать фотографию"));
        reader.onload=()=>{img.onload=()=>{
          try{
            const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));
            const canvas=document.createElement("canvas");
            canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
            canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
            canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
            resolve(canvas.toDataURL("image/jpeg",.76));
          }catch(e){reject(e)}
        };img.onerror=()=>reject(new Error("Фотография повреждена"));img.src=reader.result};
        reader.readAsDataURL(selected);
      });
      if(data.length>3*1024*1024)throw new Error("Слишком большой файл после сжатия");
      if(!["nevs","both"].includes(__tmhActSelection().status))throw new Error("Выберите вариант подписания акта"); 
      if(!__tmhActPrepared()||!__tmhActTechnicalReady())throw new Error("Сначала завершите осмотр и сформируйте акт");
      __tmhActRecord().act_photo=data;
      __tmhSystemActSave();
    }catch(error){hint.textContent=String(error.message||error)}
  });
  const originalUpdate=updateStats;
  updateStats=function(){originalUpdate();__tmhSystemActRefresh()};
  // The actual state may arrive later from offline restoration.
  __tmhSystemActRefresh();
  window.addEventListener("tmh:checklist-restored",__tmhSystemActRefresh);
  setTimeout(__tmhSystemActRefresh,1000);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",__tmhSystemActMount,{once:true});
else __tmhSystemActMount();
`;

export const SYSTEM_ACT_HTML = `
<section class="tmh-system-act" id="tmhSystemActPanel" aria-label="Обязательная операция: акт несоответствий">
  <div class="tmh-system-act-heading">
    <strong>📄 Акт несоответствий</strong>
    <span class="tmh-act-mandatory">Обязательно</span>
    <span id="tmhSystemActBadge" aria-live="polite">Не заполнено</span>
  </div>
  <label for="tmhSystemActStatus">Состояние акта</label>
  <select id="tmhSystemActStatus" aria-required="true">
    <option value="">Выберите состояние</option>
    <option value="none">Акт не требуется — несоответствий нет</option>
    <option value="nevs">Акт подписан представителем НЭВЗ</option>
    <option value="both">Акт подписан обеими сторонами</option>
  </select>
  <div id="tmhSystemActPhotoBlock" hidden>
    <div class="tmh-system-act-photo-row"><button class="btn" type="button" id="tmhSystemActPhotoButton">📷 Сделать фото</button><span id="tmhSystemActPhotoCount" aria-live="polite">Фото 0/1</span></div>
    <input id="tmhSystemActFile" type="file" accept="image/jpeg,image/png,image/webp" hidden>
    <img id="tmhSystemActPhotoPreview" alt="Фотография приложенного акта" hidden>
  </div>
  <p id="tmhSystemActHint" role="status"></p>
</section>`;

export const SYSTEM_ACT_CSS = `
#tmhSystemActPanel{border:1px solid #aac7df;border-left:4px solid #0a5eb0;border-radius:14px;background:var(--card,#fff);padding:12px;margin:10px auto;max-width:1040px;color:var(--ink,#1d354a)}
.tmh-system-act-heading{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:9px}
.tmh-system-act-heading strong{font-size:17px}
.tmh-system-act-heading .tmh-act-mandatory{font-size:11px;color:#0a5eb0;background:#e8f3fb;padding:3px 6px;border-radius:6px}.tmh-system-act-heading #tmhSystemActBadge{font-size:11px;color:#9e5319;background:#fff2dc;border-radius:6px;padding:3px 6px;margin-left:auto}.tmh-system-act-heading #tmhSystemActBadge.tmh-act-done{color:#17683f;background:#e5f6ea}#tmhSystemActPhotoBlock small{color:var(--muted,#60768a);font-size:11px}
#tmhSystemActPanel label{display:block;font-size:13px;font-weight:650;margin-bottom:6px}
#tmhSystemActStatus{display:block;width:100%;border:1px solid #b9d1e4;border-radius:9px;padding:12px;font:inherit;background:var(--card,#fff);color:var(--ink,#1d354a)}
#tmhSystemActPhotoBlock{margin-top:9px;padding:9px;border:1px solid #d5e5f1;border-radius:9px;background:var(--panel,#f7fbfe)}.tmh-system-act-photo-row{display:flex;align-items:center;gap:10px;justify-content:space-between}#tmhSystemActPhotoButton{min-height:42px;font-weight:650}#tmhSystemActPhotoCount{font-size:12px;white-space:nowrap;color:#a3481c}#tmhSystemActPhotoCount.tmh-act-photo-ready{color:#17683f;font-weight:700}
#tmhSystemActPhotoBlock[hidden],#tmhSystemActPhotoPreview[hidden]{display:none}
#tmhSystemActPhotoPreview{display:block;max-height:230px;max-width:100%;object-fit:contain;margin:10px 0;border-radius:8px}
#tmhSystemActHint{font-size:12px;color:#186844;margin:7px 0 0}
#tmhSystemActHint.tmh-act-error{color:#a3481c}

@media(max-width:600px){#tmhSystemActPanel{margin:12px 8px;padding:13px}}
`;

// Install before the Excel export function so a shared state/percent calculation
// runs in all legacy modes and all future constructor-published custom modes.
export function installSystemAct(source){
  if(typeof source!=="string")throw new Error("Нет шаблона чек-листа");
  if(source.includes('id="tmhSystemActPanel"'))return source;
  const exportMarker="async function exportWithPhotos()";
  if(source.split(exportMarker).length!==2)throw new Error("Нет точки подключения обязательной операции акта");
  source=source.replace(exportMarker,SYSTEM_ACT_BOOT+"\n"+exportMarker);
  if(!source.includes('<div class="footbar">'))throw new Error("Нет области для обязательного акта");
  source=source.replace('<div class="footbar">',SYSTEM_ACT_HTML+'\n<div class="footbar">');
  source=source.replace('</head>','<style id="tmhSystemActStyles">'+SYSTEM_ACT_CSS+'</style></head>');
  // All Excel exports include a separate sheet with status and a saved act image.
  const bookMarker="const __tmhPhotoCount=await __tmhCreatePhotoArchive(";
  const archiveIndex=source.indexOf(bookMarker);
  if(archiveIndex<0)throw new Error("Нет экспорта фотографий");
  const end=source.indexOf(";",archiveIndex);
  if(end<0)throw new Error("Не удалось найти окончание обработки фотографий");
  const bookArg=source.slice(archiveIndex+bookMarker.length,source.indexOf(",",archiveIndex));
  const command="await __tmhAppendActExcelSheet("+bookArg+",STATE);";
  source=source.slice(0,end+1)+command+source.slice(end+1);
  const helper=String.raw`
async function __tmhAppendActExcelSheet(book,state){
  const sheet=book.addWorksheet("Акт несоответствий");
  sheet.columns=[{width:24},{width:54},{width:30},{width:25}];
  sheet.mergeCells("A1:D1");
  sheet.getCell("A1").value="Акт несоответствий · обязательная операция";
  sheet.getCell("A1").font={bold:true,size:15};
  const info=state.__tmhWorkflow?.systemAct||{};
  const variants={none:"Акт не требуется — несоответствий нет",
    nevs:"Акт подписан представителем НЭВЗ",both:"Акт подписан обеими сторонами"};
  const labels=[["Серия",state.general?.type||""],["Номер",state.general?.number||""],
    ["Состояние",variants[info.status]||"Не выбрано"],
    ["Дата выбора",info.updatedAt||""],
    ["Фото акта",state.values?.__tmh_locomotive_act?.act_photo?"Приложено":"Не приложено"]];
  labels.forEach((v,i)=>{sheet.getCell(i+3,1).value=v[0];sheet.getCell(i+3,1).font={bold:true};sheet.getCell(i+3,2).value=v[1]});
  const photo=state.values?.__tmh_locomotive_act?.act_photo;
  if(typeof photo==="string"&&/^data:image\/(?:jpeg|png|webp);base64,/i.test(photo)){
    const extension=photo.startsWith("data:image/png")?"png":"jpeg";
    const imageId=book.addImage({base64:photo.slice(photo.indexOf(",")+1),extension});
    sheet.addImage(imageId,{tl:{col:0,row:10},ext:{width:520,height:440}});
    sheet.getRow(11).height=340;
  }
}
`;
  const start=source.indexOf(exportMarker);
  source=source.slice(0,start)+helper+"\n"+source.slice(start);
  return source;
}
