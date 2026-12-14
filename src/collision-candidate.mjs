import {validateSceneCandidate} from './scene-candidate.mjs';
import {geometry} from '../public/collision-core.js';
// An offline compiler, not an authorization decision. Never accepts image anchors.
export function compileCollisionCandidate(candidate){
 const audit=validateSceneCandidate(candidate);
 const descriptor=geometry(candidate).descriptor();
 return {kind:'COLLISION_CANDIDATE_V1',id:audit.id,verification:'STRUCTURAL_ONLY',productionAllowed:false,geometry:descriptor,paths:candidate.paths.map(p=>({from:p.from,to:p.to,points:p.points.map(q=>({x:q.x,z:q.z}))}))};
}
