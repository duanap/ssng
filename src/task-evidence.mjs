// Task evidence coverage is an index only. It never verifies video contents or closes G3.
export const TASK_EVIDENCE_REQUIREMENTS=Object.freeze({
 MEDICINE:["START","CORRECT_ACTION","INCORRECT_ACTION","COMPLETE","INTERRUPT","TIMEOUT"],
 PASSWORD:["START","CORRECT_ACTION","INCORRECT_ACTION","COMPLETE","INTERRUPT","TIMEOUT"],
 ARCHIVE:["START","CORRECT_ACTION","INCORRECT_ACTION","COMPLETE","INTERRUPT","TIMEOUT"],
 BUG_SEARCH:["START","CORRECT_ACTION","INCORRECT_ACTION","COMPLETE","INTERRUPT","TIMEOUT"],
 LAB_RESTART:["START","CORRECT_ACTION","INCORRECT_ACTION","COMPLETE","INTERRUPT","TIMEOUT"],
 MOTOR:["START","CORRECT_ACTION","INCORRECT_ACTION","COMPLETE","INTERRUPT","TIMEOUT"],
 PIPE:["START","CORRECT_ACTION","INCORRECT_ACTION","COMPLETE","INTERRUPT","TIMEOUT"],
 WIRE:["START","CORRECT_ACTION","INCORRECT_ACTION","COMPLETE","INTERRUPT","TIMEOUT"],
 BOMB_DEFUSE:["START","CORRECT_ACTION","INCORRECT_ACTION","COMPLETE","INTERRUPT","TIMEOUT"]
});
function behaviorStatus(records,baseline,selected){
 if(!selected)return "OTHER_BASELINE_PACKAGE";
 const matching=records.filter(x=>x.versionRelation==="MATCHES_BASELINE"&&x.version===baseline);
 if(matching.length)return "INDEXED_PENDING_HUMAN_REVIEW";
 if(records.some(x=>x.versionRelation==="CROSS_VERSION_REFERENCE"))return "CROSS_VERSION_REFERENCE_ONLY";
 if(records.some(x=>x.versionRelation==="UNKNOWN"))return "UNKNOWN_VERSION_ONLY";
 return "MISSING";
}
export function taskEvidenceCoverage(artifacts,baseline,{selectedBaseline=true}={}){
 const rows=[];
 for(const [taskType,required] of Object.entries(TASK_EVIDENCE_REQUIREMENTS)){
  const behaviors=required.map(behavior=>{
   const matches=[];
   for(const artifact of artifacts??[])for(const observation of artifact.observations??[]){
    if(observation.taskType===taskType&&observation.behavior===behavior)matches.push({artifactId:artifact.id,atMs:observation.atMs,versionRelation:artifact.versionRelation,version:artifact.version});
   }
   return {behavior,status:behaviorStatus(matches,baseline,selectedBaseline),artifactIds:[...new Set(matches.map(x=>x.artifactId))],observations:matches};
  });
  const indexed=behaviors.filter(x=>x.status==="INDEXED_PENDING_HUMAN_REVIEW").length;
  const cross=behaviors.some(x=>x.status==="CROSS_VERSION_REFERENCE_ONLY");
  const unknown=behaviors.some(x=>x.status==="UNKNOWN_VERSION_ONLY");
  const status=!selectedBaseline?"OTHER_BASELINE_PACKAGE":indexed===required.length?"INDEXED_PENDING_HUMAN_REVIEW":indexed?"PARTIAL_PENDING_HUMAN_REVIEW":cross?"CROSS_VERSION_REFERENCE_ONLY":unknown?"UNKNOWN_VERSION_ONLY":"MISSING";
  rows.push({taskType,status,requiredBehaviors:required.length,indexedBehaviors:indexed,reviewedBehaviors:0,behaviors});
 }
 return {totalTasks:rows.length,fullyIndexed:rows.filter(x=>x.status==="INDEXED_PENDING_HUMAN_REVIEW").length,partiallyIndexed:rows.filter(x=>x.status==="PARTIAL_PENDING_HUMAN_REVIEW").length,reviewedTasks:0,items:rows};
}
