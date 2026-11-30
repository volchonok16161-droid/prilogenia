/* ТМХ: уведомление по пользовательскому эталону №3920.
   Не генерирует новый документ: редактирует строго заданные OOXML runs исходного DOCX.
   Эталон хранится только локально в IndexedDB браузера. */
(function(){
'use strict';
const DB_NAME='tmh-notice-3920',STORE='templates',KEY='official-3920';
const MISSING='Необходимо заполнить все обязательные сведения для уведомления.';
const HTML='<div id="tmhN3920Modal" style="position:fixed;inset:0;background:#0009;z-index:2147483640;display:none;align-items:center;justify-content:center;padding:15px"><section style="background:var(--card,#fff);color:var(--text,#222);width:min(650px,100%);max-height:92vh;overflow:auto;border-radius:14px;padding:20px;box-shadow:0 12px 38px #0005"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h3 style="margin:0">Уведомление БЦВ «ТАЙРА» — эталон № 3920</h3><button type="button" class="btn" data-n3920-close>✕</button></div><p style="font-size:13px">Формируется только из оригинального DOCX, созданного на основе документа «№ 3920 от 25.11.2026». Фирменное оформление и текст договора не изменяются.</p><label style="display:block;margin:10px 0">Эталон Word (загрузить один раз)<input type="file" id="tmhN3920Template" accept=".docx" style="display:block;margin-top:5px;width:100%"></label><small id="tmhN3920TemplateStatus"></small><div id="tmhN3920Fields" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:9px;margin:12px 0"></div><label style="display:block">Описание несоответствия (проверить формулировку по чек-листу)<textarea id="tmhN3920Defects" rows="4" style="box-sizing:border-box;width:100%;margin-top:5px" placeholder="Выявлены ... ."></textarea></label><p id="tmhN3920Error" role="alert" style="color:#b91c1c;min-height:1.5em"></p><div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap"><button class="btn" type="button" data-n3920-close>Отмена</button><button class="btn primary" type="button" id="tmhN3920Generate">Сформировать Word</button></div></section></div>';
const INPUTS=[
['notice_number','№ уведомления','text'],
['notice_date','Дата уведомления','date'],
['inspection_date','Дата обнаружения','date'],
['depot','Депо','text'],
['locomotive_series','Серия электровоза','text'],
['locomotive_number','Номер электровоза','text'],
['commissioning_date','Дата ввода в эксплуатацию','date'],
['mileage_km','Пробег, км','number'],
['signer_title','Должность подписанта','text'],
['signer_name','ФИО подписанта','select']
];
function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function remember(bytes){const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction(STORE,'readwrite');t.objectStore(STORE).put(bytes,KEY);t.oncomplete=()=>{d.close();resolve();};t.onerror=()=>{d.close();reject(t.error);};});}
async function restore(){const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction(STORE);const r=t.objectStore(STORE).get(KEY);r.onsuccess=()=>{d.close();resolve(r.result);};r.onerror=()=>{d.close();reject(r.error);};});}
function details(){try{
 const source=window.__TMH_NOTICE_SOURCE_WINDOW||window;
 const cloud=source.__TMH_GET_NATIVE_CLOUD_BACKUP_CONTEXT?.();if(cloud?.state)return cloud.state;
 if(source===window&&typeof STATE!=='undefined'&&STATE)return STATE;
 return null;
 }catch(e){return null;}}
function value(s){return String(s??'').trim();}
function dmy(s){s=value(s);if(/^\d{4}-\d\d-\d\d$/.test(s))return s.slice(8,10)+'.'+s.slice(5,7)+'.'+s.slice(0,4);return s;}
function iso(s){s=value(s);if(/^\d\d\.\d\d\.\d{4}$/.test(s))return s.slice(6)+'-'+s.slice(3,5)+'-'+s.slice(0,2);return s;}
function status(){const st=details();if(!st)return false;let tayra=false,bad=false;for(const [iid,fields] of Object.entries(st.values||{})){if(/тайра|tayra/i.test(iid))tayra=true;if(!fields||typeof fields!=='object')continue;for(const [key,val] of Object.entries(fields)){if(/photo|фото/i.test(key))continue;const v=typeof val==='string'?val:'';if(/тайра|tayra/i.test(v))tayra=true;if(/^(nok|нет|не соответствует)$/i.test(v)||/несоответ|неисправ|теч[ьи]/i.test(v))bad=true;}if(tayra&&bad)return true;}return false;}
function collectDefects(st){const list=[];Object.entries(st?.values||{}).forEach(([iid,fields])=>{if(!fields||typeof fields!=='object')return;const entries=Object.entries(fields).filter(([k,v])=>!/photo|фото/i.test(k)&&typeof v==='string');const related=/тайра|tayra|бцв/i.test(iid)||entries.some(([k,v])=>/тайра|tayra|бцв/i.test(k+' '+v));if(!related)return;entries.forEach(([name,v])=>{if(/^(nok|нет|не соответствует)$/i.test(v))list.push(iid+': '+name+' — '+v);});});return list.join('; ');}
function field(root,id){return root.querySelector('[data-n3920-field="'+id+'"]');}
function alertError(msg){document.getElementById('tmhN3920Error').textContent=msg;}
let legacyNotice=null;
function modal(open){document.getElementById('tmhN3920Modal').style.display=open?'flex':'none';if(!open&&legacyNotice){legacyNotice.style.display='none';legacyNotice=null;}}
async function openForm(){
 const st=details();if(!st){alert('Нет данных чек-листа. Откройте заполненный чек-лист.');return;}
 const g=st.general||{},root=document.getElementById('tmhN3920Modal');
 const defaults={notice_number:'',notice_date:new Date().toISOString().slice(0,10),inspection_date:iso(g.date),depot:g.depot||g.place||'',locomotive_series:g.type||'',locomotive_number:g.number||'',commissioning_date:g.commissioning_date||'',mileage_km:g.mileage||'',signer_title:'Начальник службы обеспечения гарантийных обязательств',signer_name:'В.В. Марченко'};
 INPUTS.forEach(([key,,kind])=>{const el=field(root,key);el.value=kind==='date'?iso(defaults[key]):defaults[key];});
 root.querySelector('#tmhN3920Defects').value=collectDefects(st);
 alertError('');modal(true);
 const saved=await restore().catch(()=>null);
 root.querySelector('#tmhN3920TemplateStatus').textContent=saved?'✓ Эталон № 3920 сохранён в этом браузере':'Не загружен эталон. Выберите DOCX, соответствующий оригиналу № 3920.';
}
function wtag(tag){return 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';}
function runText(run){return Array.from(run.getElementsByTagNameNS(wtag(),'t')).map(e=>e.textContent).join('');}
function pText(p){return Array.from(p.getElementsByTagNameNS(wtag(),'r')).map(runText).join('');}
function runs(p){return Array.from(p.childNodes).filter(n=>n.localName==='r'&&n.namespaceURI===wtag());}
function replaceRun(p,index,newText){const r=runs(p)[index];if(!r)throw Error('Эталон изменён: отсутствует фрагмент № '+index);const ts=Array.from(r.getElementsByTagNameNS(wtag(),'t'));if(!ts.length)throw Error('Эталон изменён: отсутствует текстовый фрагмент');ts[0].textContent=newText;ts[0].setAttribute('xml:space','preserve');ts.slice(1).forEach(e=>e.textContent='');}
function allChildren(node,name){return Array.from(node.getElementsByTagNameNS(wtag(),name));}
function validate(p){const keys=['notice_number','notice_date','inspection_date','depot','locomotive_series','locomotive_number','commissioning_date','mileage_km','signer_title','signer_name','defects'];const missing=keys.filter(k=>!value(p[k]));if(missing.length)throw Error(MISSING+' Не заполнено: '+missing.join(', '));for(const k of ['notice_date','inspection_date','commissioning_date'])if(!/^\d\d\.\d\d\.\d{4}$/.test(p[k]))throw Error('Дата '+k+' должна быть в формате ДД.ММ.ГГГГ');if(!/^\d+$/.test(p.mileage_km.replace(/\s/g,'')))throw Error('Некорректный пробег');if(!/[.!?]$/.test(p.defects))throw Error('Описание неисправности должно завершаться точкой');if(p.defects.length>3000)throw Error('Описание слишком длинное для шаблона');}
async function generate(){
 const button=document.getElementById('tmhN3920Generate');button.disabled=true;alertError('');
 try {
  if(typeof JSZip==='undefined')throw Error('Библиотека формирования Word недоступна. Проверьте подключение к интернету.');
  const raw={};for(const [key,,kind] of INPUTS)raw[key]=kind==='date'?dmy(field(document,key).value):value(field(document,key).value);
  raw.defects=value(document.getElementById('tmhN3920Defects').value);
  validate(raw);
  const input=document.getElementById('tmhN3920Template');
  const bytes=input.files?.[0]?await input.files[0].arrayBuffer():await restore();
  if(!bytes)throw Error('Сначала выберите эталон Word № 3920 (DOCX).');
  const zip=await JSZip.loadAsync(bytes);
  const orig=zip.file('word/document.xml');if(!orig)throw Error('Файл не является документом Word DOCX.');
  const doc=new DOMParser().parseFromString(await orig.async('string'),'application/xml');
  if(doc.getElementsByTagName('parsererror').length)throw Error('XML документа повреждён');
  const body=doc.getElementsByTagNameNS(wtag(),'body')[0];
  const ps=Array.from(body.childNodes).filter(n=>n.localName==='p'&&n.namespaceURI===wtag());
  if(!pText(ps[0]).startsWith('Уведомление № 3920 от 25.11.2026')||!pText(ps[8]).startsWith('Сообщаю Вам, что в сутках 20.11.2026')||!pText(ps[9]).includes('СЛД-11 БОГОТОЛ-СИБ')||!Object.keys(zip.files).some(x=>x.startsWith('word/media/')))throw Error('Выбран другой шаблон. Разрешён только оригинал № 3920.');
  replaceRun(ps[0],1,'№ '+raw.notice_number+' от '+raw.notice_date);
  replaceRun(ps[8],1,raw.inspection_date+' года');
  replaceRun(ps[8],3,raw.depot+' на электровозе '+raw.locomotive_series+' № '+raw.locomotive_number);
  replaceRun(ps[8],5,raw.commissioning_date);
  replaceRun(ps[8],7,raw.mileage_km+' км.');
  replaceRun(ps[8],9,raw.defects);
  replaceRun(ps[8],10,'');replaceRun(ps[8],11,'');
  replaceRun(ps[9],1,raw.depot);
  const tables=Array.from(body.childNodes).filter(n=>n.localName==='tbl'&&n.namespaceURI===wtag());
  if(tables.length!==2)throw Error('Структура оригинального шаблона изменена');
  const firstP=allChildren(tables[1],'p')[0];replaceRun(firstP,0,raw.signer_title);
  replaceRun(ps[16],0,raw.signer_name);
  const xml=new XMLSerializer().serializeToString(doc);
  zip.file('word/document.xml',xml);
  const output=await zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  if(input.files?.[0]){await remember(bytes);document.getElementById('tmhN3920TemplateStatus').textContent='✓ Эталон сохранён';}
  const link=document.createElement('a');const url=URL.createObjectURL(output);link.href=url;link.download='Уведомление_ТАЙРА_'+raw.locomotive_series+'_'+raw.locomotive_number+'.docx';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
  modal(false);
 }catch(e){alertError(e.message||'Ошибка формирования');console.error('[ТМХ уведомление №3920]',e);}
 finally{button.disabled=false;}
}
function setup(){
 if(document.getElementById('tmhN3920Modal'))return;
 const foot=document.querySelector('.footbar');if(!foot)return;
 /* Не добавлять вторую кнопку: управление через существующую синюю кнопку. */
 document.body.insertAdjacentHTML('beforeend',HTML);
 const holder=document.getElementById('tmhN3920Fields');
 INPUTS.forEach(([key,label,kind])=>{
  const wrap=document.createElement('label');wrap.textContent=label;wrap.style.cssText='font-size:13px;display:block';
  const el=document.createElement(kind==='select'?'select':'input');el.dataset.n3920Field=key;
  if(kind==='select'){['В.В. Марченко'].forEach(n=>{const opt=document.createElement('option');opt.value=n;opt.textContent=n;el.append(opt);});}
  else {el.type=kind;if(kind==='number')el.min='0';}
  el.style.cssText='display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:7px';wrap.append(el);holder.append(wrap);
 });
 document.querySelectorAll('[data-n3920-close]').forEach(x=>x.addEventListener('click',()=>modal(false)));
 document.getElementById('tmhN3920Template').addEventListener('change',async function(){
   const f=this.files?.[0];if(!f)return;
   try{
     if(!/\.docx$/i.test(f.name))throw Error('Нужен файл .docx. Старый .doc не поддерживается.');
     if(typeof JSZip==='undefined')throw Error('Библиотека Word пока не загрузилась; обновите страницу.');
     const bytes=await f.arrayBuffer();const zip=await JSZip.loadAsync(bytes);
     if(!zip.file('word/document.xml'))throw Error('Невозможно прочитать DOCX.');
     const xml=await zip.file('word/document.xml').async('string');
     if(!xml.includes('3920')||!xml.includes('25.11.2026'))throw Error('Выберите оригинальный эталон № 3920 от 25.11.2026.');
     await remember(bytes);
     document.getElementById('tmhN3920TemplateStatus').textContent='✓ Эталон № 3920 сохранён. Повторно загружать его не потребуется.';
     alertError('');
   }catch(e){this.value='';alertError(e.message||'Ошибка загрузки эталона');}
 });
 document.getElementById('tmhN3920Generate').addEventListener('click',generate);
 /* Существующий синий блок «Уведомление по БЦВ ТАЙРА» имеет приоритет.
    Перехватываем только его кнопку, не меняя дизайн и логику показa блока. */
 function existingButton(){
   for(const node of document.querySelectorAll('button,[role="button"]')){
     if(node.id==='tmhN3920Button'||node.id==='tmhN3920Generate')continue;
     if(!/сформировать\s+уведомление/i.test((node.textContent||'').trim()))continue;
     const card=node.closest('.card,section,article,.notice-card,.notification-card,[class*="notice"],[class*="notification"]');
     if(card&&/бцв/i.test(card.textContent||'')&&/тайра/i.test(card.textContent||''))return node;
     const parent=node.parentElement?.parentElement;
     if(parent&&/уведомление\s+по\s+бцв/i.test(parent.textContent||''))return node;
   }
   return null;
 }
 /* Захват до старого генератора, в том числе во встроенном iframe. */
 function handleClick(e){
   const el=e.target.closest?.('button,[role="button"]');
   if(!el||!/сформировать\s+уведомление/i.test(el.textContent||''))return;
   const card=el.closest('section,article,.card,[class*=notice],[class*=notification]')||el.parentElement?.parentElement;
   if(!card||!/бцв|тайра/i.test(card.textContent||''))return;
   e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
   window.__TMH_NOTICE_SOURCE_WINDOW=e.view||window;
   openForm().catch(err=>alertError(err.message));
 }
 document.addEventListener('click',handleClick,true);
 function watchFrames(){
   document.querySelectorAll('iframe').forEach(frame=>{
     try{
       const child=frame.contentDocument;if(!child||child.__tmhNotice3920Hooked)return;
       child.addEventListener('click',handleClick,true);child.__tmhNotice3920Hooked=true;
       child.addEventListener('change',function(e){
         const t=e.target;if(t?.type!=='file'||!t.files?.length)return;
         const box=t.closest('section,article,.card,[role="dialog"],[class*="modal"]')||t.parentElement?.parentElement;
         if(box&&/исходный word-шаблон/i.test(box.textContent||'')){
           e.preventDefault();e.stopImmediatePropagation();
           alert('Загружать шаблон в старую форму не требуется. Используйте кнопку формирования уведомления по эталону № 3920.');
         }
       },true);
     }catch(e){/* cross-origin: no access */ }
   });
 }
 /* Если старая форма уже открылась, перехватываем её независимо от
    внутренних кнопок. Это устраняет ошибочный контроль расширения .docx. */
 let scanning=false;
 function interceptLegacy(doc){
   if(scanning)return;
   scanning=true;
   try{
     if(document.getElementById('tmhN3920Modal')?.style.display==='flex')return;
     const nodes=Array.from(doc.querySelectorAll('h1,h2,h3,[class*="modal-title"],[class*="dialog-title"]'));
     const heading=nodes.find(el=>/уведомление\s+бцв\s*[«"']?тайра/i.test(el.textContent||''));
     if(!heading)return;
     let host=heading.closest('[role="dialog"],dialog,[class*="modal"],[class*="overlay"]');
     if(!host)host=heading.parentElement?.parentElement;
     if(!host||host.style.display==='none')return;
     const preview=host.textContent||'';
     if(!/исходный word-шаблон/i.test(preview)||!/скачать word/i.test(preview))return;
     legacyNotice=host;
     host.style.display='none';
     window.__TMH_NOTICE_SOURCE_WINDOW=doc.defaultView||window;
     openForm().catch(err=>alertError(err.message));
   }finally{scanning=false;}
 }
 let scheduled=false;
 function scan(){
   if(scheduled)return;scheduled=true;
   queueMicrotask(()=>{
     scheduled=false;
     watchFrames();
     interceptLegacy(document);
     document.querySelectorAll('iframe').forEach(f=>{try{if(f.contentDocument)interceptLegacy(f.contentDocument);}catch(e){}});
   });
 }
 watchFrames();
 const observer=new MutationObserver(scan);
 observer.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['style','class']});
 document.querySelectorAll('iframe').forEach(frame=>frame.addEventListener('load',scan));
 scan();
 /* Старая кнопка может отрисовываться динамически после открытия чек-листа. */
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();
