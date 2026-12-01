(function(){
  'use strict';
  var C=window.__RISK_CORE__;if(!C)return;
  var store=C.store, FILE=C.FILE, TITLE=C.TITLE_BY_MODE||{}, SHEETS=C.SHEET_BY_MODE||{};
  var overlay=document.getElementById('riskOverlay'),body=document.getElementById('riskBody'),heading=document.getElementById('riskTitle');
  if(!overlay||!body||!heading)return;
  var ui=null,request=0,refreshTimer=null;
  function el(tag,cls,value){
    var n=document.createElement(tag);if(cls)n.className=cls;
    if(value!=null)n.textContent=String(value);return n;
  }
  function selectedMode(){return window.__TMH_ACTIVE_MODE__||null;}
  function locomotive(){
    try{
      var snap=typeof window.__TMH_GET_CLOUD_BACKUP_CONTEXT==='function'?window.__TMH_GET_CLOUD_BACKUP_CONTEXT():null;
      var g=snap&&snap.state&&snap.state.general;
      if(g&&g.type&&g.number)return{series:g.type,number:String(g.number)};
    }catch(e){}
    return null;
  }
  function modes(){
    var builtins=['complex','housings','tt','bi','hydro'].map(function(id){return{id:id,title:TITLE[id]||id};});
    var list=(window.__CUSTOM_MODES__||[]).concat((C.devChecklists||store.checklists||[]).map(function(x){return{id:x.id,title:x.title};}));
    var seen={};
    return builtins.concat(list).filter(function(m){if(!m.id||seen[m.id])return false;seen[m.id]=true;return true;});
  }
  function openChecklist(id){
    var url=new URL('prototype/checklist/',document.baseURI);
    url.searchParams.set('mode',id);
    window.open(url.href,'_blank','noopener');
  }
  function appendInfo(box,text,kind){
    box.appendChild(el('div','rz-banner '+(kind||'info'),text));
  }
  function renderSuggestions(){
    if(!ui)return;
    var target=ui.suggestions;target.replaceChildren();
    var assistant=window.__TMH_RISK_ASSISTANT__;
    if(!assistant){appendInfo(target,'Помощник не загрузился. Повторно откройте приложение.','warn');return;}
    var series=ui.series.value.trim(),number=ui.number.value.trim();
    var result=assistant.recommend(C,{series:series,number:number},modes());
    if(result.status==='incomplete'){
      appendInfo(target,'Введите серию и номер локомотива.','info');return;
    }
    if(result.status==='unavailable'){
      appendInfo(target,'Справочник не загружен. Проверьте соединение и нажмите «Обновить».','warn');return;
    }
    var n=result.required.length;
    target.appendChild(el('div','rz-advisor-count',n?'Найдено чек-листов: '+n:'По выбранному локомотиву назначений не найдено'));
    if(!n)target.appendChild(el('p','rz-advisor-note','Это не отменяет обязательные проверки по другим документам.'));
    result.required.forEach(function(item){
      var card=el('article','rz-advisor-result');
      var main=el('div','rz-advisor-result-main');
      main.appendChild(el('strong',null,item.title));
      var reason=item.rows[0];
      var short=reason&&reason.comment?reason.comment:
        reason&&reason.numberRule&&reason.numberRule!=='Вся серия'?'Правило для № '+reason.numberRule:'Правило для серии';
      main.appendChild(el('span','rz-advisor-reason',short));
      card.appendChild(main);
      var btn=el('button','btn primary','Открыть');
      btn.type='button';btn.addEventListener('click',function(){openChecklist(item.id);});card.appendChild(btn);
      var details=el('details','rz-advisor-evidence');
      details.appendChild(el('summary',null,'Почему назначен'));
      item.rows.forEach(function(row){
        var text='Лист «'+item.sheet+'», строка '+row.row+' · '+row.numberRule;
        if(row.depot)text+=' · '+row.depot;
        if(row.place)text+=' · '+row.place;
        if(row.comment)text+=' · '+row.comment;
        details.appendChild(el('p',null,text));
      });card.appendChild(details);target.appendChild(card);
    });
    if(result.unknown.length){
      var warn=el('details','rz-advisor-caveat');
      warn.appendChild(el('summary',null,'Нет данных для '+result.unknown.length+' чек-листов'));
      result.unknown.forEach(function(x){warn.appendChild(el('p',null,x.title+': '+x.reason));});
      target.appendChild(warn);
    }
    if(!n&&result.unmatched.length)target.appendChild(el('p','rz-advisor-note','Для остальных типов чек-листов в справочнике нет совпадений.'));
  }
  function catalogEntries(){
    var mode=selectedMode();return C.entriesFor(mode)||[];
  }
  function renderCatalog(){
    if(!ui||!ui.catalog.open)return;
    var entries=catalogEntries();
    var text=(ui.number.value||'').trim();
    var ser=C.normSeries(ui.series.value||'');
    var matches=entries.filter(function(e){
      if(ser&&e.series&&C.normSeries(e.series)!==ser)return false;
      if(text&&!C.numberMatches(e.number,text))return false;
      return true;
    });
    ui.catalogList.replaceChildren();
    ui.catalogCount.textContent='Записей: '+matches.length;
    var limit=ui.catalogLimit;
    matches.slice(0,limit).forEach(function(e){
      var row=el('div','rz-advisor-record');
      row.appendChild(el('b',null,(e.series||'Серия не указана')+' № '+(e.number||'вся серия')));
      row.appendChild(el('span',null,e.depot||'Приписка не указана'));
      if(e.place)row.appendChild(el('small',null,'Место: '+e.place));
      else if(e.places&&e.places.length)row.appendChild(el('small',null,'Места: '+e.places.join('; ')));
      if(e.comment)row.appendChild(el('small',null,e.comment));
      ui.catalogList.appendChild(row);
    });
    ui.more.hidden=matches.length<=limit;
  }
  function render(){
    if(!ui)return;
    renderSuggestions();
    if(ui.catalog.open)renderCatalog();
    ui.stamp.textContent=store.stamp?'Данные обновлены: '+store.stamp:'';
    ui.issues.replaceChildren();
    var mode=selectedMode(),issues=(store.issues[mode]||[]).concat(store.nodeIssues[mode]||[]);
    if(issues.length){
      var d=el('details','rz-advisor-caveat');
      d.appendChild(el('summary',null,'Ошибки справочника: '+issues.length));
      issues.slice(0,20).forEach(function(x){d.appendChild(el('p',null,x));});
      ui.issues.appendChild(d);
    }
  }
  function fetchData(force){
    if(!ui)return;
    var generation=++request;
    ui.status.textContent='Проверяем справочник…';
    return C.load(force).then(function(){
      if(!ui||generation!==request)return;
      ui.status.textContent='';
      render();
    }).catch(function(error){
      if(!ui||generation!==request)return;
      ui.status.textContent='Не удалось обновить справочник. '+(store.data?'Используется последняя загруженная версия.':'Данные недоступны.');
      render();
    });
  }
  function build(){
    body.replaceChildren();ui={catalogLimit:12};
    heading.textContent='Зона риска · помощник';
    var top=el('section','rz-advisor-top');
    top.appendChild(el('h3',null,'Какой чек-лист нужен?'));
    var controls=el('div','rz-advisor-fields');
    var a=el('label',null,'Серия');
    ui.series=el('input');ui.series.type='text';ui.series.placeholder='2ЭС5К';
    ui.series.setAttribute('list','rzAssistantSeries');
    var options=el('datalist');options.id='rzAssistantSeries';
    ['2ЭС5К','3ЭС5К','4ЭС5К'].forEach(function(x){var option=el('option');option.value=x;options.appendChild(option);});
    a.appendChild(ui.series);a.appendChild(options);
    var b=el('label',null,'Номер');
    ui.number=el('input');ui.number.type='search';ui.number.inputMode='numeric';ui.number.placeholder='821';
    b.appendChild(ui.number);controls.appendChild(a);controls.appendChild(b);top.appendChild(controls);
    ui.suggestions=el('div');ui.suggestions.id='rzAdvisorSuggestions';ui.suggestions.setAttribute('aria-live','polite');
    top.appendChild(ui.suggestions);body.appendChild(top);
    var footer=el('div','rz-advisor-footer');
    ui.stamp=el('span','rz-advisor-stamp');
    ui.status=el('span','rz-advisor-stamp');
    footer.appendChild(ui.stamp);footer.appendChild(ui.status);
    var refresh=el('button','btn','↻ Обновить данные');refresh.type='button';
    refresh.addEventListener('click',function(){void fetchData(true);});footer.appendChild(refresh);
    body.appendChild(footer);
    ui.catalog=el('details','rz-advisor-catalog');
    ui.catalog.appendChild(el('summary',null,'Справочник локомотивов'));
    ui.catalogCount=el('p','rz-advisor-stamp');
    ui.catalog.appendChild(ui.catalogCount);
    ui.catalogList=el('div');ui.catalog.appendChild(ui.catalogList);
    ui.more=el('button','btn','Показать ещё');ui.more.type='button';
    ui.more.addEventListener('click',function(){ui.catalogLimit+=12;renderCatalog();});
    ui.catalog.appendChild(ui.more);
    ui.catalog.addEventListener('toggle',function(){if(ui&&ui.catalog.open)renderCatalog();});
    body.appendChild(ui.catalog);
    ui.issues=el('div');body.appendChild(ui.issues);
    var loco=locomotive();
    if(loco){ui.series.value=loco.series;ui.number.value=loco.number;}
    var change=function(){
      if(!ui)return;
      if(refreshTimer)clearTimeout(refreshTimer);
      refreshTimer=setTimeout(function(){if(ui)render();},120);
    };
    ui.series.addEventListener('input',change);ui.number.addEventListener('input',change);
    render();
  }
  function open(){
    if(!selectedMode())return;
    build();overlay.classList.add('open');
    if(!store.data)void fetchData(false);
    else {render();void fetchData(true);}
  }
  function close(){
    request++;overlay.classList.remove('open');ui=null;
    if(refreshTimer)clearTimeout(refreshTimer);
  }
  var trigger=document.getElementById('tmhRiskOpenBtn');
  if(trigger)trigger.addEventListener('click',open);
  var closer=document.getElementById('riskClose');
  if(closer)closer.addEventListener('click',close);
  document.addEventListener('keydown',function(event){if(event.key==='Escape'&&overlay.classList.contains('open'))close();});
  window.__RISK_ZONE_V1__={load:C.load,parseXlsx:C.parseXlsx,numberMatches:C.numberMatches,open:open};
})();