import test from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import {createRapierProbe,compareCases} from './rapier-adapter.mjs';
await RAPIER.init();
const spec={bounds:{minX:0,maxX:20,minZ:0,maxZ:20},walls:[{minX:10,maxX:10.4,minZ:0,maxZ:10}],radius:.2};
test('real Rapier WASM static shape casts compared against flat authority',()=>{
 const probe=createRapierProbe(RAPIER,spec);
 try{
  const result=compareCases(probe,[{position:{x:2,z:2},delta:{x:1,z:1}},{position:{x:8,z:2},delta:{x:5,z:0}},{position:{x:12,z:2},delta:{x:-5,z:0}},{position:{x:2,z:15},delta:{x:100,z:100}}]);
  assert.equal(result.failed,0,JSON.stringify(result));
  assert.equal(result.productionAllowed,false);
 }finally{probe.close();}
 assert.throws(()=>probe.compare({x:2,z:2},{x:1,z:1}),/RAPIER_PROBE_CLOSED/);
});
