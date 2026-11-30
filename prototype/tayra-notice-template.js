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
 const list=grouped.map((x,i)=>'<li>'+esc(x.loc)+": "+esc(x.text)+'.</li>').join("");
 const doc='<html lang="ru"><head><meta charset="utf-8"><title>Проект уведомления БЦВ ТАЙРА</title>'+
 '<style>@page{size:A4;margin:19mm 20mm}body{font-family:"Times New Roman",serif;font-size:13pt;line-height:1.28;color:#111;max-width:780px;margin:20px auto}.head{text-align:right;font-size:11pt}.brand{font-family:Arial,sans-serif;font-weight:700;color:#14609e;font-size:19pt;float:left}.clear{clear:both}.title{font-weight:bold;margin-top:30px}.paragraph{text-indent:28px;text-align:justify;margin:14px 0}.signature{display:flex;justify-content:space-between;margin-top:62px;gap:40px}.draft{border:2px solid #aa5a10;padding:9px;color:#8a4011;background:#fff7e6;font:12pt Arial,sans-serif;margin:18px 0}.note{font:10pt Arial;color:#555}@media print{.draft{display:block}}</style></head><body>'+
 '<div class="brand">ТМХ · НЭВЗ</div><div class="head">ООО «ПК «НЭВЗ»<br>ООГО-290<br>Тел.: +7 863 529 20 53<br>Email: OGSE@nevz.com</div><div class="clear"></div>'+
 '<div class="draft">ПРОЕКТ УВЕДОМЛЕНИЯ. Не зарегистрирован, не подписан и не отправлен.</div>'+
 '<div class="title">Уведомление № '+esc(registrationNumber||"________")+' от '+esc(registrationDate||"__.__.____")+'</div>'+
 '<p><b>Отправитель:</b><br>ООО «ПК «НЭВЗ»</p>'+
 '<p><b>Получатели:</b><br>АО «Торговый дом ТМХ» — td.tmh@tmholding.ru;<br>ООО НЭМЗ «ТАЙРА» — mail@tayra.ru;<br>АО «ТМХ-Локомотивы» — s.vedyaev@tmholding.ru</p>'+
 '<p class="paragraph">Сообщаю Вам, что '+esc(observed||"[дата осмотра]")+' при проведении обслуживания в '+esc(site||"[место осмотра]")+
 ' на электровозе '+esc(ser||"[серия]")+' № '+esc(number||"[номер]")+' с датой ввода в эксплуатацию '+esc(commissioningDate||"[дата ввода]")+
 ' и пробегом на момент осмотра '+esc(mileage||"[пробег]")+' км выявлены следующие несоответствия блоков центробежных вентиляторов (БЦВ) производства ООО НЭМЗ «ТАЙРА»:</p>'+
 '<ol>'+list+'</ol>'+
 '<p class="paragraph">Согласно договору поставки 1/2022 от 21.12.2021, прошу командировать в '+esc(site||"[место осмотра]")+
 ' вашего представителя для решения рекламационного вопроса, принятия мер по ремонту или замене неисправного оборудования либо подтвердить отгрузку кондиционного оборудования в депо с правом рассмотрения случая в одностороннем порядке. Решение прошу сообщить во все адреса в суточный срок.</p>'+
 '<p class="paragraph">По итогам анализа причин выявленного несоответствия прошу направить в адрес ООО «ПК «НЭВЗ» техническое заключение о причинах выхода из строя оборудования и мероприятия, направленные на исключение подобных неисправностей в дальнейшем.</p>'+
 '<p class="paragraph">При отсутствии ответа неисправность будет рассмотрена в одностороннем порядке. ООО «ПК «НЭВЗ» произведёт ремонт либо замену оборудования с последующим предъявлением затрат в ваш адрес.</p>'+
 '<div class="signature"><div>'+esc(chosen.title||"[должность подписанта]")+'</div><div>'+esc(chosen.name||"[ФИО]")+'</div></div>'+
 '<p class="note">Составлено автоматически из ответов чек-листа. Проверьте договор, адресатов, формулировки и реквизиты до регистрации.</p></body></html>';
 return {html:doc,missing,caseCount:notices.length,defects:grouped.length,signer:chosen,ready:missing.length===0};
}
