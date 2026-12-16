import test from "node:test";
import assert from "node:assert/strict";
import { buildTayraNotice, listNoticeSigners } from "../prototype/tayra-notice-template.js";

const general={type:"3ЭС5К",number:"1 681",date:"20.11.2026",place:"СЛД-11 БОГОТОЛ-СИБ",mileage:111086};
const defects=[{manufacturer:"ООО НЭМЗ «Тайра»",shaft:"Нет",seal:"Да",section:"Секция №2",block:"U1"}];

test("official 3920 notice structure is retained with actual fixed sender, recipients, paragraphs and signature",()=>{
 const doc=buildTayraNotice({general,cases:defects,commissioningDate:"11.05.2026",signer:listNoticeSigners(null)[0]});
 const text=doc.html;
 const ordered=["ООО «ПК «НЭВЗ»","ООГО-290","Уведомление №","Отправитель:","Получатели:","Сообщаю Вам, что","Согласно договору поставки 1/2022 от 21.12.2021","По итогам анализа причин выявленного несоответствия","При отсутствии ответа данная неисправность","class=\"signature\"","СОГО,","П.С. Зражевский"];
 let previous=-1;for(const term of ordered){const at=text.indexOf(term,previous+1);assert.ok(at>previous,term);previous=at}
 assert.match(text,/@page\{size:A4 portrait/);
 assert.match(text,/Начальник службы обеспечения гарантийных обязательств/);
 assert.match(text,/В\.В\. Марченко/);
 assert.match(text,/s\.vedyaev@tmholding\.ru/);
 assert.doesNotMatch(text,/<ol>|<li>/);
 assert.doesNotMatch(text,/class="brand"|ТМХ · НЭВЗ/);
 assert.match(text,/Проект уведомления/);
 assert.match(text,/content:"ПРОЕКТ"/);
});
test("dynamic defects are embedded in the notice's first prose paragraph, without unsupported consequences",()=>{
 const doc=buildTayraNotice({general,cases:defects,commissioningDate:"11.05.2026"});
 assert.match(doc.html,/в сутках 20\.11\.2026 года/);
 assert.match(doc.html,/на электровозе 3ЭС5К № 1 681/);
 assert.match(doc.html,/с датой ввода в эксплуатацию 11\.05\.2026/);
 assert.match(doc.html,/выявлены следы течи воды в месте сочленения вала электродвигателя с улиткой БЦВ \(Секция №2, U1\)/);
 assert.doesNotMatch(doc.html,/попаданием влаги на электрическую часть/);
 assert.doesNotMatch(doc.html,/ВИП-4000-2М/);
});
test("multiple leaks retain section/block detail without changing one-page reference structure",()=>{
 const doc=buildTayraNotice({general,cases:[...defects,{...defects[0],seal:"Нет",shaft:"Да",section:"Секция №3",block:"U2"}]});
 assert.equal(doc.defects,2);
 assert.match(doc.html,/Секция №2, U1/);
 assert.match(doc.html,/Секция №3, U2/);
 assert.doesNotMatch(doc.html,/<ol>|<li>/);
});
