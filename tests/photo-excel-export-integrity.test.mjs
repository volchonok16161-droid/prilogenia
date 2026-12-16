import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createPhotoArchive } from "../prototype/checklist-photo-archive.js";

function fakeWorkbook() {
  const sheets=[];
  const book={
    images:[],
    addWorksheet(name) {
      const sheet={name,columns:[],rows:[],images:[],
        getRow(n){return this.rows[n-1]||(this.rows[n-1]={});},
        addRow(value){const row={number:this.rows.length+1,values:value};this.rows.push(row);return row;},
        addImage(id,location){this.images.push({id,location});},
        getImages(){return this.images;}
      };
      sheets.push(sheet);return sheet;
    },
    addImage(image){this.images.push(image);return this.images.length;},
    getWorksheet(name){return sheets.find(sheet=>sheet.name===name)||null;},
  };
  return book;
}
const img=(type="jpeg")=>"data:image/"+type+";base64,"+"AQID".repeat(12);

test("Excel's full photo archive retains images beyond operation number 30",async()=>{
 const values={"section1":{f1_photo:img(),f35_photo:img("png"),f75_photo:img()},"section2":{f2_photo:img()}};
 const wb=fakeWorkbook();
 const count=await createPhotoArchive(wb,values);
 assert.equal(count,4);
 assert.equal(wb.getWorksheet("Все фото").getImages().length,4);
 assert.equal(wb.getWorksheet("Все фото").rows.length,5);
 assert.equal(wb.images.length,4);
 assert.deepEqual(wb.images.map(x=>x.extension),["jpeg","png","jpeg","jpeg"]);
});

test("hidden operation photos stay in saved state but are excluded from the operational Excel archive",async()=>{
 const values={"vb8|section1":{f1_photo:img(),f2_photo:img()}};
 const hiddenEquipment=[{id:"vb8",title:"ВБ-8",fields:[{key:"f1",label:"Видимая операция"}]}];
 const hiddenBook=fakeWorkbook();
 assert.equal(await createPhotoArchive(hiddenBook,values,hiddenEquipment),1);
 assert.equal(hiddenBook.getWorksheet("Все фото").getImages().length,1);
 assert.equal(values["vb8|section1"].f2_photo, img());
 const restoredEquipment=[{id:"vb8",title:"ВБ-8",fields:[{key:"f1",label:"Видимая операция"},{key:"f2",label:"Снова включённая операция"}]}];
 const restoredBook=fakeWorkbook();
 assert.equal(await createPhotoArchive(restoredBook,values,restoredEquipment),2);
 assert.equal(restoredBook.getWorksheet("Все фото").getImages().length,2);
});

test("photo archive refuses damaged or unsupported images, never silently skips",async()=>{
 const wb=fakeWorkbook();
 await assert.rejects(createPhotoArchive(wb,{inst:{f1_photo:"data:image/jpeg;base64,abc"}}),/Экспорт отменён|не полностью/);
 assert.equal(wb.images.length,0);
 await assert.rejects(createPhotoArchive(fakeWorkbook(),{inst:{f1_photo:"data:image/gif;base64,"+"AQID".repeat(12)}}),/Экспорт отменён/);
});

test("the archive supports cloud-restored WebP photos",async()=>{
 const originalImage=globalThis.Image,originalDoc=globalThis.document;
 try{
  globalThis.Image=class{
   naturalWidth=800;naturalHeight=600;
   set src(value){queueMicrotask(()=>this.onload());}
  };
  globalThis.document={createElement(type){
   assert.equal(type,"canvas");
   return {getContext(){return {fillRect(){},drawImage(){},set fillStyle(v){}}},toDataURL(){return img("jpeg")}};
  }};
  const wb=fakeWorkbook();
  assert.equal(await createPhotoArchive(wb,{inst:{f1_photo:img("webp")}}),1);
  assert.equal(wb.images[0].extension,"jpeg");
 }finally{
  if(originalImage===undefined)delete globalThis.Image;else globalThis.Image=originalImage;
  if(originalDoc===undefined)delete globalThis.document;else globalThis.document=originalDoc;
 }
});

test("test runtime guards photo recovery and pending compression across every checklist mode",async()=>{
 const runtime=await readFile(new URL("../prototype/checklist-runtime-v191.js",import.meta.url),"utf8");
 assert.match(runtime,/__psEnsureCloudReady\(\)/);
 assert.match(runtime,/__tmhPhotoPending/);
 assert.match(runtime,/PHOTO_ARCHIVE_RUNTIME/);
 assert.match(runtime,/__tmhCreatePhotoArchive/);
 assert.match(runtime,/await __tmhCreatePhotoArchive/);
 for(const name of ["complex","bi","tt","hydro"]){
  const source=await readFile(new URL("../prototype/embedded/"+name+".js",import.meta.url),"utf8");
  assert.match(source,/async function exportWithPhotos\(\)/);
  assert.match(source,/function updatePhotoRequirementForField\(/);
  assert.match(source,/writeBuffer\(\)/);
 }
});
