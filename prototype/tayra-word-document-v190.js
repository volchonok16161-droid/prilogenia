// Builds a genuine editable DOCX from the approved Word template uploaded once.
// The template is derived from the exact user-provided notification No.3920.
// All original Word media, tables, styles, margins and highlights are kept intact.
const STORAGE_KEY="tmh_tayra_word_template_v1";
const FIELDS=["REG_NO","REG_DATE","OBS_DATE","PLACE","LOCO_TYPE","LOCO_NUMBER","COMMISSIONED","MILEAGE","DEFECTS","SIGNER_TITLE","SIGNER_NAME"];
export function wordNoticeReplacements({general={},cases=[],commissioningDate="",signer={},registrationNumber="",registrationDate=""}={}){
 const matched=(Array.isArray(cases)?cases:[]).filter(x=>x&&x.manufacturer==="ООО НЭМЗ «Тайра»"&&(x.seal==="Нет"||x.shaft==="Нет"));
 const defects=[];
 for(const item of matched){
  const block=String(item.block||"").trim();
  const section=String(item.section||"").trim();
  const loc=[block?"блока сх. "+block:"",section?"на "+section.toLowerCase().replace(/^секция(?=\s|$)/,"секции"):""].filter(Boolean).join(" ");
  if(item.seal==="Нет")defects.push("выявлены следы течи воды по уплотнениям корпуса БЦВ "+loc);
  if(item.shaft==="Нет")defects.push("выявлены следы течи воды в месте сочленения вала электродвигателя с улиткой БЦВ "+loc);
 }
 const date=String(general.date||"").trim();
 const cleanDate=/^\d{4}-\d{2}-\d{2}$/.test(date)?date.slice(8)+"."+date.slice(5,7)+"."+date.slice(0,4):date;
 const values={
  REG_NO:registrationNumber||"________",
  REG_DATE:registrationDate||"__.__.____",
  OBS_DATE:cleanDate||"[дата осмотра]",
  PLACE:String(general.place||general.depot||"").trim()||"[место осмотра]",
  LOCO_TYPE:String(general.type||"").trim()||"[серия]",
  LOCO_NUMBER:String(general.number||"").trim()||"[номер]",
  COMMISSIONED:commissioningDate||"[дата ввода]",
  MILEAGE:String(general.mileage??"").trim()||"[пробег]",
  DEFECTS:defects.join("; ")||"[описание выявленного несоответствия]",
  SIGNER_TITLE:signer.title||"[должность подписанта]",
  SIGNER_NAME:signer.name||"[ФИО подписанта]"
 };
 return {values,defects,caseCount:matched.length};
}
function escapeXml(s){return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");}
export async function makeTayraDocx(templateBytes,data,JSZipCtor){
 if(typeof JSZipCtor!=="function")throw new Error("Модуль Word не загружен");
 const zip=await JSZipCtor.loadAsync(templateBytes);
 const path="word/document.xml",entry=zip.file(path);
 if(!entry)throw new Error("Выбранный файл не содержит документ Word");
 let xml=await entry.async("string");
 // Reject unrelated documents instead of corrupting their contents.
 for(const field of FIELDS)if(!xml.includes("{{"+field+"}}"))throw new Error("Этот шаблон не подходит: отсутствует поле "+field);
 const {values,defects,caseCount}=wordNoticeReplacements(data);
 if(!defects.length)throw new Error("По БЦВ «ТАЙРА» нет выявленных течей");
 for(const [field,value] of Object.entries(values)){
  xml=xml.split("{{"+field+"}}").join(escapeXml(value));
 }
 zip.file(path,xml);
 const bytes=await zip.generateAsync({type:"blob",compression:"DEFLATE",compressionOptions:{level:6}});
 return {blob:bytes,caseCount,defects:defects.length};
}
export function templateBase64ToBytes(value){
 const decoded=atob(value),out=new Uint8Array(decoded.length);
 for(let i=0;i<decoded.length;i++)out[i]=decoded.charCodeAt(i);
 return out;
}
export function bytesToTemplateBase64(bytes){
 const arr=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 let text="";
 for(let i=0;i<arr.length;i+=8192)text+=String.fromCharCode(...arr.subarray(i,i+8192));
 return btoa(text);
}
export function savedTayraTemplate(){
 try{const x=localStorage.getItem(STORAGE_KEY);return x?templateBase64ToBytes(x):null;}
 catch{return null}
}
export function saveTayraTemplate(bytes){
 const encoded=bytesToTemplateBase64(bytes);
 localStorage.setItem(STORAGE_KEY,encoded);
}
export async function ensureLocalJSZip(){
 if(typeof window.JSZip==="function")return window.JSZip;
 return new Promise((resolve,reject)=>{
  const script=document.createElement("script");
  script.src=new URL("prototype/vendor/jszip.min.js",document.baseURI).href;
  script.onload=()=>window.JSZip?resolve(window.JSZip):reject(new Error("JSZip не инициализировался"));
  script.onerror=()=>reject(new Error("Не удалось загрузить локальную библиотеку Word"));
  document.head.appendChild(script);
 });
}
