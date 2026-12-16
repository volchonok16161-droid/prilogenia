// Native read-only rendering of an employee's saved cloud snapshot.
// Reuses the worker's published HTML template, but never runs login/restore,
// never writes to the worker's local draft, and disables all editing controls.
const templateForMode=async mode=>{
  if(mode==="hydro")return (await import("./embedded/hydro.js")).default;
  if(mode==="tt")return (await import("./embedded/tt.js")).default;
  if(mode==="bi")return (await import("./embedded/bi.js")).default;
  if(mode==="complex"||mode==="housings"||/^k_[a-z0-9_-]+$/i.test(mode))
    return (await import("./embedded/complex.js")).default;
  throw Error("Нет опубликованной формы для режима "+mode);
};
function safeJS(value){
  return JSON.stringify(value).replace(/</g,"\\u003c").replace(/\u2028/g,"\\u2028").replace(/\u2029/g,"\\u2029");
}
export async function makeNativeChecklistReview({mode,payload}){
  const source=await templateForMode(mode);
  if(typeof source!=="string"||!source.includes("<html"))throw Error("Шаблон чек-листа не загрузился");
  const original=payload?.state;
  if(!original||typeof original!=="object"||!original.general||!original.values)
    throw Error("В облачной копии отсутствует состояние формы");
  const state={
    general:original.general,values:original.values,
    selected:Array.isArray(original.selected)?original.selected:[],
    selectedSections:Array.isArray(original.selectedSections)?original.selectedSections:[],
    changeLog:[]
  };
  const appBaseUrl = new URL("../", import.meta.url).href.replace(/&/g,"&amp;").replace(/"/g,"&quot;");
  const injected=`<base href="${appBaseUrl}"><script id="tmhReviewBootstrap">
window.__TMH_REVIEW_NATIVE__=true;
window.__MODE__=${safeJS(mode)};
window.__EMBEDDED_MODE__=${safeJS(mode)};
window.__TMH_REVIEW_SNAPSHOT__=${safeJS(state)};
try {
  Storage.prototype.setItem=function(){};
  Storage.prototype.removeItem=function(){};
  Storage.prototype.clear=function(){};
}catch(e){}
<\/script>`;
  let html=source.replace(/<head([^>]*)>/i,"<head$1>"+injected);
  if(mode==="complex"||mode==="housings"||/^k_/.test(mode)){
    // The complex template normally picks its mode from parent/localStorage.
    // In a developer review always show the exact employee template mode.
    html=html.replace("var m='complex';","var m=window.__MODE__||'complex';");
    html=html.replace("if(window.parent&&window.parent!==window&&window.parent.__EMBEDDED_MODE__){",
      "if(!window.__TMH_REVIEW_NATIVE__&&window.parent&&window.parent!==window&&window.parent.__EMBEDDED_MODE__){");
  }
  const reviewBoot=`
async function __tmhStartReadOnlyReview(){
  try{
    STATE=structuredClone(window.__TMH_REVIEW_SNAPSHOT__);
    if(!STATE||!STATE.general||!STATE.values)throw Error('Не найдены результаты проверки');
    if(!Array.isArray(STATE.selected))STATE.selected=[];
    if(!Array.isArray(STATE.selectedSections))STATE.selectedSections=[];
    saveState=function(){return false};
    if(typeof __tmhRestoreActiveOfflineState==='function')__tmhRestoreActiveOfflineState=async function(){return false};
    if(typeof buildEquipment==='function')buildEquipment(STATE.general.type||'');
    if(typeof renderGeneral==='function')renderGeneral();
    if(typeof renderPicker==='function')renderPicker();
    if(typeof renderEquip==='function')renderEquip();
    if(typeof updateStats==='function')updateStats();
    ['continueDialog','loginModal','modeSelectModal'].forEach(function(id){
      var node=document.getElementById(id);if(node)node.style.display='none';
    });
    var stylesheet=document.createElement('style');stylesheet.textContent=
      '.footbar,.logout-btn,.tmh-account-link,#devFab{display:none!important}'+
      'body:before{content:"ПРОСМОТР РЕЗУЛЬТАТОВ · БЕЗ РЕДАКТИРОВАНИЯ";display:block;position:sticky;top:0;z-index:9999;background:#123d66;color:#fff;text-align:center;padding:11px;font:bold 13px system-ui}'+
      'input:disabled,select:disabled,textarea:disabled{opacity:1!important;filter:none!important;cursor:default!important}';
    document.head.appendChild(stylesheet);
    document.querySelectorAll('input,textarea,select,button').forEach(function(node){
      node.disabled=true;node.setAttribute('aria-readonly','true');
    });
    document.addEventListener('click',function(event){
      var target=event.target;
      if(target?.closest?.('button,input,select,textarea,[contenteditable="true"],.ok-btn,.nok-btn')){
        event.preventDefault();event.stopImmediatePropagation();
      }
    },true);
    document.querySelectorAll('[contenteditable]').forEach(n=>n.setAttribute('contenteditable','false'));
  }catch(error){
    var warning=document.createElement('div');warning.setAttribute('role','alert');
    warning.style.cssText='padding:20px;font:15px/1.5 system-ui;color:#a52a21;background:#fff';
    warning.textContent='Не удалось построить форму для просмотра: '+String(error.message||error);
    document.body.prepend(warning);
  }
}`;
  if(mode==="complex"||mode==="housings"||/^k_/.test(mode)){
    const pattern=/init\(\)\.catch\(function\(error\)\s*\{[\s\S]*?\n\}\);/g;
    const matches=[...html.matchAll(pattern)];
    if(matches.length!==1)throw Error("Не удалось заменить запуск комплексной формы");
    html=html.replace(pattern,reviewBoot+"\n__tmhStartReadOnlyReview();");
  }else{
    const marker="init();";
    const idx=html.lastIndexOf(marker);
    if(idx<0)throw Error("Точка запуска формы не найдена");
    html=html.slice(0,idx)+reviewBoot+"\n__tmhStartReadOnlyReview();\n// "+html.slice(idx);
  }
  return html;
}
