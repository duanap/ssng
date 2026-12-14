import {REPLICA_EVIDENCE,auditReplicaEvidence} from '../src/replica-evidence.mjs';
const report=auditReplicaEvidence(REPLICA_EVIDENCE);
process.stdout.write(JSON.stringify(report,null,2)+'\n');
