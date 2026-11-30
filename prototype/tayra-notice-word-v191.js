// Word 2007+ (.docx) generator for the user's original one-page
// № 3920 notice. No external libraries or network calls required.
// The source document's heading, recipients, wording, signature and page
// margins are reproduced; only checklist-dependent fields are substituted.
const escapeXml=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
function run(value){return '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">'+escapeXml(value)+'</w:t></w:r>';}
function paragraph(value,{indent=false,align="left",after=0}={}){
 const jc=align==="justify"?"both":align;
 const pr='<w:pPr><w:jc w:val="'+jc+'"/><w:spacing w:before="0" w:after="'+after+'" w:line="240" w:lineRule="auto"/>'+(indent?'<w:ind w:firstLine="709"/>':'')+'</w:pPr>';
 return '<w:p>'+pr+run(value)+'</w:p>';
}
function blank(){return '<w:p><w:pPr><w:spacing w:after="80"/></w:pPr></w:p>';}
function cell(value,width){return '<w:tc><w:tcPr><w:tcW w:w="'+width+'" w:type="dxa"/></w:tcPr>'+paragraph(value)+'</w:tc>';}
function headerTable(){
 let rows=[["","ООО «ПК «НЭВЗ»"],["","ООГО-290"],["","Тел.: +7 863 529 20 53"],["","Email: OGSE@nevz.com"]];
 return '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders></w:tblPr>'+
 '<w:tblGrid><w:gridCol w:w="4900"/><w:gridCol w:w="4750"/></w:tblGrid>'+
 rows.map(row=>'<w:tr>'+cell(row[0],4900)+cell(row[1],4750)+'</w:tr>').join('')+'</w:tbl>';
}
function signatureTable(title,name){
 return '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders></w:tblPr>'+
 '<w:tblGrid><w:gridCol w:w="7350"/><w:gridCol w:w="2300"/></w:tblGrid>'+
 '<w:tr>'+cell(title,7350)+cell(name,2300)+'</w:tr></w:tbl>';
}
export function buildTayraWordXml(fields={}){
 const data=fields;
 const number=data.registrationNumber||"________";
 const noticeDate=data.registrationDate||"__.__.____";
 const observed=data.observed||"[дата осмотра]";
 const place=data.site||"[место осмотра]";
 const series=data.series||"[серия]";
 const locomotive=data.number||"[номер]";
 const commissioning=data.commissioningDate||"[дата ввода]";
 const mileage=data.mileage||"[пробег]";
 const defect=data.defectText||"[описание выявленного несоответствия]";
 const signerName=data.signerName||"[ФИО подписанта]";
 const signerTitle=data.signerTitle||"[должность подписанта]";
 const first='Сообщаю Вам, что в сутках '+observed+' года при проведении планового вида обслуживания в '+place+
  ' на электровозе '+series+' № '+locomotive+' с датой ввода в эксплуатацию '+commissioning+
  ' и пробегом на момент осмотра '+mileage+' км., '+defect+'.';
 const second='Согласно договору поставки 1/2022 от 21.12.2021, прошу командировать в '+place+
 ' вашего представителя для решения рекламационного вопроса, принятия мер проведения ремонта, замены неисправного оборудования, или подтвердите отгрузку в депо кондиционного оборудования с правом рассмотрения случая в одностороннем порядке. Ваше решение прошу сообщить во все адреса в суточный срок.';
 const third='По итогам анализа причин выявленного несоответствия, прошу Вас направить в адрес ООО «ПК «НЭВЗ» техническое заключение о причинах выхода из строя данного оборудования, и мероприятия, направленные на исключение вышеуказанной неисправности в дальнейшем.';
 const fourth='При отсутствии ответа данная неисправность будет рассмотрена в одностороннем порядке, ООО «ПК «НЭВЗ» произведёт ремонт либо замену оборудования с последующим предъявлением затрат в ваш адрес.';
 const body=[
 headerTable(),blank(),
 paragraph('Уведомление № '+number+' от '+noticeDate),
 paragraph('Отправитель:'),
 paragraph('ООО «ПК «НЭВЗ»'),
 paragraph('Получатели:'),
 paragraph('АО "Торговый дом ТМХ" td.tmh@tmholding.ru;'),
 paragraph('ООО НЭМЗ "ТАЙРА" mail@tayra.ru;'),
 paragraph('АО «ТМХ-Локомотивы» (s.vedyaev@tmholding.ru)'),
 blank(),
 paragraph(first,{indent:true,align:"justify",after:100}),
 paragraph(second,{indent:true,align:"justify",after:100}),
 paragraph(third,{indent:true,align:"justify",after:100}),
 paragraph(fourth,{indent:true,align:"justify"}),
 blank(),blank(),
 signatureTable(signerTitle,signerName),
 blank(),blank(),
 paragraph('СОГО,'),
 paragraph('8 (86352) 9-20-53'),
 paragraph('П.С. Зражевский')
 ].join('');
 // Page geometry mirrors the original old-format Word file: A4, top 2 cm,
 // bottom .75 cm, left 3 cm, right .75 cm.
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
 '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'+
 '<w:body>'+body+'<w:sectPr><w:pgSz w:w="11907" w:h="16840"/>'+
 '<w:pgMar w:top="1134" w:bottom="425" w:left="1701" w:right="425" w:header="708" w:footer="708"/>'+
 '</w:sectPr></w:body></w:document>';
}
// A minimal ZIP writer using uncompressed members: DOCX works in Chrome,
// Android and offline without popups, CDN dependencies or CompressionStream.
const enc=new TextEncoder();
const u16=(a,o,n)=>{a[o]=n&255;a[o+1]=(n>>>8)&255};
const u32=(a,o,n)=>{u16(a,o,n);u16(a,o+2,n>>>16)};
function checksum(bytes){let crc=-1;for(let i=0;i<bytes.length;i++){crc^=bytes[i];for(let j=0;j<8;j++)crc=(crc>>>1)^(-(crc&1)&0xedb88320)}return (crc^-1)>>>0;}
export function zipDocx(members){
 const pieces=[],central=[];let offset=0;
 for(const [name,body] of members){
  const filename=enc.encode(name),data=body instanceof Uint8Array?body:enc.encode(body);
  const crc=checksum(data),local=new Uint8Array(30+filename.length);
  u32(local,0,0x04034b50);u16(local,4,20);u16(local,6,0x0800);
  u32(local,14,crc);u32(local,18,data.length);u32(local,22,data.length);
  u16(local,26,filename.length);local.set(filename,30);
  pieces.push(local,data);
  const directory=new Uint8Array(46+filename.length);
  u32(directory,0,0x02014b50);u16(directory,4,20);u16(directory,6,20);
  u16(directory,8,0x0800);u32(directory,16,crc);u32(directory,20,data.length);
  u32(directory,24,data.length);u16(directory,28,filename.length);
  u32(directory,42,offset);directory.set(filename,46);
  central.push(directory);
  offset+=local.length+data.length;
 }
 let size=0;central.forEach(x=>size+=x.length);
 const tail=new Uint8Array(22);u32(tail,0,0x06054b50);u16(tail,8,central.length);u16(tail,10,central.length);u32(tail,12,size);u32(tail,16,offset);
 return new Blob([...pieces,...central,tail],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
}
export function buildTayraWordDocx(fields){
 const types='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
 '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
 '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
 '<Default Extension="xml" ContentType="application/xml"/>'+
 '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'+
 '</Types>';
 const rels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
 '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
 '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'+
 '</Relationships>';
 return zipDocx([["[Content_Types].xml",types],["_rels/.rels",rels],["word/document.xml",buildTayraWordXml(fields)]]);
}

const nsWord="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
function rd16(b,o){return b[o]|(b[o+1]<<8)}
function rd32(b,o){return (b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24))>>>0}
export async function readDocxZip(buffer){
 const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
 let e=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65558);i--)if(rd32(bytes,i)===0x06054b50){e=i;break;}
 if(e<0)throw new Error("Это не файл Word .docx");
 const count=rd16(bytes,e+10),entries=[];
 let p=rd32(bytes,e+16);
 for(let i=0;i<count;i++){
  if(rd32(bytes,p)!==0x02014b50)throw new Error("Некорректный архив Word");
  const method=rd16(bytes,p+10),comp=rd32(bytes,p+20);
  const nameLength=rd16(bytes,p+28),extraLength=rd16(bytes,p+30),commentLength=rd16(bytes,p+32);
  const local=rd32(bytes,p+42),name=new TextDecoder().decode(bytes.slice(p+46,p+46+nameLength));
  if(rd32(bytes,local)!==0x04034b50)throw new Error("Повреждён документ Word");
  const start=local+30+rd16(bytes,local+26)+rd16(bytes,local+28);
  const raw=bytes.slice(start,start+comp);
  let data;
  if(method===0)data=raw;
  else if(method===8){
   if(typeof DecompressionStream!=="function")throw new Error("Браузер не поддерживает чтение исходного Word. Откройте в современной версии Chrome.");
   const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
   data=new Uint8Array(await new Response(stream).arrayBuffer());
  }else throw new Error("Неподдерживаемое сжатие Word");
  entries.push([name,data]);p+=46+nameLength+extraLength+commentLength;
 }
 if(!entries.some(([name])=>name==="word/document.xml"))throw new Error("В файле отсутствует текст Word");
 return entries;
}
function paragraphText(p){return Array.from(p.getElementsByTagNameNS(nsWord,"t")).map(x=>x.textContent).join("")}
function setStyledRun(p,index,value){
 const runs=Array.from(p.childNodes).filter(x=>x.localName==="r");
 const run=runs[index],t=run?.getElementsByTagNameNS(nsWord,"t")[0];
 if(!t)throw new Error("Эталон Word №3920 изменился: не найден фрагмент "+index);
 t.textContent=value;
 t.setAttribute("xml:space","preserve");
 const extra=Array.from(run.getElementsByTagNameNS(nsWord,"t")).slice(1);
 extra.forEach(x=>x.textContent="");
}
function firstParagraph(doc,prefix){
 return Array.from(doc.getElementsByTagNameNS(nsWord,"p")).find(p=>paragraphText(p).trim().startsWith(prefix));
}
export function fillOriginalWordXml(xml,fields={}){
 const doc=new DOMParser().parseFromString(xml,"application/xml");
 if(doc.getElementsByTagName("parsererror").length)throw new Error("Ошибка XML исходного Word");
 const title=firstParagraph(doc,"Уведомление №"),first=firstParagraph(doc,"Сообщаю Вам, что"),
 second=firstParagraph(doc,"Согласно договору поставки"),
 signature=firstParagraph(doc,"В.В. Марченко"),
 role=firstParagraph(doc,"Начальник службы обеспечения");
 if(![title,first,second,signature,role].every(Boolean)
 || !paragraphText(title).includes("3920")
 || !paragraphText(first).includes("СЛД-11 БОГОТОЛ-СИБ"))
  throw new Error("Шаблон отличается от предоставленного эталона № 3920");
 const place=fields.site||"[место осмотра]";
 const headerRun=Array.from(title.childNodes).filter(x=>x.localName==="r");
 if(headerRun.length<2)throw new Error("Некорректная структура заголовка эталона");
 setStyledRun(title,1,"№ "+(fields.registrationNumber||"________")+" от "+(fields.registrationDate||"__.__.____"));
 // Меняем строго текст внутри исходных выделенных сегментов, не перенося
 // оформление на другие абзацы и не уничтожая изображение TMX.
 setStyledRun(first,1,(fields.observed||"[дата осмотра]")+" года");
 setStyledRun(first,3,place+" на электровозе "+(fields.series||"[серия]")+" № "+(fields.number||"[номер]"));
 setStyledRun(first,5,fields.commissioningDate||"[дата ввода]");
 setStyledRun(first,7,(fields.mileage||"[пробег]")+" км.");
 setStyledRun(first,9,(fields.defectText||"[описание неисправности]").replace(/[.!?;\s]+$/,"")+".");
 setStyledRun(first,10,"");
 setStyledRun(first,11,"");
 const t=Array.from(second.getElementsByTagNameNS(nsWord,"t"));
 const depotRun=t.find(x=>x.textContent.includes("СЛД-11 БОГОТОЛ-СИБ"));
 if(!depotRun)throw new Error("Не найдено депо в эталоне");
 depotRun.textContent=depotRun.textContent.replace("СЛД-11 БОГОТОЛ-СИБ",place);
 setStyledRun(signature,0,fields.signerName||"В.В. Марченко");
 setStyledRun(role,0,fields.signerTitle||"Начальник службы обеспечения гарантийных обязательств");
 return new XMLSerializer().serializeToString(doc);
}
export async function fillOriginalWordDocx(buffer,fields){
 const entries=await readDocxZip(buffer);
 const updated=entries.map(([name,data])=>
  name==="word/document.xml"?
   [name,new TextEncoder().encode(fillOriginalWordXml(new TextDecoder().decode(data),fields))]:
   [name,data]);
 return zipDocx(updated);
}
const storageName="tmh-notice-templates",storeName="documents",itemKey="tayra-bcv-original-docx-v3920-2";
async function templateDB(){
 if(!globalThis.indexedDB)throw new Error("Хранилище шаблонов недоступно");
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(storageName,1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(storeName))req.result.createObjectStore(storeName)};
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error||new Error("Не удалось открыть хранилище шаблонов"));
 });
}
export async function saveOriginalWordTemplate(buffer){
 const entries=await readDocxZip(buffer);
 const xml=new TextDecoder().decode(entries.find(x=>x[0]==="word/document.xml")[1]);
 fillOriginalWordXml(xml,{});
 const db=await templateDB();
 try{await new Promise((resolve,reject)=>{const tx=db.transaction(storeName,"readwrite");
  tx.objectStore(storeName).put(buffer,itemKey);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});
 }finally{db.close()}
}
// The supplied official document №3920 is bundled as six small base64 assets.
// Each section is verified against the original before decoding, so a partially
// deployed file cannot result in a corrupted or visually different notice.
const officialTemplatePartCount=6;
const officialTemplateLength=18716;
const officialTemplateHash=1624764708;
let officialTemplatePromise=null;
function officialHash(s){let hash=0;for(let i=0;i<s.length;i++)hash=(Math.imul(hash,33)+s.charCodeAt(i))>>>0;return hash;}
async function embeddedOfficialTemplate(){
 const parts=await Promise.all(Array.from({length:officialTemplatePartCount},async (_,i)=>{
  const path="./tayra-3920-original.part"+String(i+1).padStart(2,"0")+".txt";
  const response=await fetch(new URL(path,import.meta.url),{cache:"no-cache"});
  if(!response.ok)throw new Error("Не загружена часть эталона Word №3920 ("+(i+1)+")");
  return (await response.text()).trim();
 }));
 const text=parts.join("");
 if(text.length!==officialTemplateLength||officialHash(text)!==officialTemplateHash)
  throw new Error("Проверка целостности встроенного шаблона №3920 не пройдена");
 const binary=atob(text),bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 const buffer=bytes.buffer;
 const entries=await readDocxZip(buffer);
 const documentPart=entries.find(x=>x[0]==="word/document.xml");
 fillOriginalWordXml(new TextDecoder().decode(documentPart[1]),{});
 try{await saveOriginalWordTemplate(buffer);}
 catch(error){console.warn("Эталон Word проверен, но локальный кэш недоступен",error);}
 return buffer;
}
export async function loadOriginalWordTemplate(){
 if(officialTemplatePromise)return officialTemplatePromise;
 officialTemplatePromise=(async()=>{
  try{
   const db=await templateDB();
   try{
    const saved=await new Promise((resolve,reject)=>{
     const req=db.transaction(storeName,"readonly").objectStore(storeName).get(itemKey);
     req.onsuccess=()=>resolve(req.result||null);
     req.onerror=()=>reject(req.error);
    });
    if(saved)return saved;
   }finally{db.close();}
  }catch(error){console.warn("Локальный кэш эталона недоступен",error);}
  return embeddedOfficialTemplate();
 })().catch(error=>{officialTemplatePromise=null;throw error;});
 return officialTemplatePromise;
}
