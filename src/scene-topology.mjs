// Candidate topology inventory. This is structural analysis, never original-map approval.
import {validateSceneCandidate} from "./scene-candidate.mjs";
function components(nodes,edges){
 const adjacency=new Map(nodes.map(id=>[id,new Set()]));
 for(const [a,b] of edges){adjacency.get(a)?.add(b);adjacency.get(b)?.add(a);}
 const unseen=new Set(nodes),out=[];
 while(unseen.size){const first=unseen.values().next().value,queue=[first],group=[];unseen.delete(first);
  while(queue.length){const id=queue.shift();group.push(id);for(const next of adjacency.get(id)??[])if(unseen.delete(next))queue.push(next);}
  out.push(group.sort());
 }
 return out;
}
export function auditSceneTopology(candidate){
 const valid=validateSceneCandidate(candidate),roomIds=candidate.rooms.map(r=>r.id),roomAdj=new Map(roomIds.map(id=>[id,new Set()]));
 const roomEdges=candidate.paths.map(p=>[p.from,p.to]);
 for(const [a,b] of roomEdges){roomAdj.get(a).add(b);roomAdj.get(b).add(a);}
 const roomNeighbors=Object.fromEntries(roomIds.map(id=>[id,[...roomAdj.get(id)].sort()]));
 const tasksByRoom=Object.fromEntries(roomIds.map(id=>[id,candidate.tasks.filter(p=>p.room===id).map(p=>p.type).sort()]));
 const spawnsByRoom=Object.fromEntries(roomIds.map(id=>[id,candidate.spawns.filter(p=>p.room===id).length]));
 const seatsByRoom=Object.fromEntries(roomIds.map(id=>[id,candidate.meetingSeats.filter(p=>p.room===id).length]));
 const passageIds=candidate.passages.nodes.map(p=>p.id),passageEdges=candidate.passages.links.map(p=>[p.from,p.to]);
 const weakPassageComponents=components(passageIds,passageEdges),outgoing=Object.fromEntries(passageIds.map(id=>[id,candidate.passages.links.filter(p=>p.from===id).length]));
 return {kind:"SCENE_TOPOLOGY_AUDIT",candidateId:valid.id,verification:"STRUCTURAL_ONLY",productionAllowed:false,originalAlignmentVerified:false,
  rooms:{count:roomIds.length,connected:true,neighbors:roomNeighbors,routeCount:roomEdges.length},
  tasks:{count:candidate.tasks.length,byRoom:tasksByRoom,types:[...new Set(candidate.tasks.map(p=>p.type))].sort()},
  spawns:{count:candidate.spawns.length,byRoom:spawnsByRoom},meetingSeats:{count:candidate.meetingSeats.length,byRoom:seatsByRoom},
  walls:{count:candidate.walls.length,collisionAdapter:candidate.collisionAdapter},
  passages:{nodeCount:passageIds.length,linkCount:passageEdges.length,weakComponents:weakPassageComponents,outgoingLinks:outgoing},
  notVerified:["original doorway positions","vertical clearance","actual in-game reachability","visibility and occlusion against the target client","historical build alignment"]};
}
