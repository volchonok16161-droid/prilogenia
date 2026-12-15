import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { listNoticeSigners,buildTayraNotice } from "../prototype/tayra-notice-template.js";
import { noticeReadiness } from "../prototype/tayra-notice-ui.js";

test("signer list stays backed by Excel and Marchenko is the default fallback",()=>{
 const signers=listNoticeSigners(null);
 assert.equal(signers[0].name,"В.В. Марченко");
 const sheets={"Подписанты уведомлений":[
  ["Код","ФИО подписанта","Должность","Организация","Статус"],
  ["marchenko","В.В. Марченко","Начальник службы","НЭВЗ","Активен"],
  ["other","И.И. Иванов","Инженер","НЭВЗ","Активен"]
 ]};
 const selected=listNoticeSigners(sheets);
 assert.equal(selected.length,2);
 const notice=buildTayraNotice({cases:[{manufacturer:"ООО НЭМЗ «Тайра»",shaft:"Нет",section:"Секция №1",block:"U 1"}],signer:selected[1]});
 assert.match(notice.html,/И\.И\. Иванов/);
 assert.match(notice.html,/Инженер/);
});

test("in-app modal provides a real surname dropdown, live preview and no popup windows",async()=>{
 const source=await readFile(new URL("../prototype/tayra-notice-ui.js",import.meta.url),"utf8");
 assert.match(source,/id="tmhTayraSignerSelect"/);
 assert.match(source,/select\.onchange=refresh/);
 assert.match(source,/option\.textContent=signer\.name/);
 assert.match(source,/preview\.srcdoc=lastDocument/);
 assert.match(source,/printWindow\.print\(\)/);
 assert.match(source,/id="tmhTayraDownload"/);
 assert.match(source,/id="tmhTayraCancel"/);
 assert.doesNotMatch(source,/window\.prompt\(/);
 assert.doesNotMatch(source,/window\.open\(/);
 assert.doesNotMatch(source,/document\.write\(/);
 assert.match(source,/const formatDate=\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\//);
});
test("conditional card is still hidden without Tayra leak and disabled until complete",()=>{
 const cases=[{manufacturer:"ООО НЭМЗ «Тайра»",shaft:"Нет",seal:"Да"}];
 assert.equal(noticeReadiness(cases,{percent:60}).enabled,false);
 assert.equal(noticeReadiness(cases,{percent:100}).enabled,true);
 assert.equal(noticeReadiness([{...cases[0],manufacturer:"ЗАО «МЫС»"}],{percent:100}).visible,false);
});
