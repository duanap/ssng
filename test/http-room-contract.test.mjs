import test from "node:test";
import assert from "node:assert/strict";
import {Rooms} from "../src/rooms.mjs";
import {createApp} from "../src/server.mjs";
async function start(t){
 const app=createApp({rooms:new Rooms()});
 await new Promise((resolve,reject)=>{app.once("error",reject);app.listen(0,"127.0.0.1",resolve);});
 t.after(()=>new Promise(resolve=>app.close(resolve)));
 return "http://127.0.0.1:"+app.address().port;
}
async function post(base,path,body,token,extra={}){
 const headers={"Content-Type":"application/json",...extra};if(token)headers.Authorization="Bearer "+token;
 const r=await fetch(base+path,{method:"POST",headers,body:JSON.stringify(body)});return {status:r.status,headers:r.headers,data:await r.json()};
}
test("room creation, joining, bearer isolation, host authority and closed release gate work over native HTTP",async t=>{
 const base=await start(t),created=await post(base,"/api/create",{name:"Host"});
 assert.equal(created.status,201);assert.equal(created.headers.get("cache-control"),"no-store");
 const host=created.data,joined=await post(base,"/api/join",{code:host.state.code,name:"Guest"});
 assert.equal(joined.status,201);assert.notEqual(joined.data.token,host.token);
 const hostState=await fetch(base+"/api/state",{headers:{Authorization:"Bearer "+host.token}}),hostView=await hostState.json();
 assert.equal(hostState.status,200);assert.equal(hostView.code,host.state.code);assert.equal(hostView.self.id,host.state.self.id);
 const guestState=await fetch(base+"/api/state",{headers:{Authorization:"Bearer "+joined.data.token}}),guestView=await guestState.json();
 assert.equal(guestState.status,200);assert.equal(guestView.self.id,joined.data.state.self.id);assert.notEqual(guestView.self.id,hostView.self.id);
 const unauth=await fetch(base+"/api/state");assert.equal(unauth.status,401);
 const denied=await fetch(base+"/api/state",{headers:{Authorization:"Bearer "+host.token,Origin:"https://attacker.invalid"}});assert.equal(denied.status,403);
 const guestStart=await post(base,"/api/command",{type:"START"},joined.data.token);assert.equal(guestStart.status,403);assert.deepEqual(guestStart.data,{error:"HOST_ONLY"});
 const hostStart=await post(base,"/api/command",{type:"START"},host.token);assert.equal(hostStart.status,409);assert.deepEqual(hostStart.data,{error:"REPLICA_NOT_VERIFIED"});
});
test("room codes are not bearer credentials and tokens stay bound to their own room",async t=>{
 const base=await start(t),a=await post(base,"/api/create",{name:"A"}),b=await post(base,"/api/create",{name:"B"});
 const byCode=await fetch(base+"/api/state?code="+a.data.state.code);assert.equal(byCode.status,401);
 const state=await fetch(base+"/api/state",{headers:{Authorization:"Bearer "+a.data.token}}),view=await state.json();
 assert.equal(view.code,a.data.state.code);assert.notEqual(view.code,b.data.state.code);
});
