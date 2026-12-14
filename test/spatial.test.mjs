import test from 'node:test';
import {geometry,SpatialState} from '../src/spatial.mjs';
function ok(v){if(!v)throw new Error("assertion failed");}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function throws(fn,message){let passed=false;try{fn();}catch(e){passed=e.message===message;}ok(passed);}
test("continuous collision, diagonal sliding and bounds",()=>{
 const g=geometry({bounds:{minX:0,maxX:20,minZ:0,maxZ:20},walls:[{minX:5,maxX:5.1,minZ:0,maxZ:10}],radius:.5});
 eq(g.move({x:2,z:2},{x:18,z:2}),{x:4.5,z:4});eq(g.move({x:4.5,z:4},{x:4,z:3}),{x:4.5,z:7});eq(g.move({x:2,z:15},{x:99,z:99}),{x:19.5,z:19.5});ok(!g.validPoint({x:5,z:3}));throws(()=>g.move({x:5,z:3},{x:1,z:1}),'INVALID_POSITION');
});
test("segment occlusion and distance projection",()=>{
 const g=geometry({bounds:{minX:0,maxX:20,minZ:0,maxZ:20},walls:[{minX:5,maxX:5.1,minZ:0,maxZ:10}],radius:.3});
 const w=new SpatialState({geometry:g,players:[{id:"a",role:"SECRET",position:{x:2,z:2}},{id:"b",position:{x:7,z:2}},{id:"c",position:{x:3,z:2}}],now:0,policy:{speed:4,inputTtlMs:250,maxCatchupMs:100,maxDistance:20}});
 eq(w.view("a").others.map(p=>p.id),["c"]);ok(!JSON.stringify(w.view("a")).includes("SECRET"));ok(!w.canInteract("a","b",20));ok(w.canInteract("a","c",1));eq(w.view("a",{maxDistance:.5}).others,[]);w.setEnabled("c",false);eq(w.view("a").others,[]);
});
test("server input sequence, normalization, expiry and meeting stop",()=>{
 const g=geometry({bounds:{minX:0,maxX:100,minZ:0,maxZ:100},walls:[],radius:.3});
 const w=new SpatialState({geometry:g,players:[{id:"a",position:{x:10,z:10}}],now:0,policy:{speed:4,inputTtlMs:250,maxCatchupMs:100,maxDistance:20}});
 ok(w.input("a",{seq:1,x:10,z:10,yaw:0},0));ok(!w.input("a",{seq:1,x:0,z:0,yaw:0},0));ok(!w.input("a",{seq:2,x:NaN,z:0,yaw:0},0));w.tick(100);const p=w.position("a");ok(Math.abs(Math.hypot(p.x-10,p.z-10)-.4)<1e-9);w.tick(200);w.tick(300);const q=w.position("a");ok(Math.abs(Math.hypot(q.x-10,q.z-10)-1)<1e-9);w.tick(400);eq(w.position("a"),q);
 ok(w.input("a",{seq:3,x:1,z:0,yaw:0},400));w.tick(500,{active:false});w.tick(600);eq(w.position("a"),q);throws(()=>w.tick(599),"INVALID_TICK");throws(()=>w.input("a",{seq:4,x:1,z:0,yaw:0},601),"ADVANCE_BEFORE_INPUT");
});
test("bounded catch-up, transactional multiplier validation and isolated snapshots",()=>{
 const g=geometry({bounds:{minX:0,maxX:100,minZ:0,maxZ:100},walls:[],radius:.3});
 const w=new SpatialState({geometry:g,players:[{id:"a",position:{x:10,z:10}},{id:"b",position:{x:20,z:20}}],now:0,policy:{speed:4,inputTtlMs:5000,maxCatchupMs:100,maxDistance:20}});
 w.input("a",{seq:1,x:1,z:0,yaw:0},0);w.input("b",{seq:1,x:1,z:0,yaw:0},0);throws(()=>w.tick(1000,{speedFor:id=>id==="b"?99:1}),"INVALID_SPEED_SCALE");eq(w.position("a"),{x:10,z:10});w.tick(1000);eq(w.position("a"),{x:10.4,z:10});const view=w.view("a");view.self.position.x=99;view.others[0].position.x=99;eq(w.position("a"),{x:10.4,z:10});eq(w.position("b"),{x:20.4,z:20});eq(w.view("a",{canObserve:()=>false}).others,[]);
});

test("collision geometry bounds wall count and copies every accepted wall",()=>{
 const spec={bounds:{minX:0,maxX:20,minZ:0,maxZ:20},walls:[{minX:5,maxX:6,minZ:5,maxZ:6}],radius:.5};
 const g=geometry(spec);spec.walls[0].minX=0;
 const descriptor=g.descriptor();descriptor.walls[0].maxX=99;
 eq(g.descriptor().walls,[{minX:5,maxX:6,minZ:5,maxZ:6}]);
 throws(()=>geometry({...spec,walls:Array.from({length:2049},()=>({minX:1,maxX:2,minZ:1,maxZ:2}))}),"INVALID_GEOMETRY");
 throws(()=>geometry({bounds:spec.bounds,walls:[{minX:-1,maxX:2,minZ:1,maxZ:2}],radius:.5}),"INVALID_GEOMETRY");
});
