import {geometry} from '../public/collision-core.js';
// Offline comparison only. The production collision authority stays unchanged.
// Square horizontal footprint and flat extruded walls match the AABB contract.
export function createRapierProbe(RAPIER,spec){
 const baseline=geometry(spec),descriptor=baseline.descriptor(),{bounds,walls,radius}=descriptor;
 if(walls.length>2048||!RAPIER?.World||!RAPIER?.ColliderDesc||!RAPIER?.Cuboid)throw Error('INVALID_RAPIER_PROBE');
 const world=new RAPIER.World({x:0,y:0,z:0}),shape=new RAPIER.Cuboid(radius,.5,radius),rotation={x:0,y:0,z:0,w:1};
 let closed=false;
 try{
  for(const r of walls)world.createCollider(RAPIER.ColliderDesc.cuboid((r.maxX-r.minX)/2,1,(r.maxZ-r.minZ)/2).setTranslation((r.maxX+r.minX)/2,0,(r.maxZ+r.minZ)/2));
  world.step();
 }catch(e){world.free();throw e;}
 function axis(p,delta,key){
  const min=key==='x'?bounds.minX:bounds.minZ,max=key==='x'?bounds.maxX:bounds.maxZ;
  const end=Math.max(min+radius,Math.min(max-radius,p[key]+delta)),d=end-p[key];
  if(d===0)return {...p};
  const hit=world.castShape({x:p.x,y:0,z:p.z},rotation,{x:key==='x'?d:0,y:0,z:key==='z'?d:0},shape,0,1,false);
  const toi=hit===null?1:hit?.time_of_impact;
  if(!Number.isFinite(toi)||toi<0||toi>1+1e-6)throw Error('INVALID_RAPIER_HIT');
  return {...p,[key]:p[key]+d*Math.min(1,toi)};
 }
 return {
  compare(p,delta){
   if(closed)throw Error('RAPIER_PROBE_CLOSED');
   const expected=baseline.move(p,delta),actual=axis(axis(p,delta.x,'x'),delta.z,'z');
   const error=Math.hypot(actual.x-expected.x,actual.z-expected.z);
   return {expected,actual,error,valid:baseline.validPoint(actual),productionAllowed:false};
  },
  close(){if(!closed){closed=true;world.free();}}
 };
}
export function compareCases(probe,cases,{tolerance=.001}={}){
 if(!Array.isArray(cases)||cases.length<1||cases.length>20000||!Number.isFinite(tolerance)||tolerance<0||tolerance>.01)throw Error('INVALID_COLLISION_CASES');
 let maxError=0,failed=0;const examples=[];
 for(const [index,c] of cases.entries()){
  const result=probe.compare(c.position,c.delta);
  maxError=Math.max(maxError,result.error);
  if(!result.valid||result.error>tolerance){failed++;if(examples.length<20)examples.push({index,...result});}
 }
 return {cases:cases.length,failed,maxError,examples,productionAllowed:false};
}
