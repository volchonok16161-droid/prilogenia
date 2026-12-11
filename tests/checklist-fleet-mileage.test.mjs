import test from "node:test";
import assert from "node:assert/strict";
import {createFleetMileage, stampMileageSnapshot,mileageKey,parseMileage} from "../prototype/checklist-fleet-mileage.js";

test("completed inspection raises the offline floor; incomplete inspection does not",async()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 const config={storage,getClient:async()=>null,isOnline:()=>false};
 const owner="owner";let fleet=createFleetMileage(config);
 const snap={general:{type:"2ЭС5К",number:"0820",mileage:"401000"},values:{__tmh_locomotive_act:{act_photo:"data:image/jpeg;base64,abc"}},__tmhWorkflow:{act:{preparedAt:"x"},systemAct:{status:"none"}}};
 const stats={percent:100,totalFields:20,filledTotal:20,systemActValid:true};
 stampMileageSnapshot(snap,stats);
 assert.equal(snap.__tmhMileageV1.complete,true);
 assert.equal(snap.__tmhMileageV1.key,"2ЭС5К|820");
 fleet.remember(owner,snap,{saved:true,instanceId:"a"});
 assert.equal(fleet.minimum(owner,"2ЭС5К","820",400000),401000);
 fleet=createFleetMileage(config);
 assert.equal(fleet.minimum(owner,"2ЭС5К","820",400000),401000);
 const next=structuredClone(snap);next.general.mileage="415000";
 stampMileageSnapshot(next,{...stats,percent:99});fleet.remember(owner,next,{saved:true,instanceId:"b"});
 assert.equal(fleet.minimum(owner,"2ЭС5К","820",400000),401000);
 stampMileageSnapshot(next,stats);fleet.remember(owner,next,{saved:true,instanceId:"b"});
 assert.equal(fleet.minimum(owner,"2ЭС5К","820",400000),415000);
 assert.equal(fleet.minimum("other","2ЭС5К","820",400000),400000);
 assert.equal(mileageKey("2ЭС5K","0820"),"2ЭС5К|820");
 assert.equal(parseMileage("401000abc"),null);
});

test("successful server refresh replaces cache and releases acknowledged pending value",async()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 let rows=[{series:"2ЭС5К",locomotive_number:"820",minimum_km:415000}];
 const query={select(){return this},order(){return this},range(){return this},abortSignal(){return this},then(resolve){resolve({data:rows,error:null})}};
 const fleet=createFleetMileage({storage,getClient:async()=>({from:()=>query}),isOnline:()=>true});
 const owner="owner";
 await fleet.refresh(owner,{force:true});
 assert.equal(fleet.minimum(owner,"2ЭС5К","820",401000),415000);
 rows=[{series:"2ЭС5К",locomotive_number:"820",minimum_km:405000}];
 await fleet.refresh(owner,{force:true});
 assert.equal(fleet.minimum(owner,"2ЭС5К","820",401000),405000);
 assert.equal(fleet.minimum(owner,"2ЭС5К","820",410000),410000);
});
