// Machine-readable evidence ledger for the selected historical target.
// Source references are research pointers, not proof of in-client behaviour.
const sources=Object.freeze(["S01","S02","S03","S04","S05","S06","S07","S08","S09","S10","S11","S12","S13","S14","S15"]);
const rule=(id,status,blocking,sourceRefs,note)=>Object.freeze({id,status,blocking,sourceRefs:Object.freeze(sourceRefs),note});
const gate=(id,status,blocking,note)=>Object.freeze({id,status,blocking,note});
export const REPLICA_EVIDENCE=Object.freeze({
 schemaVersion:1,
 baseline:"2021-04-eight-room",
 sourceIds:sources,
 gates:Object.freeze([
  gate("G0_VERSION","SCOPED",false,"Historical 2021-04 eight-room baseline selected; current client and later versions are not claimed."),
  gate("G1_MAP","BLOCKED",true,"No same-version complete walkthrough or measured room/door/corridor/task/spawn/meeting geometry."),
  gate("G2_RULES","BLOCKED",true,"R01-R19 critical historical rule conflicts and edge cases remain open."),
  gate("G3_TASKS","BLOCKED",true,"Nine original task interactions and interruption/error/complete behaviour are not all verified."),
  gate("G4_VISUAL","BLOCKED",true,"User has not authorized visual rendering; no approved original-aligned asset package exists."),
  gate("G5_RELEASE","BLOCKED",true,"No original-alignment, mobile device, external voice or release acceptance.")
 ]),
 rules:Object.freeze([
  rule("R01","PARTIAL",true,["S01","S02"],"Maximum ten players, eight rooms and nine task categories have announcement support; minimum players and low-player role distribution remain unverified."),
  rule("R02","OPEN",true,["S05","S06"],"Minimum players and role proportions conflict across historical guides."),
  rule("R03","OPEN",true,["S01","S02"],"Public/hidden exile presentation, spy display and remaining-player information require same-build observation."),
  rule("R04","OPEN",true,["S02","S04"],"Eight-minute and six-minute historical variants must not be mixed; target client clock and meeting pause need recording."),
  rule("R05","OPEN",true,["S02"],"Role preference exists but probability weights are unknown."),
  rule("R06","OPEN",true,["S01","S02"],"Spy mutual-awareness descriptions conflict."),
  rule("R07","OPEN",true,["S01","S02"],"Spy promotion, simultaneous endings and eliminated-spy behaviour need observation."),
  rule("R08","OPEN",true,["S02"],"Elimination and shared sabotage cooldown start/reset semantics need observation."),
  rule("R09","OPEN",true,["S02","S06"],"Two-point emergency timing, report/meeting interaction and exact deadline ordering need observation."),
  rule("R10","OPEN",true,["S02","S07"],"Smoke visibility/speed/range/duration and vent entry/exit graph are not measured."),
  rule("R11","OPEN",true,["S02","S03"],"Pistol threshold, recipient, team-wide limit and friendly-fire behaviour are not verified."),
  rule("R12","OPEN",true,["S02","S03","S06"],"Meeting cooldown, report concurrency, speaker order, timers and position reset remain unresolved."),
  rule("R13","OPEN",true,["S02"],"Vote tie, abstention, majority and highest-vote semantics require same-version tests."),
  rule("R14","OPEN",true,["S03","S04"],"Post-elimination activity and information restrictions differ by mode/version."),
  rule("R15","OPEN",true,["S01","S02","S04","S06"],"Parity, timeout, final-spy and simultaneous task/emergency outcomes need observation."),
  rule("R16","OPEN",true,["S03"],"Investigation entitlement, target, timing, result wording and use count remain unresolved."),
  rule("R17","OPEN",true,["S01","S04","S13","S15"],"Task allocation, all nine minigame controls, locations, error and completion behaviour remain incomplete."),
  rule("R18","OPEN",true,["S01","S13","S14"],"Map pixels are not metric geometry; walls, doors, passages, occlusion and navigation have not been measured."),
  rule("R19","OPEN",true,["S02","S08","S09","S10"],"Action/meeting/dead/spy voice and visibility permissions require in-client verification."),
  rule("R20","ENGINEERING_ONLY",false,["S08","S09","S10","S12"],"Web room, recovery, server authority and optional media are engineering adaptations, not original-game proof."),
  rule("R21","SCOPE_SELECTED",false,["S01","S02","S03","S04"],"The selected target is the 2021-04 eight-room baseline; later variants and current clients are not claimed.")
 ])
});
const statuses=new Set(["VERIFIED","PARTIAL","OPEN","ENGINEERING_ONLY","SCOPE_SELECTED"]);
function validVerification(v,sourceIds){
 return !!v&&typeof v.reviewer==="string"&&v.reviewer.trim().length>0&&typeof v.observedAt==="string"&&!Number.isNaN(Date.parse(v.observedAt))&&typeof v.artifactSha256==="string"&&/^[a-f0-9]{64}$/.test(v.artifactSha256)&&Array.isArray(v.sourceRefs)&&v.sourceRefs.length>0&&new Set(v.sourceRefs).size===v.sourceRefs.length&&v.sourceRefs.every(id=>sourceIds.has(id))&&Array.isArray(v.testRefs)&&v.testRefs.length>0&&v.testRefs.every(id=>typeof id==="string"&&id.length>0);
}
export function auditReplicaEvidence(input=REPLICA_EVIDENCE){
 const fail=code=>{throw Error(code);};
 if(!input||input.schemaVersion!==1||input.baseline!=="2021-04-eight-room"||!Array.isArray(input.sourceIds)||new Set(input.sourceIds).size!==input.sourceIds.length)fail("INVALID_REPLICA_EVIDENCE");
 const sourceIds=new Set(input.sourceIds),expectedSources=Array.from({length:15},(_,i)=>"S"+String(i+1).padStart(2,"0")),expectedRules=Array.from({length:21},(_,i)=>"R"+String(i+1).padStart(2,"0")),expectedGates=["G0_VERSION","G1_MAP","G2_RULES","G3_TASKS","G4_VISUAL","G5_RELEASE"];
 if(JSON.stringify(input.sourceIds)!==JSON.stringify(expectedSources))fail("REPLICA_EVIDENCE_SOURCES");
 if(!Array.isArray(input.rules)||input.rules.length!==expectedRules.length||!Array.isArray(input.gates)||input.gates.length!==expectedGates.length)fail("INCOMPLETE_REPLICA_EVIDENCE");
 if(JSON.stringify(input.rules.map(r=>r.id))!==JSON.stringify(expectedRules)||JSON.stringify(input.gates.map(g=>g.id))!==JSON.stringify(expectedGates))fail("REPLICA_EVIDENCE_IDS");
 for(const r of input.rules){
  if(!statuses.has(r.status)||typeof r.blocking!=="boolean"||typeof r.note!=="string"||!r.note.trim()||!Array.isArray(r.sourceRefs)||!r.sourceRefs.length||new Set(r.sourceRefs).size!==r.sourceRefs.length||!r.sourceRefs.every(id=>sourceIds.has(id)))fail("INVALID_RULE_EVIDENCE");
  const critical=Number(r.id.slice(1))<=19;
  if(critical&&(!["VERIFIED","PARTIAL","OPEN"].includes(r.status)||r.blocking!==(r.status!=="VERIFIED")))fail("INVALID_RULE_BLOCKING_STATE");
  if(r.id==="R20"&&(r.status!=="ENGINEERING_ONLY"||r.blocking))fail("INVALID_ENGINEERING_SCOPE");
  if(r.id==="R21"&&(r.status!=="SCOPE_SELECTED"||r.blocking))fail("INVALID_SELECTED_SCOPE");
  if(r.status==="VERIFIED"&&!validVerification(r.verification,sourceIds))fail("RULE_VERIFICATION_RECORD_REQUIRED");
  if(r.status!=="VERIFIED"&&r.verification!==undefined)fail("UNEXPECTED_RULE_VERIFICATION_RECORD");
 }
 for(const g of input.gates){
  if(!["SCOPED","BLOCKED","PASSED"].includes(g.status)||typeof g.blocking!=="boolean"||typeof g.note!=="string"||!g.note.trim())fail("INVALID_GATE_EVIDENCE");
  if(g.id==="G0_VERSION"&&(g.status!=="SCOPED"||g.blocking))fail("INVALID_VERSION_SCOPE_GATE");
  if(g.id!=="G0_VERSION"&&g.blocking!==(g.status==="BLOCKED"))fail("INVALID_GATE_BLOCKING_STATE");
  if(g.status==="PASSED"&&!validVerification(g.verification,sourceIds))fail("GATE_VERIFICATION_RECORD_REQUIRED");
  if(g.status!=="PASSED"&&g.verification!==undefined)fail("UNEXPECTED_GATE_VERIFICATION_RECORD");
 }
 const ruleBlockers=input.rules.filter(r=>r.blocking).map(r=>r.id);
 const gateBlockers=input.gates.filter(g=>g.blocking).map(g=>g.id);
 const blockers=[...gateBlockers,...ruleBlockers];
 const verified=input.rules.filter(r=>r.status==="VERIFIED").length;
 const partial=input.rules.filter(r=>r.status==="PARTIAL").length;
 const open=input.rules.filter(r=>r.status==="OPEN").length;
 const nonBlocking=input.rules.filter(r=>!r.blocking).length;
 return {kind:"REPLICA_EVIDENCE_AUDIT",baseline:input.baseline,sourceCount:sourceIds.size,rules:{total:input.rules.length,verified,partial,open,unverified:input.rules.length-verified,nonBlocking,blocking:ruleBlockers.length},gates:{total:input.gates.length,passed:input.gates.filter(g=>g.status==="PASSED").length},blockers,releaseAllowed:blockers.length===0,productionAllowed:false};
}
