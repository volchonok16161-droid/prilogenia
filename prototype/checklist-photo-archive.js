// Shared lossless photo archive for the worker Excel export.
// This function is also embedded as source into the standalone legacy checklists.
export function createPhotoArchive(workbook, values) {
  const photos=[];
  for(const [instance, fields] of Object.entries(values||{})){
    if(!fields||typeof fields!=="object")continue;
    for(const [field, data] of Object.entries(fields)){
      if(!field.endsWith("_photo")||!data)continue;
      if(typeof data!=="string")throw new Error("Фото "+instance+" / "+field+" не является изображением");
      const match=/^data:image\/(jpeg|jpg|png);base64,([A-Za-z0-9+/]+={0,2})$/i.exec(data);
      if(!match)throw new Error("Фото "+instance+" / "+field+" повреждено или имеет неподдерживаемый формат. Экспорт отменён.");
      const base64=match[2];
      if(base64.length<32||base64.length%4!==0)throw new Error("Фото "+instance+" / "+field+" не полностью загружено. Экспорт отменён.");
      photos.push({instance,field,base64,extension:match[1].toLowerCase()==="png"?"png":"jpeg"});
    }
  }
  const sheet=workbook.addWorksheet("Все фото");
  sheet.columns=[
    {header:"№",key:"index",width:9},
    {header:"Позиция / экземпляр",key:"instance",width:39},
    {header:"Операция / поле",key:"field",width:32},
    {header:"Фотография",key:"photo",width:25}
  ];
  sheet.getRow(1).font={bold:true};
  let written=0;
  for(const photo of photos){
    const row=sheet.addRow({index:written+1,instance:photo.instance,field:photo.field,photo:""});
    const imageId=workbook.addImage({base64:photo.base64,extension:photo.extension});
    sheet.addImage(imageId,{tl:{col:3.1,row:row.number-1+0.07},ext:{width:125,height:100}});
    row.height=82;
    written++;
  }
  if(written!==photos.length)throw new Error("В Excel перенесено не всё: "+written+" из "+photos.length+" фотографий");
  if(typeof sheet.getImages==="function"&&sheet.getImages().length!==written){
    throw new Error("Excel не сохранил все изображения на листе «Все фото»");
  }
  const summary=workbook.getWorksheet("Сводная");
  if(summary){summary.addRow([]);summary.addRow(["Фотографий в листе «Все фото»",written]);}
  return written;
}
export const PHOTO_ARCHIVE_RUNTIME=createPhotoArchive.toString().replace("function createPhotoArchive","function __tmhCreatePhotoArchive");
