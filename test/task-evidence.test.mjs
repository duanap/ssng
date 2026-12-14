import test from "node:test";
import assert from "node:assert/strict";
import {taskEvidenceCoverage,TASK_EVIDENCE_REQUIREMENTS} from "../src/task-evidence.mjs";
test("all nine task categories require six explicit observation behaviors",()=>{
 const r=taskEvidenceCoverage([],"2021-04-eight-room");assert.equal(r.totalTasks,9);assert.equal(r.fullyIndexed,0);assert.equal(r.reviewedTasks,0);
 assert.deepEqual(Object.keys(TASK_EVIDENCE_REQUIREMENTS),["MEDICINE","PASSWORD","ARCHIVE","BUG_SEARCH","LAB_RESTART","MOTOR","PIPE","WIRE","BOMB_DEFUSE"]);
 assert.ok(r.items.every(x=>x.status==="MISSING"&&x.requiredBehaviors===6));
});
test("partial evidence remains pending human review",()=>{
 const r=taskEvidenceCoverage([{id:"p",version:"2021-04-eight-room",versionRelation:"MATCHES_BASELINE",observations:[{taskType:"PIPE",behavior:"START",atMs:0},{taskType:"PIPE",behavior:"COMPLETE",atMs:100}]}],"2021-04-eight-room");
 const p=r.items.find(x=>x.taskType==="PIPE");assert.equal(p.status,"PARTIAL_PENDING_HUMAN_REVIEW");assert.equal(p.indexedBehaviors,2);assert.equal(p.reviewedBehaviors,0);
});
test("cross-baseline package never contributes to selected baseline",()=>{
 const r=taskEvidenceCoverage([{id:"x",version:"2021-06-23",versionRelation:"MATCHES_BASELINE",observations:[{taskType:"WIRE",behavior:"START",atMs:0}]}],"2021-06-23",{selectedBaseline:false});
 assert.equal(r.items.find(x=>x.taskType==="WIRE").status,"OTHER_BASELINE_PACKAGE");
});
