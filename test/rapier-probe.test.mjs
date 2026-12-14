import test from 'node:test';
import {createRapierProbe,compareCases} from '../physics/rapier-adapter.mjs';
function ok(v){if(!v)throw Error("assertion failed");}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error("expected "+JSON.stringify(b)+" got "+JSON.stringify(a));}
function throws(fn,code){let e;try{fn();}catch(err){e=err;}ok(e?.message===code);}
function fixture(){return {bounds:{minX:0,maxX:20,minZ:0,maxZ:20},walls:[{minX:10,maxX:10.4,minZ:0,maxZ:10}],radius:.2};}
function fakeRapier({hit=null,fail=false}={}){
 const stats={steps:0,freed:0,colliders:[],casts:[]};
 class World{createCollider(c){if(fail)throw Error("FAKE_CREATE_FAILURE");stats.colliders.push(c);}step(){stats.steps++;}castShape(...args){stats.casts.push(args);return hit;}free(){stats.freed++;}}
 class Cuboid{constructor(x,y,z){this.size=[x,y,z];}}
 const ColliderDesc={cuboid(x,y,z){return {size:[x,y,z],setTranslation(x,y,z){this.position=[x,y,z];return this;}};}};
 return {api:{World,Cuboid,ColliderDesc},stats};
}
test("Rapier probe builds static fixture, audits results without granting authority and frees once",()=>{const f=fakeRapier(),p=createRapierProbe(f.api,fixture());eq(f.stats.steps,1);eq(f.stats.colliders.length,1);eq(compareCases(p,[{position:{x:2,z:2},delta:{x:1,z:1}}]),{cases:1,failed:0,maxError:0,examples:[],productionAllowed:false});eq(f.stats.casts.length,2);const mismatch=compareCases(p,[{position:{x:9,z:2},delta:{x:3,z:0}}]);eq(mismatch.failed,1);ok(mismatch.maxError>2);p.close();p.close();eq(f.stats.freed,1);throws(()=>p.compare({x:2,z:2},{x:1,z:1}),"RAPIER_PROBE_CLOSED");});
test("Rapier probe frees failed initialization and rejects invalid shape-cast result",()=>{const f=fakeRapier({fail:true});throws(()=>createRapierProbe(f.api,fixture()),"FAKE_CREATE_FAILURE");eq(f.stats.freed,1);const bad=fakeRapier({hit:{time_of_impact:-1}}),p=createRapierProbe(bad.api,fixture());try{throws(()=>p.compare({x:2,z:2},{x:1,z:0}),"INVALID_RAPIER_HIT");throws(()=>compareCases(p,[]),"INVALID_COLLISION_CASES");}finally{p.close();}eq(bad.stats.freed,1);});
