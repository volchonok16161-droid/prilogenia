import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildChecklistActDraft, getActLifecycle } from "../prototype/checklist-act-draft.js";

test("draft prints owner checklist data but is explicitly not approved or signed",()=>{
 const html=buildChecklistActDraft({equipment_type:"2ЭС5К",payload:{
  state:{general:{type:"2ЭС5К",number:"789",depot:"ТЧЭ <Тест>",date:"2026-11-28"}},
  stats:{completionPercent:85,deviations:2}
 }});
 assert.match(html,/ЧЕРНОВИК/);
 assert.match(html,/2ЭС5К/);
 assert.match(html,/85%/);
 assert.match(html,/ТЧЭ &lt;Тест&gt;/);
 assert.doesNotMatch(html,/<Тест>/);
 assert.doesNotMatch(html,/Подписано сотрудником/);
});
test("act preparation, cloud upload and verified signature remain distinct",()=>{
 assert.equal(getActLifecycle({}).stage,"not_prepared");
 assert.equal(getActLifecycle({preparedAt:"2026-11-28T15:00:00Z"}).stage,"prepared");
 const uploaded=getActLifecycle({uploadedAct:{id:"abc",uploaded_at:"2026-11-28T16:00:00Z"}});
 assert.equal(uploaded.stage,"uploaded");
 assert.match(uploaded.detail,/не проверено/);
 assert.match(getActLifecycle({uploadedAct:{id:"abc",uploaded_at:"2026-11-28T16:00:00Z"},declaredSigned:true}).detail,/не проверена/);
});
test("details offer draft action without changing signed-file upload behavior",async()=>{
 const page=await readFile(new URL("../prototype/checklist-details.html",import.meta.url),"utf8");
 assert.match(page,/id="draftAct"/);
 assert.match(page,/buildChecklistActDraft\(current\)/);
 assert.match(page,/uploadChecklistAct\(api,/);
 assert.match(page,/getChecklistActLink\(api,/);
});
