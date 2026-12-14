import test from 'node:test';
import assert from 'node:assert/strict';
import {REPLICA_EVIDENCE,auditReplicaEvidence} from '../src/replica-evidence.mjs';
import {releaseGate} from '../src/rules.mjs';

test('ledger covers all 21 rules and six gates and agrees with the runtime release gate',()=>{
 const r=auditReplicaEvidence();
 assert.equal(r.baseline,'2021-04-eight-room');assert.equal(r.rules.total,21);assert.equal(r.rules.verified,0);assert.equal(r.gates.total,6);assert.equal(r.gates.passed,0);
 assert.equal(r.releaseAllowed,false);assert.equal(r.productionAllowed,false);
 assert.deepEqual(r.blockers.filter(x=>x.startsWith('G')),releaseGate().blockers);
 assert.ok(r.blockers.includes('R01'));assert.ok(r.blockers.includes('R19'));assert.ok(!r.blockers.includes('R20'));assert.ok(!r.blockers.includes('R21'));
});
test('duplicate or missing rule/gate IDs fail closed',()=>{
 assert.throws(()=>auditReplicaEvidence({...REPLICA_EVIDENCE,rules:REPLICA_EVIDENCE.rules.slice(1)}),/INCOMPLETE_REPLICA_EVIDENCE/);
 const rules=[...REPLICA_EVIDENCE.rules];rules[1]={...rules[1],id:'R01'};
 assert.throws(()=>auditReplicaEvidence({...REPLICA_EVIDENCE,rules}),/REPLICA_EVIDENCE_IDS/);
 const gates=[...REPLICA_EVIDENCE.gates];gates[1]={...gates[1],id:'G0_VERSION'};
 assert.throws(()=>auditReplicaEvidence({...REPLICA_EVIDENCE,gates}),/REPLICA_EVIDENCE_IDS/);
});
test('a rule cannot be marked VERIFIED without a reviewed artifact and test references',()=>{
 const rules=REPLICA_EVIDENCE.rules.map((r,i)=>i===0?{...r,status:'VERIFIED'}:r);
 assert.throws(()=>auditReplicaEvidence({...REPLICA_EVIDENCE,rules}),/RULE_VERIFICATION_RECORD_REQUIRED/);
 const rules2=REPLICA_EVIDENCE.rules.map((r,i)=>i===0?{...r,status:'VERIFIED',verification:{reviewer:'reviewer',observedAt:'2026-12-14T00:00:00Z',artifactSha256:'a'.repeat(64),sourceRefs:['S01'],testRefs:['test:rule-R01']}}:r);
 const report=auditReplicaEvidence({...REPLICA_EVIDENCE,rules:rules2});
 assert.equal(report.rules.verified,1);assert.ok(!report.blockers.includes('R01'));assert.equal(report.releaseAllowed,false);
});
test('gate cannot pass without verification record and unknown source IDs are rejected',()=>{
 const gates=REPLICA_EVIDENCE.gates.map((g,i)=>i===1?{...g,status:'PASSED'}:g);
 assert.throws(()=>auditReplicaEvidence({...REPLICA_EVIDENCE,gates}),/GATE_VERIFICATION_RECORD_REQUIRED/);
 const rules=REPLICA_EVIDENCE.rules.map((r,i)=>i===0?{...r,sourceRefs:['UNKNOWN']}:r);
 assert.throws(()=>auditReplicaEvidence({...REPLICA_EVIDENCE,rules}),/INVALID_RULE_EVIDENCE/);
});
test('non-blocking engineering-only and selected-scope rows do not masquerade as verified gameplay',()=>{
 const r=auditReplicaEvidence();assert.equal(r.rules.open,21);assert.ok(!r.blockers.includes('R20'));assert.ok(!r.blockers.includes('R21'));
 assert.equal(REPLICA_EVIDENCE.rules.find(x=>x.id==='R20').status,'ENGINEERING_ONLY');
 assert.equal(REPLICA_EVIDENCE.rules.find(x=>x.id==='R21').status,'SCOPE_SELECTED');
});
