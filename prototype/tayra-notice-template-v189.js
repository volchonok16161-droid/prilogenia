// Schema used by the operational workbook zona_riska.xlsx.
// The notice is always a draft until registration/signature.
export const TAYRA_WORKBOOK_SHEETS = Object.freeze([
  {name:"Ввод в эксплуатацию",header:["Серия электровоза","Номер электровоза","Дата ввода в эксплуатацию","Примечание"],rows:[],widths:[22,22,28,40],styleFrom:"Пробег"},
  {name:"Подписанты уведомлений",header:["Код","ФИО подписанта","Должность","Организация","Статус"],rows:[
    ["marchenko","В.В. Марченко","Начальник службы обеспечения гарантийных обязательств","ООО «ПК «НЭВЗ»","Активен"]
  ],widths:[22,26,64,32,20],styleFrom:"ТТ"}
]);
export function normLocomotive(value){return String(value??"").replace(/[\s\u00a0]/g,"").toUpperCase().replace(/Ё/g,"Е")}
export function normalizeDate(value){
 // Excel may store a date as a numeric serial rather than displayed text.
 const numeric=typeof value==="number"?value:(typeof value==="string"&&/^\\d{5}$/.test(value.trim())?Number(value):NaN);
 if(Number.isFinite(numeric)&&numeric>20000&&numeric<100000){
  const d=new Date(Date.UTC(1899,11,30)+Math.round(numeric)*86400000);
  return normalizeDate(String(d.getUTCDate()).padStart(2,"0")+"."+String(d.getUTCMonth()+1).padStart(2,"0")+"."+d.getUTCFullYear());
 }
 const t=String(value??"").trim();
 const m=t.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
 if(m){const d=new Date(Date.UTC(+m[3],+m[2]-1,+m[1]));return d.getUTCFullYear()===+m[3]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[1]?t:"";}
 const iso=t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if(iso)return normalizeDate(iso[3]+"."+iso[2]+"."+iso[1]);
 return "";
}
export function lookupCommissioning(sheets,series,number){
 const rows=sheets?.["Ввод в эксплуатацию"]||[];
 const requested=normLocomotive(series),num=normLocomotive(number);
 for(const row of rows.slice(1)){
  if(normLocomotive(row?.[0])===requested&&normLocomotive(row?.[1])===num){
   return {date:normalizeDate(row?.[2]),found:true,invalid:!normalizeDate(row?.[2])};
  }
 }
 return {date:"",found:false,invalid:false};
}
export function listNoticeSigners(sheets){
 const rows=sheets?.["Подписанты уведомлений"]||[];
 const parsed=rows.slice(1).filter(row=>String(row?.[0]??"").trim()&&String(row?.[1]??"").trim())
 .filter(row=>String(row?.[4]??"").trim().toLowerCase()!=="неактивен")
 .map(row=>({id:String(row[0]).trim().slice(0,80),name:String(row[1]).trim().slice(0,120),title:String(row[2]??"").trim().slice(0,240),organization:String(row[3]??"").trim().slice(0,120)}));
 return parsed.length?parsed:[{id:"marchenko",name:"В.В. Марченко",title:"Начальник службы обеспечения гарантийных обязательств",organization:"ООО «ПК «НЭВЗ»"}];
}
function esc(value){return String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}
export function buildTayraNotice({general={},cases=[],commissioningDate="",signer=null,registrationNumber="",registrationDate=""}={}){
 const chosen=signer||listNoticeSigners(null)[0];
 const ser=String(general.type||"").trim(),number=String(general.number||"").trim();
 const site=String(general.place||general.depot||"").trim();
 const mileage=String(general.mileage||"").trim();
 const observed=String(general.date||"").trim();
 const notices=cases.filter(x=>x.manufacturer==="ООО НЭМЗ «Тайра»"&&(x.seal==="Нет"||x.shaft==="Нет"));
 const grouped=notices.flatMap(x=>{
  const section=String(x.section||"").trim(),unit=String(x.block||"").trim();
  const loc=[section,unit].filter(Boolean).join(", ");
  const lines=[];
  if(x.seal==="Нет")lines.push("выявлены следы течи воды по уплотнениям корпуса БЦВ");
  if(x.shaft==="Нет")lines.push("выявлены следы течи воды в месте сочленения вала электродвигателя с улиткой БЦВ");
  return lines.map(t=>({loc,text:t}));
 });
 const missing=[];
 if(!ser||!number)missing.push("серия или номер электровоза");
 if(!site)missing.push("место осмотра");
 if(!observed)missing.push("дата осмотра");
 if(!mileage)missing.push("пробег");
 if(!commissioningDate)missing.push("дата ввода в эксплуатацию");
 if(!registrationNumber)missing.push("регистрационный номер");
 if(!registrationDate)missing.push("дата регистрации");
 if(!chosen?.title||!chosen?.name)missing.push("должность и ФИО подписанта");
 if(!grouped.length)missing.push("подтверждённое несоответствие БЦВ «ТАЙРА»");
 const defectText=grouped.length?grouped.map(x=>{
  const location=x.loc?" ("+x.loc+")":"";
  return x.text+location;
 }).join("; "):"[описание выявленного несоответствия]";
 const reg="Уведомление № "+(registrationNumber||"________")+" от "+(registrationDate||"__.__.____");
 // The layout below follows the uploaded one-page official-style reference:
 // top-right sender details, notification number, recipient block, four prose
 // paragraphs, signature line and executor contacts. This is still a draft.
 const doc='<!doctype html><html lang="ru"><head><meta charset="utf-8">'+
 '<meta name="viewport" content="width=device-width,initial-scale=1">'+
 '<title>Уведомление БЦВ ТАЙРА — проект</title>'+
 '<style>'+
 '@page{size:A4 portrait;margin:17mm 19mm 18mm 19mm}'+
 '*{box-sizing:border-box}html{background:#e8ecf1}body{margin:0;color:#111;background:#e8ecf1;font-family:"Times New Roman",Times,serif;font-size:12pt;line-height:1.16}'+
 '.paper{width:210mm;min-height:297mm;margin:16px auto;padding:17mm 19mm 18mm 19mm;background:#fff;box-shadow:0 6px 24px #0002;position:relative}'+
 '.sender-head{width:51%;margin-left:auto;text-align:left;white-space:normal;line-height:1.14;margin-bottom:25px}'+
 '.notice-number{margin:0 0 8px;font-weight:bold}'+
 '.recipients{margin-bottom:20px;line-height:1.15}'+
 '.recipients-label{margin:7px 0 1px}.sender-line{margin:0}'+
 '.body-paragraph{text-align:justify;text-indent:26px;margin:0 0 11px;hyphens:auto}'+
 '.signature{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin-top:45px}'+
 '.signature-role{max-width:71%;white-space:pre-line}.signature-name{white-space:nowrap;margin-left:auto}'+
 '.executor{margin-top:35px;font-size:11pt;line-height:1.12}'+
 '.draft-label{font-family:Arial,sans-serif;font-size:9pt;color:#666;margin:0 0 10px}'+
 '@media screen and (max-width:850px){.paper{width:100%;min-height:0;margin:0;padding:16px;box-shadow:none}.sender-head{width:58%}.body-paragraph{line-height:1.28}.signature{gap:10px}}'+
 '@media print{html,body{background:#fff;margin:0}.paper{margin:0;padding:0;width:auto;min-height:0;box-shadow:none}.draft-label{display:none}.paper:before{content:"ПРОЕКТ";position:fixed;left:33%;top:46%;font:600 52pt Arial,sans-serif;color:rgba(120,120,120,.09);transform:rotate(-30deg);pointer-events:none;z-index:0}.paper>*{position:relative}}'+
 '</style></head><body><main class="paper">'+
 '<p class="draft-label">Проект уведомления. Не зарегистрирован, не подписан и не отправлен.</p>'+
 '<div class="sender-head">ООО «ПК «НЭВЗ»<br>ООГО-290<br><br>Тел.: +7 863 529 20 53<br>Email: OGSE@nevz.com</div>'+
 '<p class="notice-number">'+esc(reg)+'</p>'+
 '<div class="recipients"><div>Отправитель:</div><div class="sender-line">ООО «ПК «НЭВЗ»</div>'+
 '<div class="recipients-label">Получатели:</div>'+
 '<div>АО "Торговый дом ТМХ" td.tmh@tmholding.ru;</div>'+
 '<div>ООО НЭМЗ "ТАЙРА" mail@tayra.ru;</div>'+
 '<div>АО «ТМХ-Локомотивы» (s.vedyaev@tmholding.ru)</div></div>'+
 '<p class="body-paragraph">Сообщаю Вам, что в сутках '+esc(observed||"[дата осмотра]")+
 ' года при проведении планового вида обслуживания в '+esc(site||"[место осмотра]")+
 ' на электровозе '+esc(ser||"[серия]")+' № '+esc(number||"[номер]")+
 ' с датой ввода в эксплуатацию '+esc(commissioningDate||"[дата ввода]")+
 ' и пробегом на момент осмотра '+esc(mileage||"[пробег]")+
 ' км., '+esc(defectText)+'.</p>'+
 '<p class="body-paragraph">Согласно договору поставки 1/2022 от 21.12.2021, прошу командировать в '+
 esc(site||"[место осмотра]")+
 ' вашего представителя для решения рекламационного вопроса, принятия мер проведения ремонта, замены неисправного оборудования, или подтвердите отгрузку в депо кондиционного оборудования с правом рассмотрения случая в одностороннем порядке. Ваше решение прошу сообщить во все адреса в суточный срок.</p>'+
 '<p class="body-paragraph">По итогам анализа причин выявленного несоответствия, прошу Вас направить в адрес ООО «ПК «НЭВЗ» техническое заключение о причинах выхода из строя данного оборудования, и мероприятия, направленные на исключение вышеуказанной неисправности в дальнейшем.</p>'+
 '<p class="body-paragraph">При отсутствии ответа данная неисправность будет рассмотрена в одностороннем порядке, ООО «ПК «НЭВЗ» произведёт ремонт либо замену оборудования с последующим предъявлением затрат в ваш адрес.</p>'+
 '<div class="signature"><div class="signature-role">'+esc(chosen.title||"[должность подписанта]")+'</div>'+
 '<div class="signature-name">'+esc(chosen.name||"[ФИО подписанта]")+'</div></div>'+
 '<div class="executor">СОГО,<br>8 (86352) 9-20-53<br>П.С. Зражевский</div>'+
 '</main></body></html>';
 return {html:doc,missing,caseCount:notices.length,defects:grouped.length,signer:chosen,ready:missing.length===0,
  fields:{series:ser,number,site,mileage,observed,commissioningDate,defectText,signerName:chosen.name||'',signerTitle:chosen.title||'',registrationNumber,registrationDate}};
}
