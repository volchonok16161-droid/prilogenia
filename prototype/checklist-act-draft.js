// Printable inspection draft. Not an approved legal form or signed act.
const str=x=>String(x??"").slice(0,500);
export const escapeActHtml=value=>str(value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
export function buildChecklistActDraft(row){
 const payload=row?.payload||{},general=payload.state?.general||{},stats=payload.stats||{};
 const locomotive=[general.type||row?.equipment_type||"",general.number?"№"+general.number:""].filter(Boolean).join(" ");
 const rows=[
  ["Электровоз",locomotive],["Дата осмотра",general.date],["Депо",general.depot],
  ["Место осмотра",general.place],["Пробег",general.mileage],
  ["Заполнение",stats.completionPercent===undefined?"Нет данных":stats.completionPercent+"%"],
  ["Несоответствия",stats.deviations??"Нет данных"]
 ];
 const body=rows.map(([k,v])=>"<tr><th>"+escapeActHtml(k)+"</th><td>"+escapeActHtml(v||"—")+"</td></tr>").join("");
 return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Черновик акта осмотра</title>'+
 '<style>body{font:15px/1.5 Arial,sans-serif;max-width:780px;margin:36px auto;padding:0 20px;color:#172b40}'+
 'h1{font-size:23px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbc6d0;padding:9px;text-align:left}th{width:37%;background:#f4f6f9}'+
 '.warning{padding:10px;border:2px solid #c47825;margin:18px 0}footer{margin-top:40px;color:#555}@media print{body{margin:0}.warning{font-weight:bold}}</style></head><body>'+
 '<h1>Предварительные сведения для акта осмотра</h1>'+
 '<div class="warning">ЧЕРНОВИК. Не является утверждённой формой акта или подписанным документом.</div>'+
 '<table>'+body+'</table><footer>Данные получены из сохранённого чек-листа. Окончательный акт оформляется по утверждённому шаблону и подлежит подписанию.</footer></body></html>';
}
export function getActLifecycle({preparedAt,uploadedAct,declaredSigned=false}={}){
 if(uploadedAct?.id&&uploadedAct?.uploaded_at)return{
  status:declaredSigned?"Копия с отметкой о подписи загружена":"Файл акта загружен",
  detail:declaredSigned?"Подпись заявлена сотрудником, но не проверена.":"Наличие подписи не проверено.",
  stage:"uploaded"
 };
 if(preparedAt)return{status:"Акт подготовлен",detail:"Ожидается оформление и загрузка подписанной копии.",stage:"prepared"};
 return{status:"Акт не оформлен",detail:"Можно открыть черновик для проверки данных.",stage:"not_prepared"};
}
