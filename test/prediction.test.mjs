import test from 'node:test';
import {geometry,movementDelta} from '../public/collision-core.js';
import {SpatialState} from '../src/spatial.mjs';
import {SnapshotBuffer} from '../public/lab-client.js';
import {LocalPrediction} from '../public/prediction.js';
import {archiveDefinition} from '../src/task-mechanics.mjs';
import {compileCollisionCandidate} from '../src/collision-candidate.mjs';
function ok(v,msg="assertion failed"){if(!v)throw Error(msg);}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function near(a,b){ok(Math.abs(a-b)<1e-8,"expected "+b+" got "+a);}
function throws(fn,code){let e;try{fn();}catch(err){e=err;}ok(e?.message===code,"expected "+code+" got "+e?.message);}
function spec(){return {bounds:{minX:0,maxX:20,minZ:0,maxZ:20},walls:[{minX:10,maxX:10.4,minZ:0,maxZ:10}],radius:.2};}
function frame({g=1,r=1,at=0,ack=-1,x=2,z=2,epoch=0,speed=4,phase="ACTION",alive=true,inside=false,task=false,predict=true,others=[]}={}){
 return {generation:g,revision:r,lastSequence:0,state:{round:{phase,self:{alive},activeTask:task?{}:null},spatial:{at,self:{id:"a",position:{x,z},yaw:0,ackSeq:ack},others},...(inside?{passage:{inside:true}}:{}),...(predict?{prediction:{kind:"FIXTURE_AABB_V1",epoch,geometry:spec(),speed,horizonMs:100}}:{})}};
}
function remote(x,id="b"){return {id,position:{x,z:2},yaw:0};}
function move(g=1,x=1,z=0,yaw=0){return {generation:g,x,z,yaw};}
test("shared geometry descriptor is isolated and delta is normalized and yaw-aligned",()=>{const s=spec(),m=geometry(s);s.walls[0].minX=0;const d=m.descriptor();d.walls[0].minX=0;eq(m.descriptor(),spec());near(movementDelta({x:9,z:0,yaw:0},4,.1).x,.4);near(movementDelta({x:0,z:1,yaw:Math.PI/2},4,.1).x,.4);throws(()=>movementDelta({x:NaN,z:0,yaw:0},4,.1),"INVALID_MOVEMENT_DELTA");});
test("server and local predictor use identical wall-clipped movement for a fixture",()=>{const w=new SpatialState({geometry:geometry(spec()),players:[{id:"a",position:{x:9.7,z:2}}],now:0,policy:{speed:4,inputTtlMs:250,maxCatchupMs:100,maxDistance:20}}),p=new LocalPrediction();const f=frame({x:9.7});f.state.prediction=w.prediction("a",1);p.sync(f,0);p.sample(0,move());w.input("a",{seq:0,x:1,z:0,yaw:0},0);w.tick(100);eq(p.sample(100,move()).position,w.position("a"));near(w.position("a").x,9.8);});
test("prediction is time bounded, stops immediately, and does not mutate authoritative frame",()=>{const p=new LocalPrediction(),f=frame();ok(p.sync(f,0));eq(p.sample(0,move()).position,{x:2,z:2});near(p.sample(50,move()).position.x,2.2);near(p.sample(250,move()).position.x,2.4);eq(p.sample(500,move()).position,f.state.spatial.self.position);eq(p.sample(501,move(1,0,0)).position,{x:2,z:2});eq(f.state.spatial.self.position,{x:2,z:2});eq(p.sample(510,move(1,1,0),false).position,{x:2,z:2});});
test("small correction reconciles smoothly, epoch and generation changes snap to authority",()=>{const p=new LocalPrediction();p.sync(frame(),0);p.sample(0,move());near(p.sample(50,move()).position.x,2.2);p.sync(frame({r:2,at:50,x:2.1,ack:0}),50);near(p.sample(50,move()).position.x,2.2);ok(p.sample(100,move()).position.x<2.4);p.sync(frame({r:3,at:100,x:12,epoch:1,ack:1}),100);eq(p.sample(100,move()).position,{x:12,z:2});p.sync(frame({g:2,r:1,x:3}),110);eq(p.sample(110,move(2)).position,{x:3,z:2});});
test("prediction gate drops invalid contract, task, meeting, death and passage state",()=>{for(const f of [frame({task:true}),frame({phase:"MEETING"}),frame({alive:false}),frame({inside:true}),frame({predict:false}),frame({speed:100})]){const p=new LocalPrediction();p.sync(frame(),0);f.revision=2;ok(!p.sync(f,10));eq(p.sample(20,move()),null);}const p=new LocalPrediction(),f=frame();f.state.prediction.geometry.walls=[{minX:0,maxX:20,minZ:0,maxZ:20}];ok(!p.sync(f,0));});
test("snapshot history brackets 100ms target across 20Hz frames rather than clamping newest pair",()=>{const b=new SnapshotBuffer();for(let i=0;i<5;i++)b.push(frame({r:i+1,at:i*50,others:[remote(2+i*.2)]}),i*50);near(b.sample(225,100).others[0].position.x,2.5);eq(b.sample(600,100).others[0].position,remote(2.8).position);});
test("visibility gaps even at equal timestamps and teleports break interpolation",()=>{const b=new SnapshotBuffer();b.push(frame({others:[remote(2)]}),0);b.push(frame({r:2,at:50,others:[]}),50);eq(b.sample(50).others,[]);b.push(frame({r:3,at:50,others:[remote(2.4)]}),50);eq(b.sample(50).others,[remote(2.4)]);b.push(frame({r:4,at:100,others:[remote(12)]}),100);eq(b.sample(100).others,[remote(12)]);b.push(frame({r:5,at:150,phase:"MEETING",others:[remote(12.2)]}),150);eq(b.sample(150).others,[remote(12.2)]);});
test("archive four sliders need center tolerance, rejects bad value and preserves private state",()=>{const d=archiveDefinition({makeChallenge:()=>[0,100,30,70],tolerance:2,minGapMs:50});let s=d.create(0),v=d.view(s);v.values[0]=50;eq(d.view(s).values,[0,100,30,70]);throws(()=>d.step(s,{type:"SLIDE",index:4,value:50},0),"INVALID_ARCHIVE_ACTION");throws(()=>d.step(s,{type:"SLIDE",index:0,value:101},0),"INVALID_ARCHIVE_ACTION");let result;for(let i=0;i<4;i++){result=d.step(s,{type:"SLIDE",index:i,value:i===3?53:50},i*50);s=result.data;ok(!result.done);}throws(()=>d.step(s,{type:"SLIDE",index:3,value:50},151),"TASK_RATE");ok(d.step(s,{type:"SLIDE",index:3,value:52},200).done);});
test("archive refuses already solved or invalid challenge",()=>{const d=archiveDefinition({makeChallenge:()=>[50,49,51,50],tolerance:2,minGapMs:50});throws(()=>d.create(0),"INVALID_ARCHIVE_CHALLENGE");throws(()=>archiveDefinition({makeChallenge:()=>[],tolerance:99,minGapMs:50}),"INVALID_ARCHIVE_POLICY");});
test("offline collision compiler refuses screenshot-only anchors",()=>{throws(()=>compileCollisionCandidate({kind:"MAP_REFERENCE",rooms:[]}),"INVALID_CANDIDATE");});

test("shared movement delta rejects finite inputs whose transform overflows",()=>{
 throws(()=>movementDelta({x:1,z:0,yaw:0},Number.MAX_VALUE,Number.MAX_VALUE),"INVALID_MOVEMENT_DELTA");
 throws(()=>movementDelta({x:0,z:0,yaw:0},Number.MAX_VALUE,Number.MAX_VALUE),"INVALID_MOVEMENT_DELTA");
 eq(movementDelta({x:0,z:0,yaw:0},0,Number.MAX_VALUE),{x:0,z:0});
});
