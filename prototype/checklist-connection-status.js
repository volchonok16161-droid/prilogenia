// Two independent indicators: HTTP reachability and verified offline-queue sync.
// navigator.onLine is only a hint; no-cors opaque responses are never proof of availability.
export function describeConnection({reachable=null,onlineHint=true,localMode=false,sync={status:"unknown"}}={}) {
  const net=onlineHint===false||reachable===false?"unavailable":reachable===true?"available":"checking";
  const code=sync&&typeof sync.status==="string"?sync.status:"unknown";
  const pending=Number(sync?.pendingCount??sync?.remaining??0);
  let state="unknown",message="Отправка не подтверждена";
  if(code==="error"||code==="failed"||code==="conflict"){state="error";message=code==="conflict"?(sync.conflictInspection?"Различаются версии осмотра: "+sync.conflictInspection:"Есть неотправленные изменения — версии различаются"):"Не удалось отправить изменения";}
  else if(code==="syncing"||code==="checking-session"){state="syncing";message="Синхронизация…";}
  else if(code==="pending-sync"||code==="pending"||Number.isFinite(pending)&&pending>0){state="pending";message="Не отправлено в облако";}
  else if(code==="synced"||code==="completed"&&pending===0){state="synced";message="Изменения отправлены";}
  else if(code==="auth-required"||code==="locked"){state="auth";message="Для отправки нужен вход";}
  if(net==="unavailable"&&state==="synced"){state="unknown";message="Отправка не подтверждена";}
  return Object.freeze({
    network:net,
    syncState:state,
    networkText:net==="available"?"Сервер доступен":net==="unavailable"?"Сервер недоступен":"Проверяем сервер",
    syncText:message,
    localMode:!!localMode,
  });
}
export function mountChecklistConnectionStatus(win=window, doc=document) {
  let reachable=null,checking=false,checkId=0;
  let generation=0;
  const messages={"local-only":"Сохранено на телефоне",pending:"Ожидает отправки",processing:"Отправляется",conflict:"Версии различаются",synced:"Последнее изменение отправлено"};
  const paint=async()=>{
    const version=++generation;
    const view=describeConnection({reachable,onlineHint:win.navigator?.onLine!==false});
    let form;
    try{form=win.__TMH_OPEN_INSPECTION?.();}catch{}
    const summary=form?[form.title,Number.isFinite(form.percent)?"Заполнено "+form.percent+"%":""].filter(Boolean).join(" · "):"";
    const label=doc.getElementById("tmhConnectionText"),dot=doc.getElementById("tmhConnectionDot"),
      badge=doc.getElementById("tmhConnectionBadge"),native=doc.getElementById("offlineSyncStatus");
    const text=[view.networkText,summary].filter(Boolean).join(" · ");
    if(label)label.textContent=view.networkText;
    const delivery=doc.getElementById("tmhDeliveryText");
    if(delivery){delivery.textContent=summary;delivery.hidden=!summary;}
    if(native){native.textContent=text;native.title="Статус сервера и отправки данных в облако"; }
    if(dot)dot.style.background=view.network==="available"?"#45d483":view.network==="unavailable"?"#ef5350":"#ffbd4a";
    if(badge){badge.dataset.network=view.network;badge.dataset.sync=view.syncState;
      badge.title="Связь с сервером проверяется отдельно от синхронизации. Работа в браузере не доказывает отправку данных."; }
    if(!form||!delivery)return;
    let status;
    if(form.failed)status="Ошибка сохранения";
    else if(form.saving)status="Сохранение…";
    else if(form.receipt){
      try{status=messages[await win.TMHAuth.getSaveDelivery(form.receipt)];}catch{}
    }
    if(version!==generation)return;
    if(status)delivery.textContent=[summary,status].filter(Boolean).join(" · ");
    return view;
  };
  async function probe(){
    if(checking)return;
    const id=++checkId;
    if(win.navigator?.onLine===false){reachable=false;paint();return;}
    checking=true;paint();
    const controller=new AbortController();
    const abort=win.setTimeout(()=>controller.abort(),6000);
    try{
      const response=await win.TMHAuth.checkServiceHealth(controller.signal);
      if(id===checkId)reachable=Boolean(response&&response.ok&&response.type!=="opaque");
    }catch{if(id===checkId)reachable=false;}
    finally{win.clearTimeout(abort);if(id===checkId){checking=false;paint();}}
  }
  function mount(){
    if(!doc.body||doc.getElementById("tmhConnectionBadge"))return;
    const badge=doc.createElement("div");badge.id="tmhConnectionBadge";
    badge.setAttribute("role","status");badge.setAttribute("aria-live","polite");
    const dot=doc.createElement("span");dot.id="tmhConnectionDot";
    const text=doc.createElement("span");text.id="tmhConnectionText";
    const delivery=doc.createElement("span");delivery.id="tmhDeliveryText";
    badge.append(dot,text,delivery);doc.body.append(badge);
    win.__TMH_SET_CONNECTION_STATUS=function(){paint();}; // legacy bridge cannot claim sync success
    win.addEventListener("offline",()=>{reachable=false;checking=false;checkId++;paint();});
    win.addEventListener("online",()=>{void probe();});
    let repaintTimer;
    const schedule=()=>{win.clearTimeout(repaintTimer);repaintTimer=win.setTimeout(paint,80);};
    for(const event of ["input","change","click","tmh-form-saved","tmh-offline-sync-status","tmh:checklist-restored"]){
      win.addEventListener(event,schedule);
    }
    win.addEventListener("visibilitychange",()=>{if(doc.visibilityState==="visible")void probe();});
    paint();
    void probe();
    if(!win.__tmhConnectionPoll)win.__tmhConnectionPoll=win.setInterval(()=>{
      paint();
      if(win.navigator?.onLine!==false)void probe();
    },30000);
  }
  if(doc.readyState==="loading")doc.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
}
export const CONNECTION_RUNTIME=describeConnection.toString()+";("+mountChecklistConnectionStatus.toString()+")();";
export const CONNECTION_STYLES="#tmhConnectionBadge{position:fixed;left:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);z-index:2147483000;display:grid;grid-template-columns:9px minmax(0,1fr);align-items:center;gap:3px 7px;box-sizing:border-box;max-width:min(310px,calc(100vw - 76px));padding:8px 12px;border:1px solid rgba(255,255,255,.28);border-radius:12px;background:#17324f;color:#fff;box-shadow:0 3px 14px rgba(0,0,0,.24);font:600 12px/1.2 system-ui,sans-serif;pointer-events:none}#tmhDeliveryText{grid-column:2;font-weight:400}#tmhConnectionBadge[data-sync=error] #tmhDeliveryText{color:#ffd184}#tmhConnectionDot{width:9px;height:9px;min-width:9px;border-radius:50%;background:#ffbd4a;flex:none}";
