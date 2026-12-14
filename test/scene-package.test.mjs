import test from 'node:test';
import {inspectGlb,readReviewedMap,SceneActors} from '../client3d/scene-package.mjs';
function ok(v){if(!v)throw Error("assertion failed");}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function throws(fn,c){let e;try{fn();}catch(err){e=err;}ok(e?.message===c);}
async function rejects(fn,c){let e;try{await fn();}catch(err){e=err;}ok(e?.message===c);}
function ascii(s){return Uint8Array.from([...s].map(c=>c.charCodeAt(0)));}
function decode(b){return [...b].map(x=>String.fromCharCode(x)).join("");}
function glb(json){
 let s=JSON.stringify(json);while(s.length%4)s+=" ";
 const b=new Uint8Array(20+s.length),v=new DataView(b.buffer);
 v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,b.length,true);v.setUint32(12,s.length,true);v.setUint32(16,0x4e4f534a,true);b.set(ascii(s),20);return b;
}
test("GLB strict headers and embedded resources only",()=>{const base={asset:{version:"2.0"},scenes:[{}]};const b=glb(base);eq(inspectGlb(b,decode).scenes,1);const broken=b.slice();broken[0]=0;throws(()=>inspectGlb(broken,decode),"INVALID_GLB_HEADER");throws(()=>inspectGlb(glb({...base,buffers:[{uri:"https://example.invalid/file",byteLength:4}]}),decode),"EXTERNAL_GLB_BUFFER");throws(()=>inspectGlb(glb({...base,images:[{uri:"image.png"}]}),decode),"EXTERNAL_GLB_IMAGE");throws(()=>inspectGlb(glb({...base,extensionsRequired:["KHR_draco_mesh_compression"]}),decode),"UNSUPPORTED_GLB_EXTENSION");});
test("review gate fails before loading, validates exact bytes",async()=>{await rejects(()=>readReviewedMap({manifestBytes:ascii("{}"),glbBytes:glb({asset:{version:"2.0"},scenes:[{}]})}),"SCENE_REVIEW_REQUIRED");const review={renderAllowed:true,reviewId:"fixture",mapId:"fixture",manifestSha256:"a".repeat(64),assetSha256:"b".repeat(64)};await rejects(()=>readReviewedMap({manifestBytes:ascii("{}"),glbBytes:glb({asset:{version:"2.0"},scenes:[{}]}),review,digest:async()=> "c".repeat(64),decode}),"SCENE_DIGEST_MISMATCH");});
test("actor projection creates no hidden/role data and immediately removes departed players",()=>{const created=[],removed=[],placed=[],hidden=[];const a=new SceneActors({create:p=>{created.push(p);return p.id;},remove:id=>removed.push(id),place:(id,p)=>placed.push([id,p]),visible:(id,v)=>hidden.push([id,v])});const self={id:"a",position:{x:1,z:2},yaw:0,role:"IMPOSTOR"},b={id:"b",position:{x:2,z:2},yaw:1,role:"SECRET"};a.update({self,others:[b]},{hideSelf:true});eq(created,[{id:"a",self:true},{id:"b",self:false}]);eq(hidden,[["a",false],["b",true]]);ok(!JSON.stringify(placed).includes("SECRET"));a.update({self,others:[]});eq(removed,["b"]);a.update({self,others:[]},{phase:"MEETING"});eq(removed,["b","a"]);});

function candidate(){
 const ids=["HALL","MED","STORAGE","MONITOR","LAB","REC","WATER","POWER"],kinds=["MEDICINE","PASSWORD","ARCHIVE","BUG_SEARCH","LAB_RESTART","MOTOR","PIPE","WIRE"];
 const e=["walk"],pt=(id,i,x=2)=>({id,room:ids[i],position:{x:i*8+x,z:3},evidence:e});
 return {schemaVersion:1,kind:"MEASURED_MAP_CANDIDATE",baseline:"2021-04-eight-room",productionAllowed:false,id:"validator-fixture",coordinateSystem:"Y_UP_METERS",collisionAdapter:"FLAT_AABB",floorY:0,bounds:{minX:0,maxX:64,minZ:0,maxZ:12},radius:.2,evidence:[{id:"walk",version:"2021-04-eight-room",source:"https://example.invalid/fixture",locator:"test only",kind:"WALKTHROUGH"},{id:"scale",version:"2021-04-eight-room",source:"https://example.invalid/fixture",locator:"test only",kind:"MEASUREMENT"},{id:"asset",version:"2021-04-eight-room",source:"https://example.invalid/fixture",locator:"test only",kind:"REVIEW"}],scale:{uncertaintyM:.1,method:"fixture",evidence:["scale"]},rooms:ids.map((id,i)=>({id,polygon:[{x:i*8,z:0},{x:i*8+8,z:0},{x:i*8+8,z:8},{x:i*8,z:8}],evidence:e})),walls:[{minX:30,maxX:31,minZ:9,maxZ:10,minY:0,maxY:3,evidence:e}],tasks:kinds.map((type,i)=>({...pt("task-"+i,i),type})),emergencies:[pt("e1",1),pt("e2",2)],spawns:Array.from({length:10},(_,i)=>pt("spawn-"+i,i%8,2+i*.05)),meetingSeats:Array.from({length:10},(_,i)=>pt("seat-"+i,0,2+i*.05)),hallButton:pt("hall",0),monitor:pt("monitor",3),paths:ids.slice(0,-1).map((from,i)=>({from,to:ids[i+1],points:[pt("a",i).position,pt("b",i+1).position],evidence:e})),passages:{nodes:[pt("p1",0),pt("p2",7)],links:[{from:"p1",to:"p2",evidence:e},{from:"p2",to:"p1",evidence:e}]},asset:{path:"assets/fixture.glb",sha256:"a".repeat(64),bytes:123,license:"INDEPENDENT_OR_LICENSED",licenseRecord:"synthetic map asset test fixture",evidence:["asset"]}};
}
function encode(s){return Uint8Array.from([...s].map(c=>c.charCodeAt(0)));}
test('matching reviewed candidate and embedded GLB can load',async function positive(){
 const model=glb({asset:{version:"2.0"},scenes:[{}]}),m=candidate(),assetHash="b".repeat(64),manifestHash="a".repeat(64);
 m.asset.sha256=assetHash;m.asset.bytes=model.length;const manifest=encode(JSON.stringify(m));
 const digest=async b=>b[0]===0x67?assetHash:manifestHash;
 const review={renderAllowed:true,reviewId:"isolated-fixture-only",mapId:m.id,manifestSha256:manifestHash,assetSha256:assetHash};
 const out=await readReviewedMap({manifestBytes:manifest,glbBytes:model,review,digest,decode});
 if(out.candidate.id!==m.id||out.glb.byteLength!==model.length||out.reviewId!==review.reviewId)throw Error("assertion failed");
});
