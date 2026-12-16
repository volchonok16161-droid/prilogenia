import test from "node:test";
import assert from "node:assert/strict";
import { buildTayraWordDocx,buildTayraWordXml } from "../prototype/tayra-notice-word.js";
import { buildTayraNotice } from "../prototype/tayra-notice-template-v189.js";
import { readFile } from "node:fs/promises";

const data={general:{type:"3ЭС5К",number:"1 681",date:"20.11.2026",place:"СЛД-11 БОГОТОЛ-СИБ",mileage:111086},commissioningDate:"11.05.2026",
 cases:[{manufacturer:"ООО НЭМЗ «Тайра»",shaft:"Нет",seal:"Да",section:"Секция №2",block:"U1"}],
 signer:{name:"В.В. Марченко",title:"Начальник службы обеспечения гарантийных обязательств"}};
test("uses exactly the text and data prepared by the existing notice workflow",()=>{
 const notice=buildTayraNotice(data);
 const xml=buildTayraWordXml(notice.fields);
 for(const snippet of ["ООГО-290","Уведомление №","Отправитель:","Получатели:","3ЭС5К","1 681","СЛД-11 БОГОТОЛ-СИБ",
 "11.05.2026","111086","Секция №2, U1","В.В. Марченко","СОГО,","П.С. Зражевский"])
 assert.ok(xml.includes(snippet),snippet);
 assert.ok(xml.includes('w:firstLine="709"'));
 assert.ok(xml.includes('w:pgMar w:top="1134" w:bottom="425" w:left="1701" w:right="425"'));
 assert.ok(!xml.includes('ВИП-4000-2М'));
 assert.ok(!xml.includes('ТМХ · НЭВЗ'));
});
test("generated Word is a standard DOCX ZIP with all necessary OOXML entries",async()=>{
 const blob=buildTayraWordDocx(buildTayraNotice(data).fields);
 assert.equal(blob.type,"application/vnd.openxmlformats-officedocument.wordprocessingml.document");
 const bytes=new Uint8Array(await blob.arrayBuffer());
 const decoder=new TextDecoder();
 assert.equal(decoder.decode(bytes.subarray(0,4)),"PK\x03\x04");
 assert.ok(decoder.decode(bytes).includes("[Content_Types].xml"));
 assert.ok(decoder.decode(bytes).includes("word/document.xml"));
 assert.ok(decoder.decode(bytes).includes("_rels/.rels"));
 assert.ok(bytes.length>2500);
});
test("dialog exports actual Word, does not rely on popup or HTML downloads",async()=>{
 const js=await readFile(new URL("../prototype/tayra-notice-ui-v189.js",import.meta.url),"utf8");
 assert.match(js,/buildTayraWordDocx\(lastFields\)/);
 assert.match(js,/a\.download="Уведомление_БЦВ_ТАЙРА_проект\.docx"/);
 assert.match(js,/lastFields=rendered\.fields/);
 assert.doesNotMatch(js,/Уведомление_БЦВ_ТАЙРА_проект\.html/);
});
